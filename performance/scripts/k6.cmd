@echo off
setlocal
set "K6=%ProgramFiles%\k6\k6.exe"
if exist "%K6%" (
  "%K6%" %*
  exit /b %ERRORLEVEL%
)
where k6 >nul 2>&1
if %ERRORLEVEL% equ 0 (
  k6 %*
  exit /b %ERRORLEVEL%
)
echo k6 not found. Install: winget install GrafanaLabs.k6
echo Then open a new terminal, or use: "%ProgramFiles%\k6\k6.exe"
exit /b 1