@echo off
title Finans Asistan
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurup tekrar deneyin. & pause & exit /b 1)
if not exist "server\node_modules" (echo Sunucu hazirlaniyor... & pushd server & call npm install & popd)
if not exist "app\node_modules" (echo Uygulama hazirlaniyor... & pushd app & call npm install & popd)
start "Finans Asistan Sunucu" /d "%~dp0server" cmd /k npm start
cd app
call npx expo start --web
