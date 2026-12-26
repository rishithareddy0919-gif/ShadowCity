@echo off
cd /d "%~dp0"
if not exist .venv python -m venv .venv || goto :fail
.venv\Scripts\python -m pip install -q -r requirements.txt || goto :fail
.venv\Scripts\python run.py
goto :eof
:fail
echo Setup failed. See README.md.
pause
