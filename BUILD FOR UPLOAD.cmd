@echo off
rem Double-click to make the final website files in the "upload" folder.
rem Upload everything inside "upload" to the web host. The admin panel is not included.
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
if exist upload rmdir /s /q upload
node node_modules\@11ty\eleventy\cmd.cjs --output=upload
echo.
echo Done. The website files are in the "upload" folder.
pause
