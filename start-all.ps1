# Khởi động 4 thành phần, mỗi thành phần một cửa sổ PowerShell riêng
#   powershell -ExecutionPolicy Bypass -File .\start-all.ps1
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\simulation-engine'; .\.venv\Scripts\uvicorn app.main:app --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\server'; npm run start:dev"
Start-Sleep -Seconds 6
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\operator-portal'; npm run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\student-app'; npx expo start"
Write-Host "Operator Portal: http://localhost:5173   (admin / admin123)"
Write-Host "Student App    : quét QR bằng Expo Go, hoặc bấm 'w' trong cửa sổ Expo để mở bản web (minh.nguyen / 123456)"
