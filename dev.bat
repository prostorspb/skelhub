@echo off
chcp 65001 >nul
echo ====================================
echo   NodePrint Dev Server
echo ====================================
echo.

:: Kill any process using port 5173
echo Checking port 5173...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5173 ^| findstr LISTENING') do (
    echo Killing process %%a on port 5173...
    taskkill /F /PID %%a >nul 2>&1
)

echo Starting dev server on http://localhost:5173
echo Press Ctrl+C to stop
echo.

pnpm dev
