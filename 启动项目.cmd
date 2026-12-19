@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [SAIG-20] Starting local Node 24 SQLite asset review server...
node server.mjs
pause
