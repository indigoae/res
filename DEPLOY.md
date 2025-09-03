# Multiplayer Resonance Puzzle - Deployment Guide

## Quick Deploy to Replit (Recommended)

1. **Create Replit Account**: Go to https://replit.com and sign up (free)

2. **Import Project**:
   - Click "Create Repl"
   - Choose "Import from GitHub" or "Upload files"
   - Upload all files from this directory

3. **Auto-Start**: Replit will automatically:
   - Install dependencies (express, socket.io)
   - Start the server
   - Provide a public URL like: `https://your-project.username.repl.co`

4. **Share URL**: Give the URL to your players

## How to Play

### Players (Zach, Scott, Eric, Ted)
1. Go to the URL
2. Click your name to login
3. You'll see only the gem interface
4. Work together - each player gets ONE click per song!

### Game Master (GM)
1. Go to the URL
2. Click "Game Master" to login
3. You see all controls:
   - Thunder intensity slider
   - Reset button
   - Hitbox toggle (only you see these)
   - Keyboard shortcuts

### Gameplay Rules
- ANY player can start a song by clicking a locked gem
- During echo phase: Each player (including starter) gets ONE click
- Players must coordinate to click the right gems in order
- If anyone clicks twice or wrong = thunder (failure)
- After failure/success, normal play resumes

## Local Testing (Optional)

```bash
npm install
npm start
# Server runs on http://localhost:3000
```

## Synchronization Features
- Server-authoritative state prevents race conditions
- Socket.io ensures reliable message delivery
- Automatic reconnection on network issues
- One-click-per-player enforced server-side
- All visual/audio effects synchronized

## Files Structure
```
/
├── server.js           # WebSocket server (Socket.io)
├── package.json        # Dependencies
├── public/
│   ├── login.html      # Player selection
│   ├── game.html       # Main game
│   ├── app-multiplayer.js  # Game logic
│   ├── settings.js     # Config
│   ├── styles.css      # Styles
│   └── assets/         # Images
└── .replit            # Replit config
```