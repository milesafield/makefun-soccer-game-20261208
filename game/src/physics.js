// Street Kickoff — movement, the ball, and winning it back.
// One job: everything that moves. Players accelerate toward where they are
// told to go, the ball flies, bounces and drops, and possession changes
// hands through traps, passes, shots and tackles.

import { PITCH, PLAYER, BALL } from './config.js';
import { approach, clamp, distance, normalize } from './random.js';

const PITCH_WIDTH = PITCH.right - PITCH.left;
const PITCH_HEIGHT = PITCH.bottom - PITCH.top;
const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

/** Desired speed of a player, after sprint, dribbling and tired legs. */
function playerSpeed(player, sprinting) {
  let speed = PLAYER.speed;
  if (sprinting) speed *= PLAYER.sprintMultiplier;
  if (player.hasBall) speed *= PLAYER.dribbleMultiplier;
  if (player.stamina < PLAYER.exhaustedBelow) speed *= PLAYER.exhaustedMultiplier;
  return speed;
}

function applyStamina(player, sprinting, moving, dt) {
  if (sprinting && moving && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(
      PLAYER.staminaMax,
      player.stamina + PLAYER.staminaRegenPerSecond * dt,
    );
  }
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
}

/** Steer one player toward a point at its current speed. */
export function steerPlayer(player, targetX, targetY, sprinting, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  const moving = dist > 4;
  const speed = moving ? playerSpeed(player, sprinting) : 0;
  const wantX = moving ? (dx / dist) * speed : 0;
  const wantY = moving ? (dy / dist) * speed : 0;
  const step = PLAYER.acceleration * dt;
  player.vx = approach(player.vx, wantX, step);
  player.vy = approach(player.vy, wantY, step);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const clamped = clampToPitch(player.x, player.y, PLAYER.radius);
  player.x = clamped.x;
  player.y = clamped.y;
  if (moving) {
    const facing = normalize(player.vx, player.vy);
    player.facingX = facing.x;
    player.facingY = facing.y;
  }
  applyStamina(player, sprinting, moving, dt);
}

/** Steer one player along a raw direction vector (the human's keys). */
export function drivePlayer(player, dirX, dirY, sprinting, dt) {
  const speed = playerSpeed(player, sprinting);
  const wantX = dirX * speed;
  const wantY = dirY * speed;
  const step = PLAYER.acceleration * dt;
  player.vx = approach(player.vx, wantX, step);
  player.vy = approach(player.vy, wantY, step);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const clamped = clampToPitch(player.x, player.y, PLAYER.radius);
  player.x = clamped.x;
  player.y = clamped.y;
  if (dirX !== 0 || dirY !== 0) {
    player.facingX = dirX;
    player.facingY = dirY;
  }
  applyStamina(player, sprinting, dirX !== 0 || dirY !== 0, dt);
}

function clampToPitch(x, y, margin) {
  return {
    x: clamp(x, PITCH.left + margin, PITCH.right - margin),
    y: clamp(y, PITCH.top + margin, PITCH.bottom - margin),
  };
}

/** Gently push overlapping players apart so they never stack.
 * The push per player is capped each tick: a hard shove would drown out
 * steering and scatter the team whenever they bunch up. Positions are
 * kept inside the pitch, so a pile-up at the wall cannot fling anyone out. */
export function separatePlayers(players) {
  const pushX = new Map();
  const pushY = new Map();
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 4;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        pushX.set(a, (pushX.get(a) ?? 0) - nx * push);
        pushY.set(a, (pushY.get(a) ?? 0) - ny * push);
        pushX.set(b, (pushX.get(b) ?? 0) + nx * push);
        pushY.set(b, (pushY.get(b) ?? 0) + ny * push);
      }
    }
  }
  for (const player of players) {
    const px = pushX.get(player) ?? 0;
    const py = pushY.get(player) ?? 0;
    const len = Math.hypot(px, py);
    const cap = 7;
    const scale = len > cap ? cap / len : 1;
    const clamped = clampToPitch(
      player.x + px * scale,
      player.y + py * scale,
      PLAYER.radius,
    );
    player.x = clamped.x;
    player.y = clamped.y;
  }
}

/** Launch the ball from a player's boot toward a point. */
export function kickBall(match, player, targetX, targetY, speed, lift, events) {
  const ball = match.ball;
  const dir = normalize(targetX - ball.x, targetY - ball.y);
  ball.vx = dir.x * speed;
  ball.vy = dir.y * speed;
  ball.vz = lift;
  ball.owner = null;
  player.hasBall = false;
  ball.lastTouch = player;
  ball.trail = [];
  events.push({ type: 'kick', power: speed / BALL.shotSpeed });
}

/** The best teammate to pass to: forward, open, and not too far. */
export function choosePassTarget(match, passer) {
  const teammates = passer.team === 'home' ? match.home : match.away;
  const opponents = passer.team === 'home' ? match.away : match.home;
  const attackDir = passer.team === 'home' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const forward = (mate.x - passer.x) * attackDir;
    const dist = distance(passer.x, passer.y, mate.x, mate.y);
    let nearestOpponent = Infinity;
    for (const foe of opponents) {
      nearestOpponent = Math.min(nearestOpponent, distance(mate.x, mate.y, foe.x, foe.y));
    }
    const score = forward * 0.9 + Math.min(nearestOpponent, 220) * 0.8 - dist * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Pass to the best teammate, leading them slightly. */
export function passBall(match, passer, events) {
  const target = choosePassTarget(match, passer);
  if (!target) return false;
  const leadX = target.x + target.vx * 0.22;
  const leadY = target.y + target.vy * 0.22;
  kickBall(match, passer, leadX, leadY, BALL.passSpeed, 0, events);
  return true;
}

/** Shoot at the goal: at the far post, or where the mouse points. */
export function shootBall(match, shooter, aimX, aimY, events) {
  const goalX = shooter.team === 'home' ? PITCH.right : PITCH.left;
  let targetX = goalX;
  let targetY = CENTRE_Y;
  if (aimX !== undefined && aimY !== undefined) {
    // A mouse shot: aim where the player clicked, clamped near the goal.
    targetX = goalX;
    targetY = clamp(aimY, CENTRE_Y - PITCH.goalHalfHeight + 8, CENTRE_Y + PITCH.goalHalfHeight - 8);
  } else {
    // Pick a post: the far one from the keeper, with a little spread.
    const keeper = shooter.team === 'home' ? match.away[0] : match.home[0];
    const farSign = keeper.y > CENTRE_Y ? -1 : 1;
    targetY = CENTRE_Y + farSign * PITCH.goalHalfHeight * (0.55 + match.rng() * 0.3);
  }
  kickBall(match, shooter, targetX, targetY, BALL.shotSpeed, BALL.shotLift, events);
  return true;
}

/** A defender close to the carrier may poke the ball loose. */
export function tryTackle(match, defender, events) {
  const ball = match.ball;
  if (!ball.owner || ball.owner.team === defender.team) return;
  if (defender.tackleCooldown > 0) return;
  const carrier = ball.owner;
  const dist = distance(defender.x, defender.y, carrier.x, carrier.y);
  if (dist > PLAYER.tackleRadius + PLAYER.radius) return;
  defender.tackleCooldown = PLAYER.tackleCooldownSeconds;
  // A tackle from the front or side usually wins; from behind, rarely.
  const facing = normalize(carrier.x - defender.x, carrier.y - defender.y);
  const dot = facing.x * carrier.facingX + facing.y * carrier.facingY;
  const winChance = dot > 0 ? 0.62 : 0.22;
  if (match.rng() >= winChance) return;
  carrier.hasBall = false;
  ball.owner = null;
  const dir = normalize(defender.x - carrier.x, defender.y - carrier.y);
  ball.vx = dir.x * 300 + (match.rng() - 0.5) * 160;
  ball.vy = dir.y * 300 + (match.rng() - 0.5) * 160;
  ball.vz = 0;
  ball.lastTouch = defender;
  events.push({ type: 'steal', team: defender.team });
}

/** One step of the loose ball: fly, drop, bounce, trap, or score. */
export function stepBall(match, dt, events) {
  const ball = match.ball;
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner's boots, and stays
    // on the pitch — a carrier must shoot to score, not walk it over the line.
    const owner = ball.owner;
    ball.x = clamp(owner.x + owner.facingX * 22, PITCH.left, PITCH.right);
    ball.y = clamp(owner.y + owner.facingY * 22, PITCH.top, PITCH.bottom);
    ball.z = 0;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  const drag = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;

  // Height: a lofted ball rises, falls, and bounces once or twice.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 60) {
        ball.vz = -ball.vz * 0.42;
        events.push({ type: 'bounce' });
      } else {
        ball.vz = 0;
      }
    }
  }

  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();

  // Goal or wall? Crossing the line inside the mouth, under the bar, is a goal.
  const inMouth = Math.abs(ball.y - CENTRE_Y) < PITCH.goalHalfHeight;
  if (ball.x <= PITCH.left) {
    if (inMouth && ball.z < PITCH.crossbarZ) {
      events.push({ type: 'goal', team: 'away' });
      ball.x = PITCH.left - 12;
      ball.vx = Math.abs(ball.vx) * 0.25;
      return;
    }
    ball.x = PITCH.left;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
  } else if (ball.x >= PITCH.right) {
    if (inMouth && ball.z < PITCH.crossbarZ) {
      events.push({ type: 'goal', team: 'home' });
      ball.x = PITCH.right + 12;
      ball.vx = -Math.abs(ball.vx) * 0.25;
      return;
    }
    ball.x = PITCH.right;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
  }
  if (ball.y <= PITCH.top) {
    ball.y = PITCH.top;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
  } else if (ball.y >= PITCH.bottom) {
    ball.y = PITCH.bottom;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
  }

  // Trapping: the nearest player who can reach a slow, low ball takes it.
  // A keeper facing a fast ball does not catch it — he parries it away.
  if (ball.z < 26) {
    const players = [...match.home, ...match.away];
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      const d = distance(player.x, player.y, ball.x, ball.y);
      const reach = player.role === 'GK' ? 34 : PLAYER.controlRadius;
      if (d < reach && d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best && speed >= BALL.trapSpeed && best.role === 'GK') {
      // Only a ball flying at the goal gets parried; one already going
      // away is left alone, or the keeper would juggle it forever.
      const flyingIn = best.team === 'home' ? ball.vx < -50 : ball.vx > 50;
      if (flyingIn) {
        const away = best.team === 'home' ? 1 : -1;
        ball.vx = away * (220 + match.rng() * 160);
        ball.vy = (match.rng() - 0.5) * 420;
        ball.vz = 70;
        events.push({ type: 'save', team: best.team });
        return;
      }
    }
    if (best && speed < BALL.trapSpeed * 1.6) {
      ball.owner = best;
      best.hasBall = true;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
    }
  }
}

export { PITCH_WIDTH, PITCH_HEIGHT, CENTRE_Y };
