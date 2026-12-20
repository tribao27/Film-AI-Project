@echo off
setlocal
title Phim AI - Next.js
cd /d "%~dp0apps\web" || exit /b 1
set "NEXT_TELEMETRY_DISABLED=1"
call npm.cmd run dev
if errorlevel 1 pause
