# Resonance Chamber Puzzle

Canvas + WebAudio single-page app (multi-file project) for the sound-gated color puzzle.

- Locked gems: sound only; click to hear A–B–A neighbor call, then echo to unlock.
- Unlocked gems: glow + beam to prism.
- Only R + G + B simultaneously → white / solved.

All hitboxes are **uniform size** and centered on measured gem centers (see `positions.json`).

## Run
Open `index.html` via a local server:
```bash
cd resonance_puzzle
python -m http.server 5173
# visit http://localhost:5173/
```

Toggle **🟡 Show Hitboxes** to verify alignment.
