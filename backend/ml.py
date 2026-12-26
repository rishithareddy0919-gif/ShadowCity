"""Data loading, saved-model inference and the notebook's analysis.

The files in data/ are only ever read. The saved model is never retrained or
re-saved. K-Means is re-run with the notebook's exact settings because the notebook
did not save that object (it is deterministic).
"""
import json
import re
import warnings
from collections import UserList
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
import sklearn.compose._column_transformer as column_transformer
from sklearn.cluster import KMeans
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler

DATA = Path(__file__).resolve().parent.parent / "data"
TARGET = "LST (°C)"
NUMERIC = ["NDVI", "NDBI", "NDWI", "Elevation (m)", "Year", "Month_Number"]
FEATURES = NUMERIC + ["City", "State"]
ENV = ["NDVI", "NDBI", "NDWI", "Elevation (m)", TARGET]
MODEL_SKLEARN = "1.6.1"


def load_model():
    """Load the pickle. It was saved with scikit-learn 1.6.1 (see requirements.txt).

    On a newer scikit-learn two private attributes are missing; they are added
    in memory only so the model still loads.
    """
    exact = sklearn.__version__ == MODEL_SKLEARN
    if not exact and not hasattr(column_transformer, "_RemainderColsList"):
        class _RemainderColsList(UserList):
            pass
        column_transformer._RemainderColsList = _RemainderColsList
    with warnings.catch_warnings():
        if not exact:
            warnings.simplefilter("ignore")
        model = joblib.load(DATA / "shadowcity_model.pkl")
    if not exact:
        transformers = model.named_steps["preprocessor"].named_transformers_
        for name in ("num", "cat"):
            imputer = transformers[name].named_steps["imputer"]
            if not hasattr(imputer, "_fill_dtype"):
                imputer._fill_dtype = imputer._fit_dtype
    return model


def metrics(actual, predicted):
    return {
        "mae": float(mean_absolute_error(actual, predicted)),
        "rmse": float(np.sqrt(mean_squared_error(actual, predicted))),
        "r2": float(r2_score(actual, predicted)),
    }


class Store:
    def __init__(self):
        self.df = pd.read_csv(DATA / "shadowcity_cleaned.csv")
        missing = set(FEATURES + ["Latitude", "Longitude", "Month", TARGET]) - set(self.df.columns)
        if missing:
            raise ValueError(f"Dataset is missing columns: {sorted(missing)}")
        self.model = load_model()
        self.notebook = json.loads((DATA / "ShadowCity_Urban_Heat_Analysis.ipynb").read_text(encoding="utf-8"))

        df = self.df
        # Same split as the notebook: whole city-state pairs are held out.
        self.train_idx, self.test_idx = next(
            GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
            .split(df, df[TARGET], groups=df["City"] + "_" + df["State"]))
        self.train_keys = set(self._keys(df.iloc[self.train_idx]))
        self.ranges = {c: [float(df[c].min()), float(df[c].max())] for c in NUMERIC}
        self.data_payload = self._data_payload()
        self.analysis_payload = self._analysis_payload()

    @staticmethod
    def _keys(frame):
        return frame["City"] + "|" + frame["State"]

    def _data_payload(self):
        df = self.df
        cities = df[["City", "State", "Latitude", "Longitude", "Elevation (m)"]].drop_duplicates(["City", "State"])
        cities = cities.sort_values(["City", "State"]).reset_index(drop=True)
        index = {f"{r.City}|{r.State}": i for i, r in enumerate(cities.itertuples())}
        names = cities["City"].value_counts()
        city_list = [{
            "id": i, "city": r["City"], "state": r["State"],
            "label": f'{r["City"]} ({r["State"]})' if names[r["City"]] > 1 else r["City"],
            "lat": float(r["Latitude"]), "lon": float(r["Longitude"]),
            "elevation": float(r["Elevation (m)"]),
            "heldOut": f'{r["City"]}|{r["State"]}' not in self.train_keys,
        } for i, r in cities.iterrows()]
        ids = self._keys(df).map(index)
        rows = [[int(c), int(y), int(m), float(v), float(b), float(w), float(t)]
                for c, y, m, v, b, w, t in zip(ids, df["Year"], df["Month_Number"], df["NDVI"],
                                               df["NDBI"], df["NDWI"], df[TARGET])]
        return {"columns": list(df.columns), "cities": city_list, "rows": rows, "ranges": self.ranges}

    def _clusters(self):
        city = self.df.groupby(["City", "State"])[ENV].mean().reset_index()
        scaled = StandardScaler().fit_transform(city[ENV])
        city["Cluster"] = KMeans(n_clusters=3, random_state=42, n_init=10).fit_predict(scaled)
        z = pd.DataFrame(scaled, columns=ENV)
        members = [{"city": r["City"], "state": r["State"], "cluster": int(r["Cluster"]),
                    "z": {c: float(z.loc[i, c]) for c in ENV}} for i, r in city.iterrows()]
        summary = [{"cluster": int(k), "count": int(len(g)),
                    "means": {c: float(g[c].mean()) for c in ENV},
                    "z": {c: float(z.loc[g.index, c].mean()) for c in ENV}}
                   for k, g in city.groupby("Cluster")]
        return {"k": 3, "features": ENV, "members": members, "summary": summary}

    def _cell(self, marker):
        for i, cell in enumerate(self.notebook["cells"]):
            if cell["cell_type"] == "code" and marker in "".join(cell["source"]):
                return i, cell
        raise ValueError(f"Notebook cell containing {marker!r} not found")

    def _notebook_results(self):
        """Read the random-split scores from the notebook's saved cell output."""
        number, cell = self._cell("results = pd.DataFrame")
        text = "".join("".join(o.get("text", "")) for o in cell["outputs"])
        rows = re.findall(r"(Linear|Ridge|Lasso) Regression\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)", text)
        if len(rows) != 3:
            raise ValueError("Could not read the model comparison table from the notebook")
        return {"cell": number,
                "models": [{"name": f"{n} Regression", "mae": float(a), "rmse": float(b), "r2": float(c)}
                           for n, a, b, c in rows]}

    def _analysis_payload(self):
        df = self.df
        train, test = df.iloc[self.train_idx], df.iloc[self.test_idx]
        predicted = self.model.predict(test[FEATURES])
        return {
            "clusters": self._clusters(),
            "correlation": {"features": ENV, "matrix": df[ENV].corr().values.tolist()},
            "random_split": self._notebook_results(),
            "unseen": {
                **metrics(test[TARGET], predicted),
                "train_records": len(train), "test_records": len(test),
                "train_cities": len(self.train_keys),
                "test_cities": int(self._keys(test).nunique()),
                "points": [[float(a), round(float(p), 3), f"{c}, {s}"] for a, p, c, s in
                           zip(test[TARGET], predicted, test["City"], test["State"])],
            },
        }

    def predict(self, values):
        frame = pd.DataFrame([values])[FEATURES]
        prediction = float(self.model.predict(frame)[0])
        # The model is linear, so the prediction splits exactly into these parts.
        pre = self.model.named_steps["preprocessor"]
        ridge = self.model.named_steps["regressor"]
        transformed = pre.transform(frame)
        transformed = transformed.toarray() if hasattr(transformed, "toarray") else transformed
        parts = transformed[0] * ridge.coef_
        scaler = pre.named_transformers_["num"].named_steps["scaler"]
        cats = pre.named_transformers_["cat"].named_steps["encoder"].categories_
        n, n_city = len(NUMERIC), len(cats[0])
        contributions = [{"name": name, "value": float(parts[i]), "reference": float(scaler.mean_[i])}
                         for i, name in enumerate(NUMERIC)]
        contributions.append({"name": "City", "value": float(parts[n:n + n_city].sum())})
        contributions.append({"name": "State", "value": float(parts[n + n_city:].sum())})
        return {"prediction": prediction, "baseline": float(ridge.intercept_), "contributions": contributions,
                "city_known": values["City"] in set(cats[0]), "state_known": values["State"] in set(cats[1])}
