$ErrorActionPreference = "Stop"

$vercel = "npx vercel dev --listen 3000"
$expo = "npx expo start --web"

Write-Host "Starting Vercel API (http://localhost:3000) and Expo web (http://localhost:8081)..." -ForegroundColor Cyan
Write-Host "Setting EXPO_PUBLIC_INBOX_API_URL to http://localhost:3000/api/inbox" -ForegroundColor Cyan

$env:EXPO_PUBLIC_INBOX_API_URL = "http://localhost:3000/api/inbox"

Start-Process -NoNewWindow -FilePath "powershell" -ArgumentList "-NoProfile", "-Command", $vercel
Start-Process -NoNewWindow -FilePath "powershell" -ArgumentList "-NoProfile", "-Command", $expo

Write-Host "Both processes started. Close their terminals to stop." -ForegroundColor Green
