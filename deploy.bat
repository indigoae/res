@echo off
echo ====================================
echo Resonance Puzzle - Auto Deployment
echo ====================================
echo.

:: Check for Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo Please install from: https://nodejs.org
    pause
    exit /b 1
)

echo Choose deployment method:
echo.
echo 1. Deploy to Replit (Easiest - No account needed)
echo 2. Deploy to Render (Auto-deploy from GitHub)
echo 3. Deploy to Vercel (Serverless)
echo 4. Run locally (Test on this computer)
echo 5. Quick Replit (Open browser directly)
echo.

set /p choice="Enter choice (1-5): "

if "%choice%"=="1" goto replit
if "%choice%"=="2" goto render
if "%choice%"=="3" goto vercel
if "%choice%"=="4" goto local
if "%choice%"=="5" goto quick_replit
goto invalid

:replit
echo.
echo Deploying to Replit...
echo.
echo INSTRUCTIONS:
echo 1. Opening Replit in your browser...
echo 2. Click "Create Repl"
echo 3. Choose "Import from GitHub" or drag the project folder
echo 4. Replit will auto-start your server!
echo.
start https://replit.com/new/nodejs
echo.
echo Creating ZIP file for easy upload...
powershell Compress-Archive -Path * -DestinationPath resonance-puzzle.zip -Force
echo.
echo resonance-puzzle.zip created! Upload this to Replit.
pause
goto end

:render
echo.
echo Setting up Render deployment...
echo.
:: Create render.yaml
echo services: > render.yaml
echo   - type: web >> render.yaml
echo     name: resonance-puzzle >> render.yaml
echo     env: node >> render.yaml
echo     buildCommand: npm install >> render.yaml
echo     startCommand: npm start >> render.yaml
echo.
echo render.yaml created!
echo.
echo NEXT STEPS:
echo 1. Push to GitHub: git push
echo 2. Go to: https://dashboard.render.com
echo 3. Connect your GitHub repo
echo 4. Auto-deploys on every push!
echo.
start https://dashboard.render.com
pause
goto end

:vercel
echo.
echo Deploying to Vercel...
echo.
:: Check for Vercel CLI
where vercel >nul 2>nul
if %errorlevel% neq 0 (
    echo Installing Vercel CLI...
    npm install -g vercel
)
echo Running Vercel deployment...
vercel --prod
pause
goto end

:local
echo.
echo Starting local server...
echo.
if not exist node_modules (
    echo Installing dependencies...
    npm install
)
echo.
echo Server starting at http://localhost:3000
echo.
echo Share this address with players on your network:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    echo http:%%a:3000
)
echo.
npm start
pause
goto end

:quick_replit
echo.
echo QUICK REPLIT DEPLOYMENT
echo =======================
echo.
echo Creating project archive...
powershell Compress-Archive -Path * -DestinationPath resonance-puzzle.zip -Force
echo.
echo Opening Replit...
start https://replit.com/new/nodejs
echo.
echo INSTRUCTIONS:
echo 1. Browser opened to Replit
echo 2. Drag resonance-puzzle.zip into the browser
echo 3. Click "Import"
echo 4. Your game will auto-start!
echo.
echo File ready: resonance-puzzle.zip
explorer .
pause
goto end

:invalid
echo Invalid choice!
pause

:end
echo.
echo Deployment process complete!
echo.
echo LOGIN CREDENTIALS:
echo Players: Zach, Scott, Eric, Ted
echo Game Master: GM
echo.
pause