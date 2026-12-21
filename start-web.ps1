Write-Host "========================================================" -ForegroundColor Green
Write-Host "  ООО «АГРОНОУТ» — ЗАПУСК СЕРВЕРА И ВЕБ-КЛИЕНТА" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green

Write-Host "`n[1/2] Запуск сервера..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd server; npm run dev"

Start-Sleep -Seconds 3

Write-Host "[2/2] Запуск клиента..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd client; npm run dev"

Start-Sleep -Seconds 2
Start-Process "http://localhost:5173"
