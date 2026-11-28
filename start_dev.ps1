$ErrorActionPreference = "Stop"

Write-Host "Starting GenAI Creative Studio (Backend :8000 + Frontend :5173)..." -ForegroundColor Cyan

$BackendJob = Start-Process powershell -ArgumentList "-ExecutionPolicy", "Bypass", "-NoExit", "-Command", "cd backend; .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000" -PassThru
$FrontendJob = Start-Process powershell -ArgumentList "-ExecutionPolicy", "Bypass", "-NoExit", "-Command", "cd frontend; npm.cmd run dev -- --host 127.0.0.1 --port 5173" -PassThru

Write-Host "Backend PID: $($BackendJob.Id) -> http://localhost:8000/docs" -ForegroundColor Green
Write-Host "Frontend PID: $($FrontendJob.Id) -> http://localhost:5173" -ForegroundColor Green
