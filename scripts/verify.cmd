@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-and-verify.ps1" %*
exit /b %ERRORLEVEL%
