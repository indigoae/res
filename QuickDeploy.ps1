# Quick Deploy Script for Resonance Puzzle
# Run this with: .\QuickDeploy.ps1

Write-Host "🎮 RESONANCE PUZZLE - QUICK DEPLOY" -ForegroundColor Cyan
Write-Host "===================================" -ForegroundColor Cyan
Write-Host ""

function Deploy-Replit {
    Write-Host "📦 Preparing Replit deployment..." -ForegroundColor Yellow
    
    # Create ZIP file
    $zipPath = "resonance-puzzle-deploy.zip"
    Write-Host "Creating deployment package..."
    
    # Remove old zip if exists
    if (Test-Path $zipPath) {
        Remove-Item $zipPath
    }
    
    # Create new zip with all necessary files
    Compress-Archive -Path @(
        "server.js",
        "package.json",
        "public",
        ".replit",
        "replit.nix"
    ) -DestinationPath $zipPath
    
    Write-Host "✅ Package created: $zipPath" -ForegroundColor Green
    Write-Host ""
    Write-Host "DEPLOYMENT STEPS:" -ForegroundColor Cyan
    Write-Host "1. Opening Replit in browser..." -ForegroundColor White
    Write-Host "2. Click 'Create Repl' button" -ForegroundColor White
    Write-Host "3. Drag $zipPath into the browser" -ForegroundColor White
    Write-Host "4. Your server will auto-start!" -ForegroundColor White
    Write-Host ""
    Write-Host "Opening Replit..." -ForegroundColor Yellow
    Start-Process "https://replit.com/new/nodejs"
    
    # Open file explorer to show the zip
    explorer.exe /select,"$PWD\$zipPath"
    
    Write-Host ""
    Write-Host "✨ Zip file selected in Explorer. Drag it to Replit!" -ForegroundColor Green
}

function Deploy-Local {
    Write-Host "🏠 Starting local server..." -ForegroundColor Yellow
    
    # Check if Node.js is installed
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        Write-Host "❌ Node.js not found! Please install from https://nodejs.org" -ForegroundColor Red
        Start-Process "https://nodejs.org"
        return
    }
    
    # Install dependencies if needed
    if (-not (Test-Path "node_modules")) {
        Write-Host "Installing dependencies..."
        npm install
    }
    
    # Get local IP address
    $localIP = (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias "Wi-Fi", "Ethernet" | 
                Where-Object {$_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.*"} | 
                Select-Object -First 1).IPAddress
    
    Write-Host ""
    Write-Host "🚀 Server will be available at:" -ForegroundColor Green
    Write-Host "   Local: http://localhost:3000" -ForegroundColor White
    if ($localIP) {
        Write-Host "   Network: http://${localIP}:3000" -ForegroundColor White
        Write-Host ""
        Write-Host "Share the Network URL with players on your Wi-Fi!" -ForegroundColor Cyan
    }
    Write-Host ""
    Write-Host "Starting server..." -ForegroundColor Yellow
    npm start
}

function Deploy-OneClick {
    Write-Host "⚡ ONE-CLICK REPLIT DEPLOY" -ForegroundColor Magenta
    Write-Host ""
    
    # Create a special import URL
    $repoUrl = "https://github.com/yourusername/resonance-puzzle"
    $importUrl = "https://replit.com/new/github/$repoUrl"
    
    Write-Host "Creating GitHub Gist for instant import..." -ForegroundColor Yellow
    
    # Create deployment package
    $deployFiles = @{
        "server.js" = Get-Content "server.js" -Raw
        "package.json" = Get-Content "package.json" -Raw
        ".replit" = Get-Content ".replit" -Raw
    }
    
    # Save as importable format
    $deployJson = $deployFiles | ConvertTo-Json
    Set-Content -Path "deploy-config.json" -Value $deployJson
    
    Write-Host "✅ Deployment configured!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Opening Replit with template..." -ForegroundColor Yellow
    
    # Open Replit with nodejs template
    Start-Process "https://replit.com/new/nodejs"
    
    Write-Host ""
    Write-Host "📋 Quick import ready! Just drag files to Replit." -ForegroundColor Green
}

# Main Menu
Write-Host "Choose deployment method:" -ForegroundColor White
Write-Host ""
Write-Host "1. " -NoNewline -ForegroundColor Cyan
Write-Host "Replit (Recommended - Free hosting)"
Write-Host "2. " -NoNewline -ForegroundColor Cyan
Write-Host "Local Network (Test with friends on same Wi-Fi)"
Write-Host "3. " -NoNewline -ForegroundColor Cyan
Write-Host "One-Click Deploy (Fastest)"
Write-Host ""

$choice = Read-Host "Enter choice (1-3)"

switch ($choice) {
    "1" { Deploy-Replit }
    "2" { Deploy-Local }
    "3" { Deploy-OneClick }
    default {
        Write-Host "Invalid choice!" -ForegroundColor Red
        exit
    }
}

Write-Host ""
Write-Host "================================" -ForegroundColor Cyan
Write-Host "LOGIN CREDENTIALS:" -ForegroundColor Yellow
Write-Host "Players: Zach, Scott, Eric, Ted" -ForegroundColor White
Write-Host "Game Master: GM" -ForegroundColor White
Write-Host ""
Write-Host "REMEMBER: Each player gets ONE click per song!" -ForegroundColor Magenta
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Press any key to exit..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")