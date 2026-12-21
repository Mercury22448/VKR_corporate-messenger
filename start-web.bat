@echo off
chcp 65001 > nul
echo ========================================================
echo   ООО «АГРОНОУТ» — ЗАПУСК СЕРВЕРА И ВЕБ-КЛИЕНТА
echo ========================================================
echo.
echo [1/2] Запуск бэкенда API (порт 4000)...
start "Agronout Backend" cmd /c "cd server && npm run dev"

timeout /t 3 > nul

echo [2/2] Запуск фронтенда (порт 5173)...
start "Agronout Frontend" cmd /c "cd client && npm run dev"

timeout /t 2 > nul
start http://localhost:5173
echo.
echo Приложение открыто по адресу: http://localhost:5173
echo Сервер работает по адресу: http://localhost:4000
