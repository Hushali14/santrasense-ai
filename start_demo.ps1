# Starts SantraSense AI Backend (8000), AI Service (8001), and Frontend (5173)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$venvPy = Join-Path $root "backend\.venv\Scripts\python.exe"
$py = if (Test-Path $venvPy) { "& '$venvPy'" } else { "python" }

Write-Host "Starting SantraSense AI demo services..." -ForegroundColor Green

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; $py -m uvicorn main:app --reload --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ai-service'; $py -m uvicorn main:app --reload --port 8001"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Write-Host "Backend:  http://localhost:8000/docs" -ForegroundColor Cyan
Write-Host "AI API:   http://localhost:8001/docs" -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:5173" -ForegroundColor Cyan
