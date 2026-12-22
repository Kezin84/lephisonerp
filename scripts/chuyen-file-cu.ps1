# Chuyển file Cloudinary cũ sang riêng tư. Khóa chỉ nằm trong bộ nhớ, không ghi ra file.
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$script = Join-Path $PSScriptRoot 'migrate-cloudinary-private.mjs'
$log = Join-Path $PSScriptRoot '..\..\..\KET_QUA_CHUYEN_FILE.txt'

function Read-Secret($label) {
  $secure = Read-Host $label -AsSecureString
  return (New-Object System.Net.NetworkCredential('', $secure)).Password.Trim()
}

function Invoke-Step($title, $nodeArgs) {
  $header = "`r`n=== $title - $(Get-Date -Format 'dd/MM/yyyy HH:mm:ss') ==="
  Write-Host $header -ForegroundColor Cyan
  Add-Content -Path $log -Value $header -Encoding UTF8
  & node $script @nodeArgs 2>&1 | ForEach-Object {
    $line = "$_"
    Write-Host $line
    Add-Content -Path $log -Value $line -Encoding UTF8
  }
  return
}

$sa = Get-ChildItem (Join-Path $HOME 'Downloads') -Filter 'chusonproject-firebase-adminsdk-*.json' -ErrorAction SilentlyContinue |
  Where-Object { $_.Length -gt 500 } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$saPath = if ($sa) { $sa.FullName } else { '' }
while (-not $saPath -or -not (Test-Path -LiteralPath $saPath)) {
  $saPath = (Read-Host 'Không thấy file khóa Firebase. Kéo file chusonproject-firebase-adminsdk-....json vào đây rồi Enter').Trim('"', ' ')
}
Write-Host "File khóa Firebase: $saPath"

try {
  $env:GOOGLE_APPLICATION_CREDENTIALS = $saPath
  $env:CLOUDINARY_API_KEY = Read-Secret 'Dán API Key của Root (chỉ hiện dấu * là đúng)'
  $env:CLOUDINARY_API_SECRET = Read-Secret 'Dán API Secret của Root'

  Invoke-Step 'BƯỚC 1: LIỆT KÊ, chưa thay đổi gì' @()
  if ((Read-Host "`nGõ 1 để chuyển thử MỘT file, gõ phím khác để dừng") -ne '1') { return }

  Invoke-Step 'BƯỚC 2: THỬ MỘT FILE' @('--apply', '--limit=1')
  Write-Host "`nMở sonai.tech, tải lại trang, xem file vừa chuyển còn mở được không." -ForegroundColor Yellow
  if ((Read-Host 'Mở được bình thường thì gõ HET để chuyển tất cả, gõ phím khác để dừng') -ne 'HET') { return }

  Invoke-Step 'BƯỚC 3: CHUYỂN TẤT CẢ' @('--apply')
} finally {
  Remove-Item Env:CLOUDINARY_API_KEY, Env:CLOUDINARY_API_SECRET, Env:GOOGLE_APPLICATION_CREDENTIALS -ErrorAction SilentlyContinue
  Write-Host "`nKết quả đã lưu: $((Resolve-Path $log -ErrorAction SilentlyContinue).Path)" -ForegroundColor Green
}
