@echo off
echo Stopping servers listening on ports 8000 and 5173...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000 " ^| findstr "0.0.0.0:0 [::]:0"') do (
    echo Stopping PID %%a on port 8000...
    taskkill /F /T /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5173 " ^| findstr "0.0.0.0:0 [::]:0"') do (
    echo Stopping PID %%a on port 5173...
    taskkill /F /T /PID %%a >nul 2>&1
)
echo Done.
