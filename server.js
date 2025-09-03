const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Serve static files
app.use(express.static('public'));

// Valid identities
const VALID_PLAYERS = ['Zach', 'Scott', 'Eric', 'Ted'];
const VALID_IDENTITIES = [...VALID_PLAYERS, 'GM'];

// Game state - single source of truth
const gameState = {
  gems: Array(6).fill(false), // unlock status for each gem
  activeGems: [], // currently glowing gems with expiry times
  puzzleSolved: false,
  
  // Song/echo state
  songState: null, // null when no song active
  /* songState structure when active:
  {
    gemIndex: number,
    pattern: number[], // indices to click
    allowedGems: number[], // which gems can be clicked
    clickedPlayers: Set(), // player names who have clicked
    currentStep: 0,
    startTime: Date.now(),
    songEndTime: Date.now() + duration
  }
  */
  
  // Thunder intensity (controlled by GM)
  thunderIntensity: 0.5,
  
  // Connected clients
  clients: new Map() // socketId -> {name, role}
};

// Helper to broadcast game state to all clients
function broadcastState() {
  io.emit('gameState', {
    gems: gameState.gems,
    activeGems: gameState.activeGems,
    puzzleSolved: gameState.puzzleSolved,
    songState: gameState.songState ? {
      gemIndex: gameState.songState.gemIndex,
      currentStep: gameState.songState.currentStep,
      clickedCount: gameState.songState.clickedPlayers.size,
      clickedPlayers: Array.from(gameState.songState.clickedPlayers), // Send the actual player names
      allowedGems: gameState.songState.allowedGems,
      pattern: gameState.songState.pattern
    } : null,
    thunderIntensity: gameState.thunderIntensity,
    connectedPlayers: Array.from(gameState.clients.values())
  });
}

// Clean up expired active gems
function cleanupActiveGems() {
  const now = Date.now();
  gameState.activeGems = gameState.activeGems.filter(g => g.until > now);
}

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  // Handle login
  socket.on('login', (name, callback) => {
    if (!VALID_IDENTITIES.includes(name)) {
      callback({ success: false, error: 'Invalid identity' });
      return;
    }
    
    // Check if name already taken
    const taken = Array.from(gameState.clients.values()).some(c => c.name === name);
    if (taken) {
      callback({ success: false, error: 'Identity already in use' });
      return;
    }
    
    // Store client info
    const role = name === 'GM' ? 'gm' : 'player';
    gameState.clients.set(socket.id, { name, role });
    
    console.log(`${name} logged in as ${role}`);
    callback({ success: true, role });
    
    // Send initial state
    broadcastState();
  });
  
  // Handle gem click
  socket.on('gemClick', (gemIndex) => {
    const client = gameState.clients.get(socket.id);
    if (!client) return;
    
    // Check if all 5 players are connected
    const connectedNames = Array.from(gameState.clients.values()).map(c => c.name);
    const allConnected = connectedNames.includes('Zach') && 
                        connectedNames.includes('Scott') && 
                        connectedNames.includes('Eric') && 
                        connectedNames.includes('Ted') && 
                        connectedNames.includes('GM');
    
    if (!allConnected) {
      console.log('Not all players connected, ignoring click');
      return;
    }
    
    cleanupActiveGems();
    
    // If there's an active song
    if (gameState.songState) {
      // Check if this player already clicked
      if (gameState.songState.clickedPlayers.has(client.name)) {
        // Player already clicked - this is a failure
        console.log(`${client.name} clicked twice - FAIL`);
        io.emit('thunder', gameState.thunderIntensity);
        gameState.songState = null;
        broadcastState();
        return;
      }
      
      // Check if clicking the listening gem (replay)
      if (gemIndex === gameState.songState.gemIndex) {
        // Only the specific client should replay, not everyone
        socket.emit('replayCall', gemIndex);
        return;
      }
      
      // Check if this gem is allowed
      if (!gameState.songState.allowedGems.includes(gemIndex)) {
        console.log(`${client.name} clicked wrong gem - FAIL`);
        io.emit('thunder', gameState.thunderIntensity);
        gameState.songState = null;
        broadcastState();
        return;
      }
      
      // Check if it's the expected gem in sequence
      const expected = gameState.songState.pattern[gameState.songState.currentStep];
      if (gemIndex !== expected) {
        console.log(`${client.name} clicked out of sequence - FAIL`);
        io.emit('thunder', gameState.thunderIntensity);
        gameState.songState = null;
        broadcastState();
        return;
      }
      
      // Correct click!
      console.log(`${client.name} clicked correctly at step ${gameState.songState.currentStep}`);
      gameState.songState.clickedPlayers.add(client.name);
      gameState.songState.currentStep++;
      console.log('Updated clickedPlayers:', Array.from(gameState.songState.clickedPlayers));
      
      // Check if pattern complete
      if (gameState.songState.currentStep >= gameState.songState.pattern.length) {
        // Success! Unlock the gem
        console.log(`Pattern complete! Unlocking gem ${gameState.songState.gemIndex}`);
        gameState.gems[gameState.songState.gemIndex] = true;
        const unlockedGem = gameState.songState.gemIndex;
        gameState.songState = null;
        broadcastState(); // Clear song state first
        io.emit('gemUnlocked', unlockedGem);
      } else {
        // Pattern not complete yet, broadcast the update THEN play note
        broadcastState();
        io.emit('echoNote', gemIndex);
        console.log(`Song progress: ${gameState.songState.currentStep}/${gameState.songState.pattern.length}`);
      }
      
    } else {
      // No active song
      const gem = gameState.gems[gemIndex];
      
      if (!gem) {
        // Locked gem - start a call
        // Set up song state FIRST
        const pattern = getPattern(gemIndex);
        console.log(`${client.name} starting song for gem ${gemIndex}, pattern:`, pattern.sequence);
        gameState.songState = {
          gemIndex,
          pattern: pattern.sequence,
          allowedGems: pattern.allowedGems,
          clickedPlayers: new Set([client.name]), // Mark initiator as having clicked
          currentStep: 0,
          startTime: Date.now()
        };
        
        // Broadcast state IMMEDIATELY so all clients know a song is active
        broadcastState();
        // THEN emit the call to all clients to play the audio
        io.emit('startCall', gemIndex);
        console.log('Song started and state broadcast to all clients');
        
      } else {
        // Unlocked gem - activate it
        const now = Date.now();
        const activeCount = gameState.activeGems.filter(g => g.until > now).length;
        
        if (activeCount < 3) {
          gameState.activeGems.push({
            index: gemIndex,
            until: now + 3000
          });
          io.emit('activateGem', gemIndex);
          broadcastState();
          
          // Check for solution
          checkSolution();
        } else {
          io.emit('thunder', gameState.thunderIntensity);
        }
      }
    }
  });
  
  // Handle prism click
  socket.on('prismClick', () => {
    io.emit('thunder', 1.0); // Intense thunder
    if (gameState.songState) {
      gameState.songState = null;
      broadcastState();
    }
  });
  
  // GM controls
  socket.on('reset', () => {
    const client = gameState.clients.get(socket.id);
    if (client && client.role === 'gm') {
      gameState.gems = Array(6).fill(false);
      gameState.activeGems = [];
      gameState.puzzleSolved = false;
      gameState.songState = null;
      io.emit('reset');
      broadcastState();
    }
  });
  
  socket.on('setThunderIntensity', (intensity) => {
    const client = gameState.clients.get(socket.id);
    if (client && client.role === 'gm') {
      gameState.thunderIntensity = intensity;
      broadcastState();
    }
  });
  
  socket.on('stopAll', () => {
    gameState.activeGems = [];
    io.emit('stopAll');
    broadcastState();
  });
  
  // Disconnect
  socket.on('disconnect', () => {
    const client = gameState.clients.get(socket.id);
    if (client) {
      console.log(`${client.name} disconnected`);
      gameState.clients.delete(socket.id);
      broadcastState();
    }
  });
});

// Helper to get pattern (simplified version of client patterns)
function getPattern(gemIndex) {
  const patterns = [
    { sequence: [5, 1, 5], allowedGems: [5, 1] }, // O
    { sequence: [0, 0, 2, 2], allowedGems: [0, 2] }, // Y
    { sequence: [1, 3, 1, 3], allowedGems: [1, 3] }, // B
    { sequence: [2, 1, 0, 4], allowedGems: [2, 4, 1, 0] }, // V
    { sequence: [3, 5, 5, 3], allowedGems: [3, 5] }, // G
    { sequence: [4, 0, 4, 0], allowedGems: [4, 0] }  // R
  ];
  return patterns[gemIndex];
}

// Check for puzzle solution
function checkSolution() {
  cleanupActiveGems();
  const now = Date.now();
  const activeIndices = gameState.activeGems
    .filter(g => g.until > now)
    .map(g => g.index);
  
  // RGB = indices 5, 4, 2
  const hasR = activeIndices.includes(5);
  const hasG = activeIndices.includes(4);
  const hasB = activeIndices.includes(2);
  const hasOthers = activeIndices.some(i => i === 0 || i === 1 || i === 3);
  
  if (hasR && hasG && hasB && !hasOthers && !gameState.puzzleSolved) {
    gameState.puzzleSolved = true;
    io.emit('puzzleSolved');
    broadcastState();
  }
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});