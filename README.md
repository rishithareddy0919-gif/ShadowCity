# ShadowCity — Urban Heat Island Analysis & Intelligence Platform

A 10-page dashboard built on your cleaned dataset, saved model and notebook.
**LST is Land Surface Temperature, not air temperature.**

## Run it

You need **Python 3.10, 3.11, 3.12 or 3.13** (not 3.14: scikit-learn 1.6.1 has no ready-made package for it).
Node.js is **not** needed; the frontend is already built. The first run needs internet to install packages.

Unzip, open a terminal inside the `shadowcity` folder, then:

**Windows (PowerShell or Command Prompt)**

    python -m venv .venv
    .venv\Scripts\python -m pip install -r requirements.txt
    .venv\Scripts\python run.py

(or double-click `start.bat`)

**macOS / Linux**

    python3 -m venv .venv
    .venv/bin/python -m pip install -r requirements.txt
    .venv/bin/python run.py

(or `sh start.sh`)

Open **http://127.0.0.1:8000**. Stop with Ctrl+C.
If port 8000 is busy: `PORT=8001 .venv/bin/python run.py` (PowerShell: `$env:PORT=8001; .venv\Scripts\python run.py`).

The map's background tiles load from OpenStreetMap, so they need internet. Without it you still see the city markers on a latitude/longitude grid.

## Check it works

    .venv/bin/python -m unittest -v          (Windows: .venv\Scripts\python -m unittest -v)

## Edit the frontend (optional, needs Node.js 18+)

    cd frontend
    npm install
    npm run build

Then restart `run.py`.

## Structure

    backend/   Starlette API: ml.py (model, notebook analysis), app.py (routes, validation)
    data/      unchanged copies of your CSV, .pkl and notebook
    frontend/  React source (src/) and built site (dist/)
    tests/     automated checks

## Where the numbers come from

| Item | Source |
|---|---|
| Statistics, rankings, trends, correlations | computed from `shadowcity_cleaned.csv` |
| Predictions, unseen-city MAE/RMSE/R², actual vs predicted | your saved `.pkl`, not retrained |
| Linear / Ridge / Lasso comparison | your notebook's saved outputs |
| K-Means (k=3) | re-run with your notebook's settings (the object was not saved) |
| Recommendations | rules on each city's rank (upper/lower third) plus general guidance |

## Stack choices

Starlette (the library FastAPI is built on) instead of FastAPI, esbuild instead of Vite, plain CSS instead of
Tailwind, and small custom SVG charts and tile map instead of Recharts and Leaflet. The preferred packages were
not available where this was built, and these keep the install small.

## Things to say honestly in a demo

- The saved model is the **unseen-city Ridge** model (R² 0.249, MAE 4.36 °C). The random-split Lasso (R² 0.206)
  is a different test, so the two scores should not be ranked against each other.
- A simple "average of training cities for that month" scores R² 0.53 on the same test cities. The model treats
  month as a straight line 1–12, but temperature rises to April and then falls. One-hot encoding the month is the
  natural next experiment.
- Kimsar (3,058 m) forms a one-city cluster: an outlier.
- There are 99 city–state pairs but 97 city names: Kanpur and Gorakhpur each appear in two states. Worth checking
  against your data source.
- Some city-months are missing (mostly July–August), which affects month and year averages.
- Correlation is not causation.
