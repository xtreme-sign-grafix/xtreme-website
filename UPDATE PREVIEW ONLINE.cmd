@echo off
rem Double-click to rebuild the website and publish it to the Netlify preview link.
rem Needs a one-time "netlify login" and "netlify link" (already done by Claude).
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
echo Building the website...
if exist upload rmdir /s /q upload
node node_modules\@11ty\eleventy\cmd.cjs --output=upload
echo.
echo Publishing to Netlify...
node node_modules\netlify-cli\bin\run.js deploy --prod --dir=upload --message "Update from this computer"
echo.
echo Done. Refresh the preview link to see the changes.
pause
