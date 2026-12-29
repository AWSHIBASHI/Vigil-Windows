@echo off
call "%~dp0verify.cmd" -CheckOnly %*
exit /b %ERRORLEVEL%
