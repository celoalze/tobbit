$ErrorActionPreference = "Stop"

# Web + inbox BFF locais, sem precisar de `vercel login`.
# - Inbox BFF: node scripts/inbox-server.mjs (mesma lógica de api/inbox.ts) em http://localhost:3000
# - Expo web: http://localhost:8081
# Alternativa com Vercel (exige `vercel login` prévio):
#   npx vercel dev --listen 3000

$inbox = "node scripts/inbox-server.mjs"
$expo = "npx expo start --web"

Write-Host "Starting local inbox BFF (http://localhost:3000) and Expo web (http://localhost:8081)..." -ForegroundColor Cyan
Write-Host "Setting EXPO_PUBLIC_INBOX_API_URL to http://localhost:3000/api/inbox" -ForegroundColor Cyan
Write-Host "Env precisa estar setado ANTES do Metro bundlar (é inlined no build)." -ForegroundColor Yellow

$env:EXPO_PUBLIC_INBOX_API_URL = "http://localhost:3000/api/inbox"

Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd '$PWD'; $env:EXPO_PUBLIC_INBOX_API_URL='http://localhost:3000/api/inbox'; $inbox"
Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd '$PWD'; $env:EXPO_PUBLIC_INBOX_API_URL='http://localhost:3000/api/inbox'; $expo"

Write-Host "Both processes started in separate windows. Close them to stop." -ForegroundColor Green
