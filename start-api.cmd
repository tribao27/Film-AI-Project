@echo off
setlocal
title Phim AI - PostgreSQL + FastAPI
cd /d "%~dp0apps\backend" || exit /b 1
if not defined PHIM_AI_PYTHON set "PHIM_AI_PYTHON=D:\PhimAI\.venv\Scripts\python.exe"
if not exist "%PHIM_AI_PYTHON%" (
  echo Khong tim thay Python. Xem docs\LOCAL-VA-DEPLOY.md
  pause
  exit /b 1
)
"%PHIM_AI_PYTHON%" run_local.py
if errorlevel 1 pause
