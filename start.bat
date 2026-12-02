@echo off
setlocal EnableExtensions

cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Microsoft\WinGet\Links;%ProgramFiles%\nodejs;%PATH%"

echo ==================================================
echo   GenAI Creative Studio - Quick Launcher
echo ==================================================
echo.

REM 1. Ensure backend/.env exists
if not exist "backend\.env" (
    if exist "backend\.env.example" (
        copy /y "backend\.env.example" "backend\.env" >nul
        echo [Setup] Created backend\.env from backend\.env.example
    )
)

REM 2. Ensure backend/.venv exists (auto-installs Python 3.11 via uv if needed)
if not exist "backend\.venv\Scripts\python.exe" (
    echo [Setup] Creating Python 3.11 virtual environment...
    where uv >nul 2>nul
    if errorlevel 1 (
        where winget >nul 2>nul
        if errorlevel 1 (
            echo [Error] Neither 'uv' nor 'winget' was found. Please install Python 3.11+ manually.
            pause
            exit /b 1
        )
        echo [Setup] Installing 'uv' ^(lightweight Python manager^)...
        winget install -e --id astral-sh.uv --accept-package-agreements --accept-source-agreements
        if errorlevel 1 (
            echo [Error] Failed to install 'uv'. Please install Python 3.11+ manually.
            pause
            exit /b 1
        )
    )

    uv venv --python 3.11 "backend\.venv"
    if errorlevel 1 (
        echo [Error] Failed to create Python 3.11 virtual environment.
        pause
        exit /b 1
    )

    echo [Setup] Installing backend dependencies...
    uv pip install --python "backend\.venv\Scripts\python.exe" -r "backend\requirements.txt"
    if errorlevel 1 (
        echo [Error] Failed to install backend dependencies.
        pause
        exit /b 1
    )
)

REM 3. Ensure frontend/dist is built (auto-installs Node.js LTS via winget if needed)
if not exist "frontend\dist\index.html" (
    echo [Setup] Building frontend bundle...
    where npm >nul 2>nul
    if errorlevel 1 (
        where winget >nul 2>nul
        if errorlevel 1 (
            echo [Error] Node.js is not installed and 'winget' was not found. Please install Node.js 18+ manually.
            pause
            exit /b 1
        )
        echo [Setup] Installing Node.js LTS...
        winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
        if errorlevel 1 (
            echo [Error] Failed to install Node.js LTS.
            pause
            exit /b 1
        )
    )

    pushd frontend
    if not exist "node_modules" (
        call npm install
        if errorlevel 1 (
            popd
            echo [Error] npm install failed.
            pause
            exit /b 1
        )
    )
    call npm run build
    if errorlevel 1 (
        popd
        echo [Error] Frontend build failed.
        pause
        exit /b 1
    )
    popd
)

echo.
echo Starting GenAI Creative Studio at http://localhost:8000
echo Press Ctrl+C (or close this window) to stop the server.
echo.

start "" /b cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:8000"
"backend\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --app-dir backend
