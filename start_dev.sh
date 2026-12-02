#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Starting GenAI Creative Studio (Backend :8000 + Frontend :5173)..."

(
  cd "$ROOT_DIR/backend"
  ./.venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
) &
BACKEND_PID=$!

(
  cd "$ROOT_DIR/frontend"
  npm run dev -- --host 127.0.0.1 --port 5173
) &
FRONTEND_PID=$!

cleanup() {
  echo ""
  echo "Stopping servers..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
}
trap cleanup INT TERM EXIT

echo "Backend  -> http://localhost:8000/docs (PID $BACKEND_PID)"
echo "Frontend -> http://localhost:5173 (PID $FRONTEND_PID)"

wait
