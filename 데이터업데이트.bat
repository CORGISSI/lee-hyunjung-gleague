@echo off
chcp 65001 > nul
cd /d "%~dp0"
where node > /dev/null 2>&1
if errorlevel 1 (
  echo Node.js가 설치되어 있지 않습니다. https://nodejs.org 에서 설치해 주세요.
  pause
  exit /b 1
)
node update-data.js
pause
