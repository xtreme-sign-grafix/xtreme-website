@echo off
rem Double-click to start the website preview and the admin panel on this computer.
rem Website: http://localhost:8080   Admin: http://localhost:8080/admin/
rem Keep this window open while you work. Close it to stop.
cd /d "%~dp0"
set "PATH=C:\Program Files\Git\cmd;C:\Program Files\nodejs;%PATH%"
rem take in any edits made in the online admin panel first
git pull --rebase --autostash
if not exist node_modules (
  echo Installing tools for the first time...
  call "C:\Program Files\nodejs\npm.cmd" install
)
start "" "http://localhost:8080/admin/"
"C:\Program Files\nodejs\node.exe" node_modules\concurrently\dist\bin\index.js -n site,admin -c cyan,magenta "node node_modules/@11ty/eleventy/cmd.cjs --serve --port=8080" "node node_modules/decap-server/dist/index.js"
