@echo off
title IronCore Pro Gear - Presentation Launcher
cd /d "%~dp0"
node scripts\run-local.js
if errorlevel 1 (
  echo.
  echo Press any key to close...
  pause >nul
)
