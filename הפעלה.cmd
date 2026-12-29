@echo off
rem Starts the app and opens it in the browser. Closing this window stops it.
cd /d "%~dp0"

rem Already running: only open it.
curl.exe -s -o nul --max-time 3 http://localhost:5173/ && (
  start "" http://localhost:5173/
  exit /b
)

call npm.cmd run dev -- --host --port 5173 --strictPort --open
pause
