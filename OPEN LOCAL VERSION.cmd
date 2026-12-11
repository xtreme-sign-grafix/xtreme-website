@echo off
rem Builds a fresh copy of the website into the "Local version" folder and opens it in the browser.
rem No server and no internet needed to look at it (only the font loads from Google).
cd /d "%~dp0"
set "PATH=C:\Program Files\Git\cmd;C:\Program Files\nodejs;%PATH%"
echo Getting the latest changes...
git pull --quiet 2>nul
echo Building the local version...
node "node_modules\@11ty\eleventy\cmd.cjs" --output="Local version" --quiet
if errorlevel 1 (
  echo.
  echo Build failed. Send a screenshot of this window to Claude.
  pause
  exit /b 1
)
start "" "%~dp0Local version\index.html"
