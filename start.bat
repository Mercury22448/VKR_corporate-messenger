@echo off
chcp 65001 > nul
echo ========================================================
echo   ООО «АГРОНОУТ» — КОРПОРАТИВНЫЙ МЕССЕНДЖЕР
echo   Платформа «True Fields» / «Точные поля»
echo ========================================================
echo.
echo [1/2] Запуск сервера (бэкенд API + WebSocket)...
start "Agronout Messenger - Сервер" cmd /c "cd server && npm run dev"

timeout /t 3 > nul

echo [2/2] Запуск десктопного приложения Windows (Electron)...
cd client && npm run electron:dev
