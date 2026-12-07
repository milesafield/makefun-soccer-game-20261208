// Street Kickoff — shared tuning numbers.
// One job: every magic number the rest of the game reads lives here, so a
// balance tweak never means hunting through the physics or the renderer.

export const VIEW = {
  width: 1280,
  height: 720,
};

export const PITCH = {
  // The green rectangle the match is played on. The crowd ring sits outside it.
  left: 80,
  top: 88,
  right: 1200,
  bottom: 664,
  goalHalfHeight: 82,
  goalDepth: 30,
  crossbarZ: 30,
};

export const MATCH = {
  // A match lasts two minutes of playing time. First to the whistle wins;
  // there is no extra time, a draw stays a draw.
  lengthSeconds: 120,
  goalCelebrationSeconds: 2.4,
  countdownSeconds: 3,
};

export const TEAMS = {
  home: {
    id: 'home',
    name: 'EMBER',
    short: 'EMB',
    // Warm red kits, the team the human plays.
    kit: '#e5484d',
    kitDark: '#a92c31',
    trim: '#ffd166',
    attacksRight: true,
  },
  away: {
    id: 'away',
    name: 'AZURE',
    short: 'AZU',
    // Cool blue kits, the AI side.
    kit: '#3a86ff',
    kitDark: '#2456b8',
    trim: '#eaf6ff',
    attacksRight: false,
  },
};

// Formation anchors, as fractions of the pitch (x along the attack, y across).
// Each side fields five: one keeper and four outfield players.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.26 },
  { role: 'DF', x: 0.24, y: 0.74 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.66, y: 0.5 },
];

export const PLAYER = {
  radius: 15,
  // Base run speed; sprint multiplies it while stamina lasts.
  speed: 235,
  sprintMultiplier: 1.42,
  dribbleMultiplier: 0.92,
  acceleration: 2600,
  friction: 5.2,
  staminaMax: 100,
  sprintDrainPerSecond: 26,
  staminaRegenPerSecond: 16,
  // Below this the legs are gone: no sprint and a small speed penalty.
  exhaustedBelow: 15,
  exhaustedMultiplier: 0.88,
  controlRadius: 30,
  tackleRadius: 26,
  tackleCooldownSeconds: 0.9,
};

export const BALL = {
  radius: 9,
  friction: 0.55,
  // A loose ball slower than this can be trapped on contact.
  trapSpeed: 300,
  passSpeed: 580,
  shotSpeed: 780,
  // Loft: a shot leaves the ground and falls back under gravity.
  shotLift: 150,
  gravity: 520,
  maxSpeed: 1100,
  wallBounce: 0.62,
};

export const AI = {
  // How often each player re-thinks (seconds); staggered so they never all
  // decide on the same tick.
  thinkInterval: 0.14,
  shootRange: 300,
  // A pass is "good" when the lane is clear and the receiver has room.
  passWhenPressedRadius: 95,
  supportSpread: 0.16,
  keeperAdvance: 0.12,
  keeperDiveSpeed: 430,
};
