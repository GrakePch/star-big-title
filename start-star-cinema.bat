@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20+ is required. Download it from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing STAR CINEMA dependencies ^(first run only^)...
  call npm install --no-audit --no-fund --loglevel=error
  if errorlevel 1 (
    echo.
    echo npm install failed. Check the error message above.
    pause
    exit /b 1
  )
)

echo Launching STAR CINEMA...
call npm start
if errorlevel 1 (
  echo.
  echo STAR CINEMA exited with an error.
  pause
)
