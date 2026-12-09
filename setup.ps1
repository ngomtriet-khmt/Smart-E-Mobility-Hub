# Cài đặt lần đầu (Windows PowerShell): chạy trong thư mục e-smarthub
#   powershell -ExecutionPolicy Bypass -File .\setup.ps1
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $MyInvocation.MyCommand.Path)

# ---- Kiểm tra Node.js ----
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Chưa cài Node.js. Tải bản LTS tại https://nodejs.org rồi mở lại PowerShell." -ForegroundColor Red
    exit 1
}
$nodeMajor = [int]((node -v).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 20) {
    Write-Host "Node.js $(node -v) quá cũ, cần bản 20 trở lên." -ForegroundColor Red
    exit 1
}

# ---- Tìm Python (python hoặc py) ----
$python = $null
foreach ($cmd in @("python", "py")) {
    if (Get-Command $cmd -ErrorAction SilentlyContinue) {
        try {
            $ver = & $cmd -c "import sys; print('%d.%d' % sys.version_info[:2])" 2>$null
            if ($ver -and ([version]$ver -ge [version]"3.11")) { $python = $cmd; break }
        } catch { }
    }
}
if (-not $python) {
    Write-Host "Không tìm thấy Python 3.11 trở lên. Xem mục 1 trong README.md." -ForegroundColor Red
    exit 1
}
Write-Host "Node.js $(node -v) · Python $(& $python --version)" -ForegroundColor DarkGray

Write-Host "== 1/4 Server (NestJS) ==" -ForegroundColor Cyan
npm --prefix server install
Write-Host "== 2/4 Operator Web Portal ==" -ForegroundColor Cyan
npm --prefix operator-portal install
Write-Host "== 3/4 Student App (Expo) ==" -ForegroundColor Cyan
npm --prefix student-app install
Write-Host "== 4/4 What-if Simulation Engine (Python) ==" -ForegroundColor Cyan
Push-Location simulation-engine
& $python -m venv .venv
.\.venv\Scripts\python -m pip install --upgrade pip
.\.venv\Scripts\python -m pip install -r requirements.txt -r requirements-dev.txt
Pop-Location
Write-Host "Xong. Chạy .\start-all.ps1 để khởi động toàn bộ hệ thống." -ForegroundColor Green
