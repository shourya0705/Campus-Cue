@echo off
cd /d "%~dp0"
echo Setting up local Whisper and Piper. Internet needed for the first download.
if exist ".venv\Scripts\python.exe" goto install
py -3.12 -m venv .venv || py -3.11 -m venv .venv || python -m venv .venv || goto fail
:install
".venv\Scripts\python.exe" -m pip install --upgrade pip || goto fail
".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto fail
".venv\Scripts\python.exe" tools\download.py || goto fail
echo Voice setup complete. Opening CampusCue.
call Start.bat
exit /b
:fail
echo Check your internet and install 64-bit Python 3.12 with the Python launcher. See README.md.
echo You can still open the bundled HTML for text search.
pause
