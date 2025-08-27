# TruyenTranh Website Launcher
Write-Host "🚀 Starting TruyenTranh Website..." -ForegroundColor Green

# Kill existing processes
Write-Host "🔄 Cleaning up existing processes..." -ForegroundColor Yellow
Stop-Process -Name "node" -Force -ErrorAction SilentlyContinue

# Start backend
Write-Host "📡 Starting Backend Server (Port 5000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-Command", "cd '$PWD'; node server.js; Read-Host 'Press Enter to close'" -WindowStyle Normal

# Wait a moment
Start-Sleep -Seconds 3

# Start frontend  
Write-Host "🎨 Starting Frontend Server (Port 3000)..." -ForegroundColor Magenta
Start-Process powershell -ArgumentList "-Command", "cd '$PWD\client'; npm start; Read-Host 'Press Enter to close'" -WindowStyle Normal

# Wait for services to start
Start-Sleep -Seconds 5

Write-Host ""
Write-Host "✅ Website is starting up!" -ForegroundColor Green
Write-Host "🌐 Frontend: http://localhost:3000" -ForegroundColor White
Write-Host "🔧 Backend:  http://localhost:5000/api/health" -ForegroundColor White
Write-Host ""
Write-Host "Both servers are running in separate windows." -ForegroundColor Gray
Write-Host "Close those windows to stop the servers." -ForegroundColor Gray



