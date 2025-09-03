# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a D&D resonance puzzle web application - a single-page interactive puzzle that uses WebAudio and Canvas for a sound-based color gem unlocking mechanic. Players must unlock gems by echoing their neighbor patterns (A-B-A), then activate only the RGB gems simultaneously to solve the puzzle.

## Running the Application

```bash
# Serve the application locally (required due to CORS restrictions)
python -m http.server 5173
# Then visit http://localhost:5173/
```

## Architecture

### Core Components

- **app.js**: Main application logic in an IIFE. Contains:
  - Game state management (gem states, audio context, puzzle status)
  - WebAudio synthesis for gem tones and feedback sounds
  - Canvas rendering with dynamic glow/beam effects
  - Input handling (pointer/keyboard)
  - Neighbor-based unlocking mechanic (A-B-A echo pattern)

- **positions.json**: Gem positions and prism location (normalized 0-1 coordinates). Note: Currently embedded as FALLBACK_POS constant in app.js to avoid file:// CORS issues.

- **assets/resonance.png**: Background image for the canvas

### Key Mechanics

1. **Gem Unlocking**: Click a locked gem to hear its "call" (neighbors play A-B-A pattern). Player must echo this exact pattern to unlock.

2. **Solution**: Once unlocked, gems glow when activated. Only R+G+B gems activated together (without O/Y/V) creates white light at the prism.

3. **Uniform Hitboxes**: All gems use the same radius (UNIFORM_R_NORM = 0.103500) regardless of visual size for consistent gameplay.

### Controls
- Click gems or keys 1-6 (O,Y,B,V,G,R clockwise from top)
- Space: Stop all sounds
- H: Replay last call
- M: Mute toggle
- R: Reset puzzle