"""Start ShadowCity: python run.py  (then open http://127.0.0.1:8000)"""
import os

import uvicorn

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    print(f"\n  ShadowCity is starting at http://127.0.0.1:{port}\n")
    uvicorn.run("backend.app:app", host="127.0.0.1", port=port, log_level="warning")
