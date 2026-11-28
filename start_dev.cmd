@echo off
echo Starting GenAI Creative Studio (Backend :8000 + Frontend :5173)...
start "GenAI Studio Backend (:8000)" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
start "GenAI Studio Frontend (:5173)" cmd /k "cd /d "%~dp0frontend" && npm.cmd run dev -- --host 127.0.0.1 --port 5173"
echo Backend:  http://127.0.0.1:8000/docs
echo Frontend: http://localhost:5173
