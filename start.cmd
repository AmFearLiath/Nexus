@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js ab 22.12 wird benoetigt. & pause & exit /b 1)
node --experimental-sqlite src\main.js --open
if errorlevel 1 pause
