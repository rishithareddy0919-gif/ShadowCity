#!/usr/bin/env sh
# macOS / Linux: creates a virtual environment on first run, then starts the app.
set -e
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/python -m pip install -q -r requirements.txt
exec .venv/bin/python run.py
