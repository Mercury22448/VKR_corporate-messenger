Write-Host "========================================================" -ForegroundColor Green
Write-Host "  ООО «АГРОНОУТ» — КОРПОРАТИВНЫЙ МЕССЕНДЖЕР" -ForegroundColor Green
Write-Host "  Десктопное приложение Windows 10/11 (Electron)" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green

Write-Host "`n[1/2] Запуск сервера..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd server; npm run dev"

Start-Sleep -Seconds 3

Write-Host "[2/2] Запуск десктоп-клиента Electron..." -ForegroundColor Cyan
cd client
npm run electron:dev
