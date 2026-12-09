@echo off
rem Double-click to publish what you changed on this computer.
rem 1) takes in any edits made in the online admin panel, 2) sends your changes to GitHub,
rem 3) Netlify sees them and rebuilds the website by itself (1-2 minutes).
cd /d "%~dp0"
set "PATH=C:\Program Files\Git\cmd;C:\Program Files\nodejs;%PATH%"
echo Getting the latest version from GitHub...
git pull --rebase --autostash
echo.
echo Sending your changes...
git add -A
git commit -m "Update from this computer"
git push
echo.
echo Done. Netlify is rebuilding the site now; refresh the preview link in 1-2 minutes.
pause