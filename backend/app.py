"""HTTP API plus static hosting of the built dashboard."""
import json
import math
from pathlib import Path

from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.gzip import GZipMiddleware
from starlette.responses import JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from .ml import Store

DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
store = Store()

# field: (minimum, maximum, must be a whole number)
LIMITS = {
    "NDVI": (-1, 1, False),
    "NDBI": (-1, 1, False),
    "NDWI": (-1, 1, False),
    "Elevation (m)": (-500, 9000, False),
    "Year": (2000, 2100, True),
    "Month_Number": (1, 12, True),
}


def validate(body):
    if not isinstance(body, dict):
        return None, {"body": "Send a JSON object."}
    values, errors = {}, {}
    for name, (low, high, whole) in LIMITS.items():
        raw = body.get(name)
        try:
            if isinstance(raw, bool):
                raise ValueError
            number = float(raw)
        except (TypeError, ValueError, OverflowError):
            errors[name] = "Enter a number."
            continue
        if not math.isfinite(number) or not low <= number <= high:
            errors[name] = f"Must be between {low} and {high}."
        elif whole and number != int(number):
            errors[name] = "Must be a whole number."
        else:
            values[name] = int(number) if whole else number
    for name in ("City", "State"):
        raw = body.get(name)
        if not isinstance(raw, str) or not raw.strip() or len(raw) > 80:
            errors[name] = "Required (up to 80 characters)."
        else:
            values[name] = raw.strip()
    return values, errors


async def health(request):
    return JSONResponse({"status": "ok", "records": len(store.df)})


async def data(request):
    return JSONResponse(store.data_payload)


async def analysis(request):
    return JSONResponse(store.analysis_payload)


async def predict(request):
    try:
        body = json.loads(await request.body())
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JSONResponse({"errors": {"body": "Invalid JSON."}}, status_code=400)
    values, errors = validate(body)
    if errors:
        return JSONResponse({"errors": errors}, status_code=422)
    try:
        result = store.predict(values)
    except Exception as exc:  # show the reason instead of a blank failure
        return JSONResponse({"errors": {"model": f"The model could not predict: {exc}"}}, status_code=500)
    outside = [n for n, (lo, hi) in store.ranges.items() if not lo <= values[n] <= hi]
    return JSONResponse({**result, "inputs": values, "outside_training_data": outside})


routes = [
    Route("/api/health", health),
    Route("/api/data", data),
    Route("/api/analysis", analysis),
    Route("/api/predict", predict, methods=["POST"]),
    Mount("/", StaticFiles(directory=DIST, html=True, check_dir=False)),
]
app = Starlette(routes=routes, middleware=[Middleware(GZipMiddleware, minimum_size=1000)])
