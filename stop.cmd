@echo off
setlocal
cd /d "%~dp0"
node src\control.js stop
if errorlevel 1 pause
