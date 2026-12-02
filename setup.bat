@echo off
setlocal EnableExtensions

cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Microsoft\WinGet\Links;%ProgramFiles%\nodejs;%PATH%"

echo ==================================================
echo   GenAI Creative Studio - Windows Setup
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
)

echo [Setup] Installing backend dependencies...
where uv >nul 2>nul
if not errorlevel 1 (
    uv pip install --python "backend\.venv\Scripts\python.exe" -r "backend\requirements.txt"
) else (
    "backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements.txt"
)
if errorlevel 1 (
    echo [Error] Failed to install backend dependencies.
    pause
    exit /b 1
)

REM 3. Ensure frontend dependencies & production bundle are ready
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
    echo [Setup] Installing frontend dependencies...
    call npm install
    if errorlevel 1 (
        popd
        echo [Error] npm install failed.
        pause
        exit /b 1
    )
)
if not exist "dist\index.html" (
    echo [Setup] Building frontend bundle...
    call npm run build
    if errorlevel 1 (
        popd
        echo [Error] Frontend build failed.
        pause
        exit /b 1
    )
)
popd

echo.
echo Setup complete!
echo - Start dev servers:  start_dev.cmd
echo - Build desktop .exe: build_desktop.bat
echo.
