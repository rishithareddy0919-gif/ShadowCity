"""Checks data, saved model, notebook agreement and API. Run: python -m unittest -v
Needs only the app's requirements (the API is called directly, no extra packages)."""
import asyncio
import json
import unittest

from backend.app import app, store


def call(method, path, body=b""):
    async def run():
        sent = []
        async def receive():
            return {"type": "http.request", "body": body, "more_body": False}
        async def send(message):
            sent.append(message)
        scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": method,
                 "path": path, "raw_path": path.encode(), "root_path": "", "scheme": "http",
                 "query_string": b"", "headers": [], "server": ("test", 80), "client": ("test", 1)}
        await app(scope, receive, send)
        return sent[0]["status"], b"".join(m.get("body", b"") for m in sent[1:])
    return asyncio.run(run())


GOOD = {"NDVI": 0.2, "NDBI": 0.02, "NDWI": -0.25, "Elevation (m)": 219, "Year": 2025,
        "Month_Number": 5, "City": "Delhi", "State": "Delhi"}


class AppTests(unittest.TestCase):
    def test_dataset(self):
        self.assertEqual(store.df.shape, (5587, 12))
        self.assertEqual(len(store.data_payload["cities"]), 99)

    def test_model_matches_notebook_unseen_city_scores(self):
        u = store.analysis_payload["unseen"]
        self.assertAlmostEqual(u["mae"], 4.361862103062125, places=6)
        self.assertAlmostEqual(u["rmse"], 5.346971224992437, places=6)
        self.assertAlmostEqual(u["r2"], 0.24880827168994724, places=6)

    def test_clusters_match_notebook(self):
        self.assertEqual([c["count"] for c in store.analysis_payload["clusters"]["summary"]], [31, 67, 1])

    def test_prediction_and_breakdown(self):
        status, body = call("POST", "/api/predict", json.dumps(GOOD).encode())
        self.assertEqual(status, 200)
        r = json.loads(body)
        total = r["baseline"] + sum(c["value"] for c in r["contributions"])
        self.assertAlmostEqual(total, r["prediction"], places=8)

    def test_bad_input_is_rejected(self):
        for change in ({"NDVI": 5}, {"NDVI": "abc"}, {"NDVI": None}, {"Month_Number": 2.5}, {"City": ""}):
            status, _ = call("POST", "/api/predict", json.dumps({**GOOD, **change}).encode())
            self.assertEqual(status, 422, change)
        self.assertEqual(call("POST", "/api/predict", b"{oops")[0], 400)

    def test_pages_are_served(self):
        for path in ("/", "/app.js", "/app.css", "/api/health", "/api/data", "/api/analysis"):
            self.assertEqual(call("GET", path)[0], 200, path)


if __name__ == "__main__":
    unittest.main()
