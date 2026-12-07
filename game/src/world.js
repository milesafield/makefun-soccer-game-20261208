// Street Kickoff — the match state and how it is set up.
// One job: build a fresh match (teams, players, ball, crowd, clock) and
// reset it for kickoff, a goal, or a whole new game.

import { PITCH, MATCH, TEAMS, FORMATION, PLAYER } from './config.js';
import { clamp, makeRng, range } from './random.js';

export const PHASE = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  PLAY: 'play',
  GOAL: 'goal',
  FULL_TIME: 'full-time',
  PAUSED: 'paused',
};

/** Where a role stands at kickoff, in pitch coordinates. */
function anchorFor(team, formationIndex) {
  const spot = FORMATION[formationIndex];
  const x = team.attacksRight ? spot.x : 1 - spot.x;
  return {
    x: PITCH.left + x * (PITCH.right - PITCH.left),
    y: PITCH.top + spot.y * (PITCH.bottom - PITCH.top),
  };
}

function makePlayer(team, formationIndex, number) {
  const anchor = anchorFor(team, formationIndex);
  return {
    team: team.id,
    role: FORMATION[formationIndex].role,
    number,
    x: anchor.x,
    y: anchor.y,
    homeX: anchor.x,
    homeY: anchor.y,
    vx: 0,
    vy: 0,
    facingX: team.attacksRight ? 1 : -1,
    facingY: 0,
    stamina: PLAYER.staminaMax,
    tackleCooldown: 0,
    thinkIn: 0,
    targetX: anchor.x,
    targetY: anchor.y,
    hasBall: false,
  };
}

function makeCrowd(rng) {
  // Dots in the stands ringing the pitch. Each remembers its seat and a
  // phase, so the crowd can bounce in waves when the excitement rises.
  const dots = [];
  const gap = 26;
  const jitter = 9;
  for (let x = 30; x <= 1250; x += gap) {
    dots.push({ x: x + range(rng, -jitter, jitter), y: 34 + range(rng, -6, 6), phase: rng() * Math.PI * 2, hue: rng() });
    dots.push({ x: x + range(rng, -jitter, jitter), y: 700 + range(rng, -6, 6), phase: rng() * Math.PI * 2, hue: rng() });
  }
  for (let y = 130; y <= 640; y += gap) {
    dots.push({ x: 34 + range(rng, -6, 6), y: y + range(rng, -jitter, jitter), phase: rng() * Math.PI * 2, hue: rng() });
    dots.push({ x: 1246 + range(rng, -6, 6), y: y + range(rng, -jitter, jitter), phase: rng() * Math.PI * 2, hue: rng() });
  }
  return dots;
}

export function createMatch(seed) {
  const rng = makeRng(seed);
  const home = [];
  const away = [];
  for (let i = 0; i < 5; i++) {
    home.push(makePlayer(TEAMS.home, i, i + 1));
    away.push(makePlayer(TEAMS.away, i, i + 1));
  }
  const match = {
    rng,
    seed,
    phase: PHASE.TITLE,
    phaseBeforePause: PHASE.TITLE,
    // Who the human controls: the home forward at kickoff.
    controlled: home[4],
    home,
    away,
    ball: {
      x: (PITCH.left + PITCH.right) / 2,
      y: (PITCH.top + PITCH.bottom) / 2,
      z: 0,
      vz: 0,
      vx: 0,
      vy: 0,
      owner: null,
      trail: [],
      lastTouch: null,
    },
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH.lengthSeconds,
    countdown: MATCH.countdownSeconds,
    goalTimer: 0,
    lastScorer: null,
    excitement: 0.25,
    confetti: [],
    time: 0,
    message: '',
    messageTimer: 0,
    paused: false,
  };
  match.crowd = makeCrowd(rng);
  return match;
}

/** Put everyone back on their kickoff spots, ball at the centre spot. */
export function resetPositions(match, kickoffTeamId) {
  const all = [...match.home, ...match.away];
  for (const player of all) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.facingX = player.team === 'home' ? 1 : -1;
    player.facingY = 0;
    player.thinkIn = range(match.rng, 0, 0.14);
    player.hasBall = false;
  }
  const ball = match.ball;
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = (PITCH.top + PITCH.bottom) / 2;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.trail = [];
  ball.owner = null;
  // The team that conceded kicks off: their forward takes the ball.
  const kickoffTeam = kickoffTeamId === 'away' ? match.away : match.home;
  const forward = kickoffTeam[4];
  ball.owner = forward;
  forward.hasBall = true;
  match.controlled = match.home[4];
  ball.lastTouch = forward;
}

/** Start a fresh match from the title screen. */
export function startMatch(match) {
  match.scoreHome = 0;
  match.scoreAway = 0;
  match.clock = MATCH.lengthSeconds;
  match.excitement = 0.25;
  match.confetti = [];
  match.lastScorer = null;
  resetPositions(match, 'home');
  match.phase = PHASE.COUNTDOWN;
  match.countdown = MATCH.countdownSeconds;
  match.message = '';
}

/** After a goal, celebrate, then kick off again toward the conceding side. */
export function afterGoal(match, scoringTeamId) {
  match.phase = PHASE.GOAL;
  match.goalTimer = MATCH.goalCelebrationSeconds;
  match.lastScorer = scoringTeamId;
  match.excitement = 1;
  spawnConfetti(match, scoringTeamId);
}

function spawnConfetti(match, scoringTeamId) {
  const goalX = scoringTeamId === 'home' ? PITCH.right : PITCH.left;
  const color = scoringTeamId === 'home' ? TEAMS.home.trim : TEAMS.away.trim;
  for (let i = 0; i < 130; i++) {
    match.confetti.push({
      x: goalX + range(match.rng, -40, 40),
      y: (PITCH.top + PITCH.bottom) / 2 + range(match.rng, -90, 90),
      vx: range(match.rng, -160, 160),
      vy: range(match.rng, -260, -40),
      size: range(match.rng, 3, 7),
      color: match.rng() < 0.6 ? color : '#ffffff',
      life: range(match.rng, 0.9, 1.6),
      spin: range(match.rng, -6, 6),
      angle: range(match.rng, 0, Math.PI * 2),
    });
  }
}

/** The human's controlled player: nearest home outfield player to the ball. */
export function chooseControlled(match) {
  const ball = match.ball;
  let best = null;
  let bestDistance = Infinity;
  for (const player of match.home) {
    if (player.role === 'GK') continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  if (best) match.controlled = best;
}

/** Which side a point's x belongs to, for goal checks. */
export function goalSide(x) {
  if (x <= PITCH.left) return 'away';
  if (x >= PITCH.right) return 'home';
  return null;
}

/** Clamp a point inside the pitch rectangle. */
export function clampToPitch(x, y, margin = 0) {
  return {
    x: clamp(x, PITCH.left + margin, PITCH.right - margin),
    y: clamp(y, PITCH.top + margin, PITCH.bottom - margin),
  };
}
