@echo off
setlocal EnableExtensions

cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Microsoft\WinGet\Links;%ProgramFiles%\nodejs;%PATH%"

echo ==================================================
echo   GenAI Creative Studio - Desktop App Builder
echo ==================================================
echo.

REM 1. Build frontend bundle
echo [1/3] Building frontend bundle...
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

REM 2. Ensure backend/.venv has desktop build tools
echo [2/3] Installing desktop build dependencies...
if not exist "backend\.venv\Scripts\python.exe" (
    where uv >nul 2>nul
    if errorlevel 1 (
        echo [Error] backend\.venv not found and 'uv' is not installed. Run setup.bat first or install Python 3.11+.
        pause
        exit /b 1
    )
    uv venv --python 3.11 "backend\.venv"
)

where uv >nul 2>nul
if not errorlevel 1 (
    uv pip install --python "backend\.venv\Scripts\python.exe" -r "backend\requirements-desktop.txt"
) else (
    "backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements-desktop.txt"
)
if errorlevel 1 (
    echo [Error] Failed to install desktop build dependencies.
    pause
    exit /b 1
)

REM 3. Package desktop app with PyInstaller
echo [3/3] Packaging GenAIStudio desktop app...
"backend\.venv\Scripts\pyinstaller.exe" --noconfirm "genai_studio.spec"
if errorlevel 1 (
    echo [Error] PyInstaller build failed.
    pause
    exit /b 1
)

echo.
echo Build complete!
echo Executable: dist\GenAIStudio\GenAIStudio.exe
echo.
pause
