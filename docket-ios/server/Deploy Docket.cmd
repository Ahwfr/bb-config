@echo off
title Docket: deploy the team server to Cloudflare
cd /d "%~dp0"
rem Needs Node.js. The first run opens a browser tab to sign in to Cloudflare. Nothing secret is printed or saved here.
echo 1/3 Installing the tools...
call npm install
if errorlevel 1 (echo INSTALL FAILED & pause & exit /b 1)
echo.
echo 2/3 Deploying to Cloudflare...
call npx wrangler deploy
if errorlevel 1 (echo DEPLOY FAILED & pause & exit /b 1)
echo.
echo 3/3 The key the Discord bot uses to reach this server.
echo     Only needed to link the bot. Skip it with N, run this file again later if you want it.
choice /m "Set the bot key now"
if errorlevel 2 goto done
echo Type any long random text when asked. You will type the same text again in the bot folder.
call npx wrangler secret put BRIDGE_KEY
:done
echo.
echo Done. Open the address printed above (ends in workers.dev) on any phone or PC.
pause
