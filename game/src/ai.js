// Street Kickoff — the brains of every player the human is not driving.
// One job: decide where each AI player runs and when the AI with the ball
// passes, dribbles or shoots. Keepers, pressers and runners each get a say.

import { PITCH, AI } from './config.js';
import { clamp, distance, normalize } from './random.js';
import { passBall, shootBall } from './physics.js';

const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

function ownGoalX(teamId) {
  return teamId === 'home' ? PITCH.left : PITCH.right;
}

function attackGoalX(teamId) {
  return teamId === 'home' ? PITCH.right : PITCH.left;
}

function teammatesOf(match, teamId) {
  return teamId === 'home' ? match.home : match.away;
}

function opponentsOf(match, teamId) {
  return teamId === 'home' ? match.away : match.home;
}

function nearestTo(players, x, y, skipRole) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    if (skipRole && player.role === skipRole) continue;
    const d = distance(player.x, player.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

function nearestOpponentTo(match, teamId, x, y) {
  return nearestTo(opponentsOf(match, teamId), x, y);
}

/** Where the keeper stands: on the line, shading toward the ball. */
function keeperSpot(match, keeper) {
  const ball = match.ball;
  const goalX = ownGoalX(keeper.team);
  const inward = keeper.team === 'home' ? 1 : -1;
  const ballDist = distance(ball.x, ball.y, goalX, CENTRE_Y);
  const advance = Math.max(0, 1 - ballDist / 620) * 46;
  return {
    x: goalX + inward * (16 + advance),
    y: CENTRE_Y + (ball.y - CENTRE_Y) * 0.45,
  };
}

/** The keeper dives when a fast ball is flying at the goal. */
function keeperDive(match, keeper) {
  const ball = match.ball;
  if (ball.owner) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 480) return false;
  const goalX = ownGoalX(keeper.team);
  const flyingIn = keeper.team === 'home' ? ball.vx < 0 : ball.vx > 0;
  if (!flyingIn) return false;
  const distToGoal = Math.abs(ball.x - goalX);
  if (distToGoal > 460) return false;
  const timeToLine = distToGoal / Math.max(1, Math.abs(ball.vx));
  keeper.targetX = goalX + (keeper.team === 'home' ? 10 : -10);
  keeper.targetY = clamp(ball.y + ball.vy * timeToLine, CENTRE_Y - 95, CENTRE_Y + 95);
  keeper.wantSprint = true;
  return true;
}

/** What the AI ball carrier does: shoot, pass, or carry it forward. */
function carrierDecision(match, player, events) {
  const ball = match.ball;
  const goalX = attackGoalX(player.team);
  const distToGoal = distance(ball.x, ball.y, goalX, CENTRE_Y);
  const presser = nearestOpponentTo(match, player.team, player.x, player.y);
  const presserDist = presser ? distance(player.x, player.y, presser.x, presser.y) : Infinity;

  if (distToGoal < AI.shootRange && match.rng() < 0.45) {
    shootBall(match, player, undefined, undefined, events);
    return;
  }
  // Point-blank, there is no reason to carry it further: shoot.
  if (distToGoal < 150) {
    shootBall(match, player, undefined, undefined, events);
    return;
  }
  if (presserDist < AI.passWhenPressedRadius && match.rng() < 0.72) {
    passBall(match, player, events);
    return;
  }
  // Carry it: run at the goal, steering away from the nearest defender.
  // The run stops short of the line: a carrier walks the ball nowhere.
  let dirX = goalX - player.x;
  let dirY = CENTRE_Y - player.y;
  if (presser) {
    const away = normalize(player.x - presser.x, player.y - presser.y);
    dirX += away.x * 130;
    dirY += away.y * 130;
  }
  const dir = normalize(dirX, dirY);
  player.targetX = clamp(player.x + dir.x * 170, PITCH.left + 60, PITCH.right - 60);
  player.targetY = clamp(player.y + dir.y * 170, PITCH.top + 20, PITCH.bottom - 20);
  player.wantSprint = presserDist < 150 || distToGoal < 260;
}

/** A teammate without the ball finds space: ahead of the play, spread out. */
function supportSpot(match, player) {
  const ball = match.ball;
  const attackDir = player.team === 'home' ? 1 : -1;
  let x = player.homeX + (ball.x - player.homeX) * 0.34;
  let y = player.homeY + (ball.y - player.homeY) * 0.3;
  // Forwards push beyond the ball; defenders stay goal-side of it.
  if (player.role === 'FW') x += attackDir * 90;
  if (player.role === 'DF') x -= attackDir * 40;
  // Spread away from the nearest teammate so the team covers the pitch.
  const mates = teammatesOf(match, player.team);
  for (const mate of mates) {
    if (mate === player) continue;
    const d = distance(x, y, mate.x, mate.y);
    if (d < 110 && d > 1) {
      const push = normalize(x - mate.x, y - mate.y);
      x += push.x * (110 - d) * 0.5;
      y += push.y * (110 - d) * 0.5;
    }
  }
  return {
    x: clamp(x, PITCH.left + 20, PITCH.right - 20),
    y: clamp(y, PITCH.top + 20, PITCH.bottom - 20),
  };
}

/** Defending without the ball: one presses, one cuts the lane, rest hold. */
function defendSpot(match, player, carrier) {
  const mates = teammatesOf(match, player.team);
  const presser = nearestTo(mates, carrier.x, carrier.y, 'GK');
  const ball = match.ball;
  if (player === presser) {
    player.targetX = carrier.x + carrier.vx * 0.12;
    player.targetY = carrier.y + carrier.vy * 0.12;
    player.wantSprint = true;
    return;
  }
  // Second closest cuts the passing lane toward our goal.
  const goalX = ownGoalX(player.team);
  const sorted = [...mates].filter((p) => p.role !== 'GK')
    .sort((a, b) => distance(a.x, a.y, carrier.x, carrier.y) - distance(b.x, b.y, carrier.x, carrier.y));
  if (sorted[1] === player) {
    player.targetX = (carrier.x + goalX) / 2;
    player.targetY = (carrier.y + CENTRE_Y) / 2;
    player.wantSprint = false;
    return;
  }
  // Everyone else drops goal-side of their home spot.
  const dir = player.team === 'home' ? 1 : -1;
  player.targetX = clamp(player.homeX - dir * 60 + (ball.x - player.homeX) * 0.2, PITCH.left + 20, PITCH.right - 20);
  player.targetY = clamp(player.homeY + (ball.y - player.homeY) * 0.25, PITCH.top + 20, PITCH.bottom - 20);
  player.wantSprint = false;
}

/** One decision for one AI player. Called on a staggered timer, not every tick. */
export function decide(match, player, events) {
  player.wantSprint = false;
  const ball = match.ball;

  if (player.role === 'GK') {
    if (!keeperDive(match, player)) {
      const spot = keeperSpot(match, player);
      player.targetX = spot.x;
      player.targetY = spot.y;
    }
    return;
  }

  if (ball.owner === player) {
    carrierDecision(match, player, events);
    return;
  }

  if (ball.owner && ball.owner.team === player.team) {
    const spot = supportSpot(match, player);
    player.targetX = spot.x;
    player.targetY = spot.y;
    return;
  }

  if (ball.owner) {
    defendSpot(match, player, ball.owner);
    return;
  }

  // Loose ball: the nearest outfield player on each side chases it.
  const chaser = nearestTo(teammatesOf(match, player.team), ball.x, ball.y, 'GK');
  if (player === chaser) {
    player.targetX = clamp(ball.x + ball.vx * 0.18, PITCH.left + 20, PITCH.right - 20);
    player.targetY = clamp(ball.y + ball.vy * 0.18, PITCH.top + 20, PITCH.bottom - 20);
    player.wantSprint = true;
  } else {
    const spot = supportSpot(match, player);
    player.targetX = spot.x;
    player.targetY = spot.y;
  }
}

/** Tick the AI clock for one player; returns true when it should re-think. */
export function aiTick(match, player, dt) {
  player.thinkIn -= dt;
  if (player.thinkIn <= 0) {
    player.thinkIn = AI.thinkInterval + match.rng() * 0.05;
    return true;
  }
  return false;
}
