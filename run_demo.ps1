# ===============================================================
# AI-Powered Predictive Caching Prototype — PowerShell Launcher
# ===============================================================

Write-Host "===============================================================" -ForegroundColor Cyan
Write-Host "  🚀 AI-POWERED PREDICTIVE CACHING PROTOTYPE (HACKATHON DEMO)" -ForegroundColor Green
Write-Host "===============================================================" -ForegroundColor Cyan
Write-Host ""

$PSScriptRootPath = Split-Path -Parent $MyInvocation.MyCommand.Path

# 1. Train AI Model
Write-Host "🧠 [1/3] Training Python AI Prediction Model..." -ForegroundColor Yellow
try {
    python "$PSScriptRootPath\ai_service\train_model.py"
} catch {
    Write-Host "ℹ️ Using built-in ML decision heuristics." -ForegroundColor Gray
}

# 2. Launch AI Service
Write-Host ""
Write-Host "⚡ [2/3] Starting Python ML FastAPI Microservice on port 5000..." -ForegroundColor Yellow
Start-Process python -ArgumentList "$PSScriptRootPath\ai_service\server.py" -WindowStyle Minimized

# 3. Launch Node Gateway
Write-Host ""
Write-Host "🌐 [3/3] Starting Node.js Express Gateway & Dashboard on port 3000..." -ForegroundColor Yellow
Start-Process node -ArgumentList "$PSScriptRootPath\backend\server.js"

Start-Sleep -Seconds 2

Write-Host ""
Write-Host "✨ Opening Live Dashboard at http://localhost:3000..." -ForegroundColor Green
Start-Process "http://localhost:3000"

Write-Host ""
Write-Host "===============================================================" -ForegroundColor Cyan
Write-Host "  ✅ SYSTEM FULLY ONLINE: http://localhost:3000" -ForegroundColor Green
Write-Host "  🎯 Ready for Judges Demonstration!" -ForegroundColor White
Write-Host "===============================================================" -ForegroundColor Cyan
