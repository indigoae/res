(() => {
  // Check login
  const identity = sessionStorage.getItem('identity');
  const role = sessionStorage.getItem('role');
  if (!identity || !role) {
    window.location.href = '/login.html';
    return;
  }

  // Socket connection with reconnection handling
  const socket = io({
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionAttempts: 10
  });
  
  let loggedIn = false;
  
  // Auto-login when connected
  socket.on('connect', () => {
    console.log('Socket connected, logging in as:', identity);
    socket.emit('login', identity, (response) => {
      if (!response.success) {
        alert(response.error);
        window.location.href = '/login.html';
      } else {
        loggedIn = true;
        console.log('Login successful');
      }
    });
  });
  
  socket.on('disconnect', () => {
    console.log('Socket disconnected');
    loggedIn = false;
  });
  
  socket.on('reconnect', () => {
    console.log('Socket reconnected');
  });
  
  // Load settings
  const SETTINGS = typeof window.SETTINGS !== 'undefined' ? window.SETTINGS : {
    gems: { uniformRadius: 0.059, prismRadius: 0.05 },
    audio: {
      bell: { defaultDuration: 2.5, callDuration: 1.2, echoDuration: 1.0, activatedDuration: 3.0, defaultGain: 0.22, echoGain: 0.26, activatedGain: 0.3 },
      thunder: { defaultIntensity: 0.5, prismIntensity: 1.0, baseDuration: 1.5, durationScale: 1.5 },
      solution: { humFrequency: 60, humGain: 0.15, pulseRate: 0.5 }
    },
    visual: {
      beam: { startWidthMultiplier: 0.5, endWidthMultiplier: 6, fadeWidthMultiplier: 8, baseWidth: 6 },
      flash: { baseDuration: 300, durationScale: 200, maxRadius: 1.5 },
      glow: { unlockedIntensity: 0.35, activeIntensity: 1.0, activeRadiusOuter: 1.4, activeRadiusInner: 0.8 },
      solution: { rayCount: 6, sparkleCount: 8, baseRadius: 0.08 }
    },
    timing: { maxActiveGems: 3, gemActiveTime: 3000, echoActiveTime: 1000, echoTimeout: 8000, echoBetweenTimeout: 3000, songBeatTiming: 0.5 },
    ui: { thunderSlider: { min: 0.1, max: 1.5, step: 0.1, default: 0.5 }, coordsDisplay: { enabled: true, decimals: 3 } }
  };

  const FALLBACK_POS = {"gems": [{"key": "O", "cx": 0.497, "cy": 0.215, "r": 0.09}, {"key": "Y", "cx": 0.755, "cy": 0.356, "r": 0.09}, {"key": "B", "cx": 0.755, "cy": 0.614, "r": 0.09}, {"key": "V", "cx": 0.497, "cy": 0.776, "r": 0.09}, {"key": "G", "cx": 0.245, "cy": 0.614, "r": 0.09}, {"key": "R", "cx": 0.245, "cy": 0.356, "r": 0.09}], "prism": {"cx": 0.5, "cy": 0.495}};
  const UNIFORM_R_NORM = SETTINGS.gems.uniformRadius;

  const COLORS = [
    {key:'O', name:'Orange', hex:'#f28c28', freq:293.66},
    {key:'Y', name:'Yellow', hex:'#ffd34d', freq:349.23},
    {key:'B', name:'Blue',   hex:'#3b7cff', freq:392.00},
    {key:'V', name:'Violet', hex:'#8a4bff', freq:440.00},
    {key:'G', name:'Green',  hex:'#3dc763', freq:329.63},
    {key:'R', name:'Red',    hex:'#e23d3d', freq:261.63},
  ];

  const state = {
    gems: [], prism: {x:0,y:0}, dpr: window.devicePixelRatio||1,
    listeningFor:-1, echo:null, lastCall:-1, muted:false, started:false,
    showHit:false, solvedLatch:false, puzzleSolved:false, solvedTime:0,
    thunderIntensity: SETTINGS.audio.thunder.defaultIntensity, flashEffect: null, solutionHum: null,
    connectedPlayers: [], clickedInSong: false, // Track if this player clicked in current song
    allConnected: false // Track if all 5 players are connected
  };

  // DOM
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const playerInfoEl = document.getElementById('playerInfo');
  const coordsEl = document.createElement('div');
  
  // Role-based UI setup
  if (role === 'gm') {
    // Show all controls for GM
    document.getElementById('hitBtn').style.display = '';
    document.getElementById('muteBtn').style.display = '';
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('keysRow').style.display = '';
    document.getElementById('statusRow').style.display = ''; // GM sees status
    
    // Add coordinates display for GM
    coordsEl.style.cssText = 'position:fixed;top:10px;right:10px;background:rgba(0,0,0,0.8);color:white;padding:8px;font-family:monospace;z-index:1000;';
    document.body.appendChild(coordsEl);
    
    // Add thunder slider for GM
    const controlsRow = document.querySelector('.row');
    const sliderDiv = document.createElement('div');
    sliderDiv.style.cssText = 'display: flex; align-items: center; gap: 10px;';
    sliderDiv.innerHTML = `
      <label for="thunderSlider" style="color: #999;">⚡</label>
      <input type="range" id="thunderSlider" min="0.1" max="1.5" step="0.1" value="0.5" style="width: 100px;">
      <span id="thunderValue" style="color: #999; font-size: 12px;">0.5</span>
    `;
    controlsRow.appendChild(sliderDiv);
    
    const slider = document.getElementById('thunderSlider');
    const valueDisplay = document.getElementById('thunderValue');
    slider.addEventListener('input', (e) => {
      state.thunderIntensity = parseFloat(e.target.value);
      valueDisplay.textContent = e.target.value;
      socket.emit('setThunderIntensity', state.thunderIntensity);
    });
  }

  // Show player info only for GM
  if (role === 'gm') {
    playerInfoEl.textContent = `[${identity}]`;
  } else {
    // Hide all UI for players
    document.getElementById('statusRow').style.display = 'none';
    document.getElementById('keysRow').style.display = 'none';
  }

  // Audio
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audio = new AudioCtx();
  function ensureAudio(){ if(!state.started){ audio.resume(); state.started=true; } }
  
  function bellTone(freq, dur=2.5, gain=0.22, when=0){ 
    if(state.muted) return{stop:()=>{}};
    const t0=audio.currentTime+when;
    
    const harmonics = [
      {mult: 1, gain: gain * 1.0, decay: dur},
      {mult: 2.45, gain: gain * 0.7, decay: dur * 0.9},
      {mult: 3.86, gain: gain * 0.5, decay: dur * 0.8},
      {mult: 5.4, gain: gain * 0.35, decay: dur * 0.7},
      {mult: 6.8, gain: gain * 0.25, decay: dur * 0.6},
      {mult: 8.2, gain: gain * 0.15, decay: dur * 0.5},
      {mult: 0.5, gain: gain * 0.3, decay: dur * 1.2}
    ];
    
    const oscillators = [];
    
    harmonics.forEach((h, idx) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      const f = audio.createBiquadFilter();
      const tremolo = audio.createOscillator();
      const tremoloGain = audio.createGain();
      
      o.type = 'sine';
      o.frequency.value = freq * h.mult;
      o.detune.value = (Math.random() - 0.5) * 10;
      
      tremolo.type = 'sine';
      tremolo.frequency.value = 4 + idx * 0.5;
      tremoloGain.gain.value = 0.05 + idx * 0.01;
      tremolo.connect(tremoloGain);
      tremoloGain.connect(o.frequency);
      
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(h.gain * 1.2, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(h.gain * 0.7, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(h.gain * 0.5, t0 + 0.3);
      g.gain.exponentialRampToValueAtTime(h.gain * 0.3, t0 + h.decay * 0.5);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + h.decay);
      
      f.type = 'lowpass';
      f.frequency.setValueAtTime(freq * 2, t0);
      f.frequency.exponentialRampToValueAtTime(freq * 10, t0 + 0.1);
      f.frequency.exponentialRampToValueAtTime(freq * 4, t0 + h.decay);
      f.Q.value = 1 + idx * 0.2;
      
      o.connect(f);
      f.connect(g);
      g.connect(audio.destination);
      
      const delay = audio.createDelay(1);
      const delayGain = audio.createGain();
      delay.delayTime.value = 0.01 + idx * 0.003;
      delayGain.gain.value = 0.2;
      g.connect(delay);
      delay.connect(delayGain);
      delayGain.connect(audio.destination);
      
      o.start(t0);
      o.stop(t0 + h.decay + 0.5);
      tremolo.start(t0);
      tremolo.stop(t0 + h.decay);
      
      oscillators.push(o);
    });
    
    return{stop:()=>{oscillators.forEach(o => {try{o.stop();}catch(e){}})}}
  }
  
  function thunder(intensity = state.thunderIntensity) {
    if(state.muted) return;
    
    const duration = 1.5 + intensity * 1.5;
    const now = audio.currentTime;
    
    const crackBuffer = audio.createBuffer(1, audio.sampleRate * 0.1, audio.sampleRate);
    const crackData = crackBuffer.getChannelData(0);
    for(let i = 0; i < crackData.length; i++) {
      crackData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i/crackData.length, 0.5);
    }
    const crack = audio.createBufferSource();
    const crackGain = audio.createGain();
    const crackFilter = audio.createBiquadFilter();
    crack.buffer = crackBuffer;
    crackFilter.type = 'highpass';
    crackFilter.frequency.value = 800;
    crackFilter.Q.value = 1;
    crackGain.gain.value = intensity * 0.8;
    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(audio.destination);
    
    const rumbleLayers = [];
    for(let i = 0; i < 3; i++) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const filter = audio.createBiquadFilter();
      
      osc.type = 'sawtooth';
      osc.frequency.value = 20 + Math.random() * 30 + i * 10;
      
      filter.type = 'lowpass';
      filter.frequency.value = 60 + i * 20;
      filter.Q.value = 2;
      
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(intensity * 0.4 * (1 - i * 0.2), now + 0.02);
      gain.gain.setValueAtTime(intensity * 0.3 * (1 - i * 0.2), now + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audio.destination);
      
      osc.start(now);
      osc.stop(now + duration);
      rumbleLayers.push(osc);
    }
    
    const noiseBuffer = audio.createBuffer(1, audio.sampleRate * duration, audio.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for(let i = 0; i < noiseData.length; i++) {
      const envelope = Math.exp(-i / (noiseData.length * 0.3));
      const modulation = 1 + Math.sin(i * 0.001) * 0.5;
      noiseData[i] = (Math.random() * 2 - 1) * envelope * modulation;
    }
    
    const noise = audio.createBufferSource();
    const noiseGain = audio.createGain();
    const noiseLowpass = audio.createBiquadFilter();
    const noiseHighpass = audio.createBiquadFilter();
    
    noise.buffer = noiseBuffer;
    noiseLowpass.type = 'lowpass';
    noiseLowpass.frequency.value = 2000;
    noiseHighpass.type = 'highpass';
    noiseHighpass.frequency.value = 100;
    
    noiseGain.gain.setValueAtTime(intensity * 0.5, now);
    noiseGain.gain.linearRampToValueAtTime(intensity * 0.3, now + 0.1);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    
    noise.connect(noiseLowpass);
    noiseLowpass.connect(noiseHighpass);
    noiseHighpass.connect(noiseGain);
    noiseGain.connect(audio.destination);
    
    const delay1 = audio.createDelay(2);
    const delay2 = audio.createDelay(2);
    const delayGain1 = audio.createGain();
    const delayGain2 = audio.createGain();
    
    delay1.delayTime.value = 0.2;
    delay2.delayTime.value = 0.5;
    delayGain1.gain.value = 0.3 * intensity;
    delayGain2.gain.value = 0.15 * intensity;
    
    noiseGain.connect(delay1);
    delay1.connect(delayGain1);
    delayGain1.connect(audio.destination);
    
    noiseGain.connect(delay2);
    delay2.connect(delayGain2);
    delayGain2.connect(audio.destination);
    
    crack.start(now);
    crack.stop(now + 0.1);
    noise.start(now);
    noise.stop(now + duration);
    
    triggerFlash(intensity);
  }
  
  function startSolutionHum() {
    if(state.muted || state.solutionHum) return;
    
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const lfo = audio.createOscillator();
    const lfoGain = audio.createGain();
    
    osc.type = 'sine';
    osc.frequency.value = SETTINGS.audio.solution.humFrequency;
    
    lfo.type = 'sine';
    lfo.frequency.value = SETTINGS.audio.solution.pulseRate;
    lfoGain.gain.value = SETTINGS.audio.solution.humGain * 0.3;
    
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    
    gain.gain.value = SETTINGS.audio.solution.humGain;
    
    osc.connect(gain);
    gain.connect(audio.destination);
    
    osc.start();
    lfo.start();
    
    state.solutionHum = { osc, lfo, gain };
  }
  
  function stopSolutionHum() {
    if(state.solutionHum) {
      state.solutionHum.osc.stop();
      state.solutionHum.lfo.stop();
      state.solutionHum = null;
    }
  }

  function setStatus(s){ 
    if (role === 'gm') {
      document.getElementById('statusText').innerHTML = s;
    }
  }
  
  function triggerFlash(intensity) {
    state.flashEffect = {
      startTime: performance.now(),
      intensity: intensity,
      duration: 300 + intensity * 200
    };
  }

  // Geometry
  function fitDPI(){ const css=canvas.getBoundingClientRect(); const dpr=state.dpr; canvas.width=Math.floor(css.width*dpr); canvas.height=Math.floor(css.height*dpr); }
  function rebuild(pos){
    const W=canvas.width, H=canvas.height;
    const uniformR = UNIFORM_R_NORM*Math.min(W,H);
    const preservedUnlocks = state.gems ? state.gems.map(g => g.unlocked) : COLORS.map(() => false);
    const preservedActive = state.gems ? state.gems.map(g => g.activeUntil) : COLORS.map(() => 0);
    state.gems = COLORS.map((c,i)=>({...c, unlocked:preservedUnlocks[i], activeUntil:preservedActive[i], x: pos.gems[i].cx*W, y:pos.gems[i].cy*H, r:uniformR}));
    state.prism = { x: pos.prism.cx*W, y: pos.prism.cy*H };
  }

  // Neighbors
  const left = i => (i-1+state.gems.length)%state.gems.length;
  const right= i => (i+1)%state.gems.length;

  // Song patterns
  function getSongPattern(gemIndex) {
    const gem = state.gems[gemIndex];
    const L = left(gemIndex);
    const R = right(gemIndex);
    const LL = left(L);
    const RR = right(R);
    const timing = SETTINGS.timing.songBeatTiming;
    
    switch(gem.key) {
      case 'O':
        return {
          sequence: [L, R, L],
          allowedGems: [L, R],
          timing: timing,
          description: "echo its neighbors (L-R-L)"
        };
      case 'Y':
        return {
          sequence: [L, L, R, R],
          allowedGems: [L, R],
          timing: timing,
          description: "echo the golden pairs (L-L-R-R)"
        };
      case 'B':
        return {
          sequence: [L, R, L, R],
          allowedGems: [L, R],
          timing: timing,
          description: "echo the tidal flow (L-R-L-R)"
        };
      case 'V':
        return {
          sequence: [L, LL, RR, R],
          allowedGems: [L, R, LL, RR],
          timing: timing,
          description: "echo the mystic cascade (Near-Far)"
        };
      case 'G':
        return {
          sequence: [L, R, R, L],
          allowedGems: [L, R],
          timing: timing,
          description: "echo nature's balance (L-R-R-L)"
        };
      case 'R':
        return {
          sequence: [R, L, R, L],
          allowedGems: [L, R],
          timing: timing,
          description: "echo the heartbeat (R-L-R-L)"
        };
      default:
        return {
          sequence: [L, R, L],
          allowedGems: [L, R],
          timing: timing,
          description: "echo its neighbors (L-R-L)"
        };
    }
  }
  
  // Calls
  function playCall(i){
    ensureAudio();
    const pattern = getSongPattern(i);
    
    pattern.sequence.forEach((idx, k) => {
      bellTone(state.gems[idx].freq, 1.2, .22, k * pattern.timing + .05);
    });
    
    const songDuration = (pattern.sequence.length - 1) * pattern.timing + 1.2;
    const songEndTime = performance.now() + (songDuration * 1000);
    
    // Don't set echo state locally - server will broadcast it
    // Just track that we're waiting for the song to finish
    state.listeningFor = i;
    state.lastCall = i;
    
    // Mark when song audio finishes playing
    setTimeout(() => {
      if(state.echo) {
        state.echo.songPlaying = false;
        state.echo.started = performance.now();
        state.echo.last = performance.now();
      }
    }, songDuration * 1000);
    
    const patternLength = pattern.sequence.length;
    setStatus(`<b>${state.gems[i].name}</b> listens: ${pattern.description} <span style="opacity:0.6">[${patternLength} notes]</span>`);
  }
  
  function replayCall(){ if(state.lastCall>=0) playCall(state.lastCall); }
  
  function stopListen(){
    state.listeningFor=-1; 
    state.echo=null;
    state.clickedInSong = false; // Reset click tracking
    setStatus('Click a gem to hear its call. Echo neighbors (A–B–A) to unlock. Then strike <b>R + G + B</b> only to make white.');
  }
  
  function stopAll(){ const t=performance.now(); state.gems.forEach(g=> g.activeUntil=t-1); }

  // Input handlers
  if (role === 'gm') {
    canvas.addEventListener('pointermove', (e)=>{
      const W = canvas.width, H = canvas.height;
      const x = e.offsetX*state.dpr, y=e.offsetY*state.dpr;
      const normX = (x/W).toFixed(3);
      const normY = (y/H).toFixed(3);
      coordsEl.textContent = `X: ${normX} | Y: ${normY}`;
    });
  }

  canvas.addEventListener('pointerdown', (e)=>{
    // Block clicks until all players connected and we're logged in
    if (!state.allConnected || !loggedIn) {
      console.log('Click blocked:', {allConnected: state.allConnected, loggedIn});
      return;
    }
    
    ensureAudio();
    const x = e.offsetX*state.dpr, y=e.offsetY*state.dpr;
    
    // Check prism
    const prismDx = x - state.prism.x;
    const prismDy = y - state.prism.y;
    const prismR = Math.min(canvas.width, canvas.height) * SETTINGS.gems.prismRadius;
    if(prismDx*prismDx + prismDy*prismDy <= prismR*prismR) {
      socket.emit('prismClick');
      return;
    }
    
    // Check gems
    let hit=-1;
    for(let i=0;i<state.gems.length;i++){ 
      const g=state.gems[i]; 
      const dx=x-g.x, dy=y-g.y; 
      if(dx*dx+dy*dy<=g.r*g.r){ 
        hit=i; 
        break; 
      } 
    }
    
    if(hit>=0) {
      // During song, check if already clicked
      if(state.echo && state.clickedInSong && hit !== state.listeningFor) {
        console.log('Already clicked in this song');
        return;
      }
      console.log('Sending gem click:', hit, 'Echo state:', state.echo, 'Clicked:', state.clickedInSong);
      socket.emit('gemClick', hit);
    }
  });

  window.addEventListener('keydown',(e)=>{
    // Players don't get keyboard controls
    if(role !== 'gm') return;
    
    if(e.repeat) return;
    const k=e.key.toLowerCase();
    const map={'1':0,'2':1,'3':2,'4':3,'5':4,'6':5};
    
    if (!state.allConnected && k !== 'r') return; // Only allow reset before all connected
    
    if(k in map) {
      // During song, check if already clicked
      if(state.echo && state.clickedInSong) {
        // Already clicked - ignore
        return;
      }
      socket.emit('gemClick', map[k]);
    }
    else if(k===' ') socket.emit('stopAll');
    else if(k==='h' && state.lastCall>=0) socket.emit('gemClick', state.lastCall); // Replay
    else if(k==='m') toggleMute();
    else if(k==='r' && role === 'gm') socket.emit('reset');
  });

  // UI buttons
  function toggleMute(){ 
    state.muted=!state.muted; 
    if(document.getElementById('muteBtn')) {
      document.getElementById('muteBtn').textContent = state.muted?'🔇 Unmute':'🔊 Mute';
    }
  }
  
  if(role === 'gm') {
    document.getElementById('muteBtn').addEventListener('click', toggleMute);
    document.getElementById('resetBtn').addEventListener('click', () => socket.emit('reset'));
    document.getElementById('hitBtn').addEventListener('click', ()=>{ 
      state.showHit=!state.showHit; 
      document.getElementById('hitBtn').textContent = state.showHit ? '⚪ Hide Hitboxes' : '🟡 Show Hitboxes'; 
    });
  }

  // Socket event handlers
  socket.on('gameState', (gameState) => {
    console.log('Received game state:', gameState);
    
    // Update gem unlock status
    gameState.gems.forEach((unlocked, i) => {
      if(state.gems[i]) state.gems[i].unlocked = unlocked;
    });
    
    // Update active gems
    const now = performance.now();
    state.gems.forEach(g => g.activeUntil = 0);
    gameState.activeGems.forEach(ag => {
      if(state.gems[ag.index]) {
        state.gems[ag.index].activeUntil = ag.until;
      }
    });
    
    // Update puzzle state
    if(gameState.puzzleSolved && !state.puzzleSolved) {
      state.puzzleSolved = true;
      state.solvedTime = Date.now();
      startSolutionHum();
      setStatus('✨ PUZZLE SOLVED! The prism channels pure white light. Press R to reset.');
    }
    
    // Update song state - ALWAYS sync with server state
    if(gameState.songState) {
      // Always update to match server state
      state.listeningFor = gameState.songState.gemIndex;
      state.lastCall = gameState.songState.gemIndex;
      
      const pattern = getSongPattern(gameState.songState.gemIndex);
      if(!state.echo || state.echo.step !== gameState.songState.currentStep) {
        state.echo = {
          pattern: pattern,
          expected: pattern.sequence,
          allowedGems: pattern.allowedGems,
          step: gameState.songState.currentStep,
          started: performance.now(),
          last: performance.now(),
          songPlaying: false
        };
        console.log('Echo state updated:', state.echo);
      }
      
      // Check if we're in the clicked players list from server
      if (gameState.songState.clickedPlayers && gameState.songState.clickedPlayers.includes(identity)) {
        state.clickedInSong = true;
      } else {
        state.clickedInSong = false;
      }
      
      // Update status for GM
      if(role === 'gm') {
        const remaining = pattern.sequence.length - gameState.songState.currentStep;
        setStatus(`Song active: ${state.gems[gameState.songState.gemIndex].name} - ${remaining} notes remaining`);
      }
    } else {
      // No song state from server
      if(state.echo) {
        console.log('Song ended, clearing echo state');
        stopListen();
      }
    }
    
    // Update connected players display
    state.connectedPlayers = gameState.connectedPlayers;
    
    // Check if all 5 are connected (4 players + 1 GM)
    const allPlayersConnected = state.connectedPlayers.length === 5 && 
      state.connectedPlayers.some(p => p.name === 'Zach') &&
      state.connectedPlayers.some(p => p.name === 'Scott') &&
      state.connectedPlayers.some(p => p.name === 'Eric') &&
      state.connectedPlayers.some(p => p.name === 'Ted') &&
      state.connectedPlayers.some(p => p.name === 'GM');
    
    if (allPlayersConnected && !state.allConnected) {
      state.allConnected = true;
      document.getElementById('waitingOverlay').style.display = 'none';
      if (role === 'gm') {
        setStatus('All players connected! Click a gem to begin.');
      }
    } else if (!allPlayersConnected) {
      // Update waiting overlay
      const waitingList = document.getElementById('connectedList');
      if (waitingList) {
        const needed = ['Zach', 'Scott', 'Eric', 'Ted', 'GM'];
        const connected = state.connectedPlayers.map(p => p.name);
        const waiting = needed.filter(n => !connected.includes(n));
        
        waitingList.innerHTML = `
          <div style="color:#3dc763;">Connected: ${connected.length > 0 ? connected.join(', ') : 'None'}</div>
          <div style="color:#ff6b6b; margin-top:10px;">Waiting for: ${waiting.join(', ')}</div>
        `;
      }
    }
    
    if(role === 'gm') {
      const playerList = state.connectedPlayers.map(p => p.name).join(', ');
      const connectedEl = document.getElementById('connectedPlayers');
      if(!connectedEl) {
        const el = document.createElement('div');
        el.id = 'connectedPlayers';
        el.style.cssText = 'position:fixed;top:10px;left:10px;background:rgba(0,0,0,0.8);color:#4db8ff;padding:8px;font-family:monospace;z-index:1000;';
        document.body.appendChild(el);
      }
      document.getElementById('connectedPlayers').textContent = `Connected: ${playerList} (${state.connectedPlayers.length}/5)`;
    }
  });

  socket.on('startCall', (gemIndex) => {
    console.log('Starting call for gem:', gemIndex);
    // Everyone hears the initial song
    playCall(gemIndex);
    state.clickedInSong = false; // Reset for new song
    // The gameState update will set the echo state
  });

  socket.on('replayCall', (gemIndex) => {
    console.log('Replaying call for gem:', gemIndex);
    replayCall();
  });

  socket.on('echoNote', (gemIndex) => {
    console.log('Echo note received for gem:', gemIndex);
    if (state.gems[gemIndex]) {
      bellTone(state.gems[gemIndex].freq, 1.0, .26);
      state.gems[gemIndex].activeUntil = performance.now() + 1000;
    }
  });

  socket.on('activateGem', (gemIndex) => {
    bellTone(state.gems[gemIndex].freq, 3.0, .3);
    state.gems[gemIndex].activeUntil = performance.now() + 3000;
  });

  socket.on('gemUnlocked', (gemIndex) => {
    state.gems[gemIndex].unlocked = true;
    setStatus(state.gems[gemIndex].name + " awakens and now shines when struck.");
    stopListen();
  });

  socket.on('thunder', (intensity) => {
    console.log('Thunder! Intensity:', intensity);
    thunder(intensity);
    stopListen();
  });

  socket.on('stopAll', () => {
    stopAll();
  });

  socket.on('reset', () => {
    state.gems.forEach(g=>{ g.unlocked=false; g.activeUntil=0; }); 
    stopListen(); 
    state.solvedLatch=false; 
    state.puzzleSolved=false; 
    state.solvedTime=0;
    stopSolutionHum();
    setStatus('Click a gem to hear its call. Echo neighbors (A–B–A) to unlock. Then strike <b>R + G + B</b> only to make white.');
  });

  socket.on('puzzleSolved', () => {
    if(!state.puzzleSolved) {
      state.puzzleSolved = true;
      state.solvedTime = Date.now();
      startSolutionHum();
      state.gems.forEach(g => {
        if(g.key === 'R' || g.key === 'G' || g.key === 'B') {
          g.activeUntil = Number.MAX_SAFE_INTEGER;
        }
      });
      setStatus('✨ PUZZLE SOLVED! The prism channels pure white light. Press R to reset.');
    }
  });

  // Draw helpers
  const rgba = (hex,a)=> { const r=parseInt(hex.slice(1,3),16), g=parseInt(hex.slice(3,5),16), b=parseInt(hex.slice(5,7),16); return `rgba(${r},${g},${b},${a})`; }
  function glow(x,y,r,hex,inten){ const grd=ctx.createRadialGradient(x,y,r*0.2,x,y,r); grd.addColorStop(0, rgba(hex,.9*inten)); grd.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=grd; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); }
  function ring(x,y,r,color,alpha=0.8,w=5){ ctx.strokeStyle=rgba(color,alpha); ctx.lineWidth=w; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.stroke(); }
  function beam(x1,y1,x2,y2,hex,w){ 
    const dx = x2 - x1, dy = y2 - y1;
    const angle = Math.atan2(dy, dx);
    const dist = Math.sqrt(dx*dx + dy*dy);
    const startWidth = w * 0.5;
    const endWidth = w * 6;
    const fadeWidth = w * 8;
    
    ctx.save();
    const fadeGrd = ctx.createRadialGradient(x2, y2, endWidth, x2, y2, fadeWidth);
    fadeGrd.addColorStop(0, rgba(hex, 0.15));
    fadeGrd.addColorStop(1, rgba(hex, 0));
    ctx.fillStyle = fadeGrd;
    ctx.beginPath();
    ctx.moveTo(x1 - Math.sin(angle) * startWidth, y1 + Math.cos(angle) * startWidth);
    ctx.lineTo(x2 - Math.sin(angle) * fadeWidth, y2 + Math.cos(angle) * fadeWidth);
    ctx.lineTo(x2 + Math.sin(angle) * fadeWidth, y2 - Math.cos(angle) * fadeWidth);
    ctx.lineTo(x1 + Math.sin(angle) * startWidth, y1 - Math.cos(angle) * startWidth);
    ctx.closePath();
    ctx.fill();
    
    const grd = ctx.createLinearGradient(x1, y1, x2, y2);
    grd.addColorStop(0, rgba(hex, 0.8));
    grd.addColorStop(0.3, rgba(hex, 0.6));
    grd.addColorStop(0.7, rgba(hex, 0.4));
    grd.addColorStop(0.9, rgba(hex, 0.2));
    grd.addColorStop(1, rgba(hex, 0.05));
    ctx.fillStyle = grd;
    
    ctx.beginPath();
    ctx.moveTo(x1 - Math.sin(angle) * startWidth, y1 + Math.cos(angle) * startWidth);
    ctx.lineTo(x2 - Math.sin(angle) * endWidth, y2 + Math.cos(angle) * endWidth);
    ctx.lineTo(x2 + Math.sin(angle) * endWidth, y2 - Math.cos(angle) * endWidth);
    ctx.lineTo(x1 + Math.sin(angle) * startWidth, y1 - Math.cos(angle) * startWidth);
    ctx.closePath();
    ctx.fill();
    
    const coreGrd = ctx.createLinearGradient(x1, y1, x2, y2);
    coreGrd.addColorStop(0, rgba(hex, 1.0));
    coreGrd.addColorStop(0.5, rgba(hex, 0.9));
    coreGrd.addColorStop(1, 'rgba(255,255,255,1.0)');
    ctx.strokeStyle = coreGrd;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    
    const shimmer = (Math.sin(Date.now() / 200 + x1 + y1) + 1) / 2;
    ctx.strokeStyle = rgba(hex, 0.3 + shimmer * 0.4);
    ctx.lineWidth = w * 1.5;
    ctx.stroke();
    
    glow(x2, y2, endWidth * 1.2, hex, 0.6);
    
    ctx.restore();
  }

  // Background
  const bg = new Image(); bg.src = 'assets/resonance.png';

  function render(){
    requestAnimationFrame(render);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if(bg.complete) ctx.drawImage(bg,0,0,canvas.width,canvas.height);
    
    if(state.flashEffect) {
      const elapsed = performance.now() - state.flashEffect.startTime;
      const progress = elapsed / state.flashEffect.duration;
      
      if(progress < 1) {
        const intensity = state.flashEffect.intensity;
        const maxRadius = Math.max(canvas.width, canvas.height);
        const flashRadius = maxRadius * progress * 1.5;
        const flashAlpha = (1 - progress) * intensity;
        
        const flashGrd = ctx.createRadialGradient(
          state.prism.x, state.prism.y, 0,
          state.prism.x, state.prism.y, flashRadius
        );
        flashGrd.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha * 0.9})`);
        flashGrd.addColorStop(0.3, `rgba(200, 200, 255, ${flashAlpha * 0.6})`);
        flashGrd.addColorStop(0.7, `rgba(150, 150, 200, ${flashAlpha * 0.3})`);
        flashGrd.addColorStop(1, `rgba(100, 100, 150, 0)`);
        
        ctx.fillStyle = flashGrd;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        state.flashEffect = null;
      }
    }
    
    const now=performance.now();
    const active=new Set();
    state.gems.forEach(g=>{
      if(g.unlocked) glow(g.x,g.y,g.r*0.8,g.hex,0.35);
      if(now < g.activeUntil && g.unlocked){ 
        glow(g.x,g.y,g.r*1.4,g.hex,1.0); 
        glow(g.x,g.y,g.r*0.8,g.hex,1.0); 
        beam(g.x,g.y,state.prism.x,state.prism.y,g.hex, Math.max(6,g.r*0.25)); 
        active.add(g.key); 
      }
      if(state.showHit && role === 'gm') ring(g.x,g.y,g.r,'#ffffff',0.25,2);
    });
    
    if(state.listeningFor>=0 && state.echo && role === 'gm'){
      state.echo.allowedGems.forEach(idx => {
        ring(state.gems[idx].x, state.gems[idx].y, state.gems[idx].r*1.05, '#8bd3ff', 0.35, 4);
      });
      const nextIdx = state.echo.expected[state.echo.step];
      if(nextIdx !== undefined) {
        ring(state.gems[nextIdx].x, state.gems[nextIdx].y, state.gems[nextIdx].r*1.1, '#b4f0ff', 0.9, 6);
      }
    }
    
    if(state.puzzleSolved){
      const elapsed = Date.now() - state.solvedTime;
      const pulse = (Math.sin(elapsed/200)+1)/2;
      const rotate = elapsed/50;
      const baseR = Math.min(canvas.width,canvas.height)*0.08;
      
      ctx.save();
      ctx.translate(state.prism.x, state.prism.y);
      
      for(let i = 0; i < 6; i++){
        ctx.save();
        ctx.rotate(rotate * Math.PI/180 + i * Math.PI/3);
        const rayGrd = ctx.createLinearGradient(0, 0, baseR*4, 0);
        rayGrd.addColorStop(0, 'rgba(255,255,255,0.6)');
        rayGrd.addColorStop(0.5, 'rgba(255,255,255,0.2)');
        rayGrd.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rayGrd;
        ctx.fillRect(0, -baseR*0.3, baseR*4, baseR*0.6);
        ctx.restore();
      }
      
      glow(0, 0, baseR*(2.5+pulse), '#ffffff', 0.4+pulse*0.3);
      glow(0, 0, baseR*(1.5+pulse*0.5), '#ffffff', 0.8);
      glow(0, 0, baseR, '#ffffff', 1.0);
      
      for(let i = 0; i < 8; i++){
        const sparklePhase = (elapsed/300 + i*0.7) % 1;
        const sparkleR = baseR * (0.5 + sparklePhase * 3);
        const sparkleAngle = i * Math.PI/4 + elapsed/200;
        const sparkleX = Math.cos(sparkleAngle) * sparkleR;
        const sparkleY = Math.sin(sparkleAngle) * sparkleR;
        const sparkleAlpha = 1 - sparklePhase;
        glow(sparkleX, sparkleY, baseR*0.2, '#ffffff', sparkleAlpha*0.8);
      }
      
      ctx.restore();
    }
  }

  async function boot(){
    fitDPI();
    let pos = FALLBACK_POS;
    rebuild(pos);
    render();
  }

  window.addEventListener('resize', ()=>{ fitDPI(); rebuild(FALLBACK_POS); });

  boot();
})();