@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where.exe node.exe >nul 2>&1
if errorlevel 1 (
    echo Please install Node.js LTS from https://nodejs.org/ and try again.
    pause
    exit /b 1
)
node.exe tools\start-local.mjs
if errorlevel 1 (
    pause
    exit /b 1
)
