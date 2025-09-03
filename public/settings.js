// Settings configuration for the resonance puzzle
const SETTINGS = {
  // Gem positions and sizes
  gems: {
    uniformRadius: 0.059,  // Normalized radius for all gem hitboxes
    prismRadius: 0.05,     // Normalized radius for prism hitbox
  },
  
  // Audio settings
  audio: {
    bell: {
      defaultDuration: 2.5,
      callDuration: 1.2,
      echoDuration: 1.0,
      activatedDuration: 3.0,
      defaultGain: 0.22,
      echoGain: 0.26,
      activatedGain: 0.3,
    },
    thunder: {
      defaultIntensity: 0.5,
      prismIntensity: 1.0,
      baseDuration: 1.5,
      durationScale: 1.5,  // Added to base based on intensity
    },
    solution: {
      humFrequency: 60,    // Low hum frequency for solved state
      humGain: 0.15,
      pulseRate: 0.5,      // Hz for pulsing
    }
  },
  
  // Visual effects
  visual: {
    beam: {
      startWidthMultiplier: 0.5,
      endWidthMultiplier: 6,
      fadeWidthMultiplier: 8,
      baseWidth: 6,
    },
    flash: {
      baseDuration: 300,
      durationScale: 200,  // Added based on intensity
      maxRadius: 1.5,      // Multiplier of canvas size
    },
    glow: {
      unlockedIntensity: 0.35,
      activeIntensity: 1.0,
      activeRadiusOuter: 1.4,
      activeRadiusInner: 0.8,
    },
    solution: {
      rayCount: 6,
      sparkleCount: 8,
      baseRadius: 0.08,    // Fraction of canvas min dimension
    }
  },
  
  // Gameplay timings
  timing: {
    maxActiveGems: 3,
    gemActiveTime: 3000,      // ms - how long gem stays lit when activated
    echoActiveTime: 1000,     // ms - how long gem glows during echo
    echoTimeout: 8000,        // ms - total time to complete echo
    echoBetweenTimeout: 3000, // ms - max time between echo clicks
    songBeatTiming: 0.5,      // seconds between notes in call pattern
  },
  
  // UI
  ui: {
    thunderSlider: {
      min: 0.1,
      max: 1.5,
      step: 0.1,
      default: 0.5,
    },
    coordsDisplay: {
      enabled: true,
      decimals: 3,
    }
  }
};

// Export for use in app.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SETTINGS;
}