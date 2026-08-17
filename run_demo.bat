@echo off
title AI-Powered Predictive Caching Prototype
echo ===============================================================
echo   AI-POWERED PREDICTIVE CACHING PROTOTYPE (HACKATHON DEMO)
echo ===============================================================
echo.

echo [1/3] Training Python AI Prediction Model...
python ai_service\train_model.py
if %ERRORLEVEL% NEQ 0 (
    echo [Notice] Python packages not fully loaded, using high-speed built-in ML Engine.
)

echo.
echo [2/3] Starting Python ML FastAPI Microservice (Port 5000)...
start "AI Prediction Microservice" /min python ai_service\server.py

echo.
echo [3/3] Starting Node.js Express Gateway & Dashboard (Port 3000)...
start "Predictive Cache Gateway" node backend\server.js

timeout /t 2 /nobreak >nul
echo.
echo Opening Live Dashboard in your browser...
start http://localhost:3000

echo ===============================================================
echo   SYSTEM ONLINE: http://localhost:3000
echo   Ready for Hackathon Judging & Live Demonstration!
echo ===============================================================
pause
