#!/bin/bash

# Auto-deployment script for Resonance Puzzle Multiplayer
# Works with Replit, Railway, or Render

echo "🎮 Resonance Puzzle - Auto Deployment"
echo "======================================"

# Check if git is initialized
if [ ! -d .git ]; then
    echo "Initializing git repository..."
    git init
    git add .
    git commit -m "Initial commit - Resonance Puzzle Multiplayer"
fi

# Function to deploy to Replit
deploy_replit() {
    echo "📦 Deploying to Replit..."
    
    # Check if Replit CLI is installed
    if ! command -v replit &> /dev/null; then
        echo "Installing Replit CLI..."
        npm install -g @replit/cli
    fi
    
    # Import to Replit
    echo "Creating Replit project..."
    replit repos create resonance-puzzle-dnd \
        --language nodejs \
        --title "Resonance Puzzle Multiplayer"
    
    echo "✅ Deployed to Replit!"
    echo "Visit: https://resonance-puzzle-dnd.$REPLIT_USERNAME.repl.co"
}

# Function to deploy to Railway
deploy_railway() {
    echo "🚂 Deploying to Railway..."
    
    # Install Railway CLI if needed
    if ! command -v railway &> /dev/null; then
        echo "Installing Railway CLI..."
        npm install -g @railway/cli
    fi
    
    # Login and deploy
    railway login
    railway init -n resonance-puzzle
    railway up
    
    echo "✅ Deployed to Railway!"
    railway domain
}

# Function to deploy to Render
deploy_render() {
    echo "🎨 Deploying to Render..."
    
    # Create render.yaml
    cat > render.yaml << EOF
services:
  - type: web
    name: resonance-puzzle
    env: node
    buildCommand: npm install
    startCommand: npm start
    envVars:
      - key: NODE_ENV
        value: production
EOF
    
    echo "render.yaml created!"
    echo "Now:"
    echo "1. Push to GitHub"
    echo "2. Connect repo at https://dashboard.render.com"
    echo "3. Auto-deploys on every push!"
}

# Function for Vercel deployment (serverless)
deploy_vercel() {
    echo "▲ Deploying to Vercel..."
    
    # Create vercel.json
    cat > vercel.json << EOF
{
  "version": 2,
  "builds": [
    {
      "src": "server.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "/server.js"
    }
  ]
}
EOF
    
    # Install Vercel CLI if needed
    if ! command -v vercel &> /dev/null; then
        echo "Installing Vercel CLI..."
        npm install -g vercel
    fi
    
    vercel --prod
    
    echo "✅ Deployed to Vercel!"
}

# Menu
echo ""
echo "Choose deployment platform:"
echo "1) Replit (Easiest - Free)"
echo "2) Railway (Good for production)"
echo "3) Render (Auto-deploy from GitHub)"
echo "4) Vercel (Serverless)"
echo "5) Local only (npm start)"
echo ""

read -p "Enter choice [1-5]: " choice

case $choice in
    1)
        deploy_replit
        ;;
    2)
        deploy_railway
        ;;
    3)
        deploy_render
        ;;
    4)
        deploy_vercel
        ;;
    5)
        echo "Starting local server..."
        npm install
        npm start
        ;;
    *)
        echo "Invalid choice. Exiting."
        exit 1
        ;;
esac

echo ""
echo "🎉 Deployment complete!"
echo ""
echo "Share these login credentials:"
echo "Players: Zach, Scott, Eric, Ted"
echo "Game Master: GM"
echo ""
echo "Remember: Each player gets ONE click per song!"