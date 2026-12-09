# Build Web quản trị và App sinh viên (bản web) rồi đưa lên Cloudflare Pages.
# Cách dùng (chạy ở thư mục gốc e-smarthub):
#   .\deploy-web.ps1 -ApiUrl https://ehub-server-xxxx.onrender.com
# Lần đầu cần đăng nhập Cloudflare:  npx wrangler login

param(
  [Parameter(Mandatory = $true)][string]$ApiUrl,
  [string]$AdminProject = "ehub-a01-09-admin",
  [string]$StudentProject = "ehub-a01-09-student"
)

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
$ApiUrl = $ApiUrl.TrimEnd("/")

function Step($msg) { Write-Host ""; Write-Host "==> $msg" -ForegroundColor Cyan }

Step "Kiểm tra server $ApiUrl (có thể mất tới 1 phút nếu server đang ngủ)"
$ok = $false
for ($i = 0; $i -lt 12; $i++) {
  try {
    $r = Invoke-RestMethod -Uri "$ApiUrl/api/health" -TimeoutSec 15
    if ($r.status -eq "ok") { $ok = $true; break }
  } catch { Start-Sleep -Seconds 5 }
}
if ($ok) { Write-Host "Server đang chạy." -ForegroundColor Green }
else { Write-Host "Chưa gọi được $ApiUrl/api/health. Vẫn tiếp tục build, kiểm tra lại link Render sau." -ForegroundColor Yellow }

function Deploy-Pages($dir, $project) {
  # Tạo project nếu chưa có (lệnh báo lỗi khi project đã tồn tại thì bỏ qua)
  $prev = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  npx --yes wrangler pages project create $project --production-branch main 2>$null | Out-Null
  $ErrorActionPreference = $prev
  npx --yes wrangler pages deploy $dir --project-name $project --branch main --commit-dirty=true
  if ($LASTEXITCODE -ne 0) { throw "Deploy $project thất bại." }
}

Step "Build Web quản trị (operator-portal)"
Set-Location "$Root\operator-portal"
$env:VITE_API_URL = "$ApiUrl/api"
$env:VITE_WS_URL = $ApiUrl
npm run build
if ($LASTEXITCODE -ne 0) { throw "Build operator-portal thất bại." }
Remove-Item Env:VITE_API_URL, Env:VITE_WS_URL
Deploy-Pages "dist" $AdminProject

Step "Build App sinh viên bản web (student-app)"
Set-Location "$Root\student-app"
$env:EXPO_PUBLIC_API_URL = "$ApiUrl/api"
npx expo export --platform web --clear
if ($LASTEXITCODE -ne 0) { throw "Build student-app thất bại." }
Remove-Item Env:EXPO_PUBLIC_API_URL
Deploy-Pages "dist" $StudentProject

Set-Location $Root
Step "Xong"
Write-Host "Web quản trị : https://$AdminProject.pages.dev" -ForegroundColor Green
Write-Host "App sinh viên: https://$StudentProject.pages.dev" -ForegroundColor Green
Write-Host "Server       : $ApiUrl/api/health" -ForegroundColor Green
