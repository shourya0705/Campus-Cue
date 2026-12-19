@echo off
cd /d "%~dp0"
set "PY=python"
if exist ".venv\Scripts\python.exe" set "PY=.venv\Scripts\python.exe"
"%PY%" tools\build.py || goto fail
"%PY%" server.py --open --online
if errorlevel 1 goto fail
exit /b
:fail
echo Read the message above. See README.md for setup and troubleshooting.
pause
