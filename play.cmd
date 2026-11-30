@echo off
rem Double-click to play Blockbound: starts the local game server and opens the game in your browser.
title Blockbound
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Blockbound needs Node.js to run on this computer.
  echo Install it from https://nodejs.org/ and then double-click play.cmd again.
  echo.
  pause
  exit /b 1
)
node tools\serve.mjs --open
if errorlevel 1 pause
