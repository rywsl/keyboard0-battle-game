@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 or later is required.
  pause
  exit /b 1
)
if not exist "dist\game.js" goto build
if not exist "dist\score\actions.bank" goto build
if not exist "dist\score\scenes.bank" goto build
goto serve
:build
  if not exist "node_modules\esbuild\package.json" (
    call npm ci
    if errorlevel 1 goto failed
  )
  call npm run build
  if errorlevel 1 goto failed
:serve
if not defined PORT set "PORT=5187"
echo Open http://127.0.0.1:%PORT%/ in your browser.
echo Press Ctrl+C to stop the local server.
node tools\serve.mjs
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See the message above.
pause
exit /b 1
