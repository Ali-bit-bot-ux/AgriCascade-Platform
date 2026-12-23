# Starts the API (8010) and the website (3010). First run: see README.md.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path "$root\web\.next\BUILD_ID")) { npm --prefix "$root\web" run build }
$api = Start-Process python -PassThru -NoNewWindow -ArgumentList "-m", "uvicorn", "app.main:app", "--app-dir", "`"$root\backend`"", "--host", "127.0.0.1", "--port", "8010", "--timeout-keep-alive", "75"
try {
    Start-Process "http://127.0.0.1:3010"
    npm --prefix "$root\web" start
} finally {
    if (-not $api.HasExited) { Stop-Process -Id $api.Id }
}
