@echo off
chcp 65001 >nul
cd /d "%~dp0"
where npm >nul 2>nul || (echo Сначала установите Node.js LTS: https://nodejs.org & pause & exit /b)
if not exist node_modules\electron call npm install
call npm start
if errorlevel 1 pause
