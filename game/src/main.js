// Street Kickoff — the game loop and the match state machine.
// One job: take input, step the world, and paint the frame. Title,
// countdown, play, goal, full time and pause all live here; the rules of
// movement live in physics.js, the decisions in ai.js, the paint in render.js.

import { VIEW, MATCH } from './config.js';
import { createMatch, startMatch, resetPositions, afterGoal, chooseControlled, PHASE } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { steerPlayer, drivePlayer, separatePlayers, stepBall, passBall, shootBall, tryTackle } from './physics.js';
import { decide, aiTick } from './ai.js';
import { shotPlan } from './shots.js';
import { approach } from './random.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '20261208') || 20261208;
const match = createMatch(seed);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

let controlTimer = 0;

function updateConfetti(matchState, dt) {
  for (const piece of matchState.confetti) {
    piece.vy += 420 * dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.angle += piece.spin * dt;
    piece.life -= dt * 0.7;
  }
  matchState.confetti = matchState.confetti.filter((piece) => piece.life > 0 && piece.y < 760);
}

/** Drain the events physics produced: sounds, the score, the next phase. */
function handleEvents(matchState, events) {
  for (const event of events) {
    if (event.type === 'goal') {
      if (event.team === 'home') matchState.scoreHome += 1;
      else matchState.scoreAway += 1;
      afterGoal(matchState, event.team);
      audio.cheer();
      audio.whistle(1);
    } else if (event.type === 'kick') {
      audio.kick(event.power);
    } else if (event.type === 'bounce') {
      audio.bounce();
    } else if (event.type === 'save') {
      audio.groan();
    } else if (event.type === 'steal') {
      audio.kick(0.2);
    }
  }
}

/** Drive every AI player. `skipControlled` leaves the human's player alone. */
function driveAi(matchState, dt, events, autopilot, skipControlled) {
  const players = [...matchState.home, ...matchState.away];
  for (const player of players) {
    const isHuman = player === matchState.controlled && !autopilot
      && matchState.phase !== PHASE.TITLE;
    if (isHuman) continue;
    if (skipControlled && player === matchState.controlled) continue;
    if (aiTick(matchState, player, dt)) decide(matchState, player, events);
    steerPlayer(player, player.targetX, player.targetY, Boolean(player.wantSprint), dt);
  }
}

/**
 * One fixed step of the match.
 * controls: { moveX, moveY, sprint, pass, shoot, aimX, aimY, autopilot }.
 */
export function update(matchState, controls, dt) {
  matchState.time += dt;
  updateConfetti(matchState, dt);
  if (matchState.phase !== PHASE.GOAL) {
    matchState.excitement = Math.max(0.25, matchState.excitement - dt * 0.05);
  }

  if (matchState.phase === PHASE.PAUSED || matchState.phase === PHASE.FULL_TIME) return;

  const events = [];

  if (matchState.phase === PHASE.TITLE) {
    separatePlayers([...matchState.home, ...matchState.away]);
    driveAi(matchState, dt, events, true, false);
    stepBall(matchState, dt, events);
    handleEvents(matchState, events.filter((e) => e.type !== 'goal'));
    return;
  }

  if (matchState.phase === PHASE.COUNTDOWN) {
    matchState.countdown -= dt;
    // Hold formation: nobody plays until the whistle.
    for (const player of [...matchState.home, ...matchState.away]) {
      steerPlayer(player, player.homeX, player.homeY, false, dt);
    }
    stepBall(matchState, dt, events);
    if (matchState.countdown <= 0) {
      matchState.phase = PHASE.PLAY;
      audio.whistle(1);
    }
    return;
  }

  if (matchState.phase === PHASE.GOAL) {
    matchState.goalTimer -= dt;
    const players = [...matchState.home, ...matchState.away];
    for (const player of players) {
      steerPlayer(player, player.homeX, player.homeY, false, dt);
    }
    if (matchState.goalTimer <= 0) {
      // The side that conceded kicks off.
      resetPositions(matchState, matchState.lastScorer === 'home' ? 'away' : 'home');
      matchState.phase = PHASE.COUNTDOWN;
      matchState.countdown = 1.5;
    }
    return;
  }

  // PHASE.PLAY
  matchState.clock -= dt;
  if (matchState.clock <= 0) {
    matchState.clock = 0;
    matchState.phase = PHASE.FULL_TIME;
    audio.whistle(2);
    return;
  }

  controlTimer -= dt;
  if (controlTimer <= 0) {
    controlTimer = 0.4;
    chooseControlled(matchState);
  }

  const controlled = matchState.controlled;
  separatePlayers([...matchState.home, ...matchState.away]);
  if (controls.autopilot) {
    if (aiTick(matchState, controlled, dt)) decide(matchState, controlled, events);
    steerPlayer(controlled, controlled.targetX, controlled.targetY, Boolean(controlled.wantSprint), dt);
    if (controlled.hasBall) {
      if (controls.pass) passBall(matchState, controlled, events);
      else if (controls.shoot) shootBall(matchState, controlled, controls.aimX, controls.aimY, events);
    }
  } else {
    drivePlayer(controlled, controls.moveX, controls.moveY, controls.sprint, dt);
    if (controlled.hasBall) {
      if (controls.pass) passBall(matchState, controlled, events);
      else if (controls.shoot) shootBall(matchState, controlled, controls.aimX, controls.aimY, events);
    }
  }

  driveAi(matchState, dt, events, controls.autopilot, true);
  // Tackles: anyone close to the carrier may poke it loose.
  const players = [...matchState.home, ...matchState.away];
  for (const player of players) {
    if (player.hasBall) continue;
    tryTackle(matchState, player, events);
  }

  stepBall(matchState, dt, events);
  handleEvents(matchState, events);
}

function liveControls() {
  const move = input.moveVector();
  const shotByMouse = input.wasClicked();
  return {
    moveX: move.x,
    moveY: move.y,
    sprint: input.sprinting(),
    pass: input.passPressed(),
    shoot: input.shootPressed(),
    aimX: shotByMouse ? input.mouse.x : undefined,
    aimY: shotByMouse ? input.mouse.y : undefined,
    autopilot: false,
  };
}

let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
  last = now;

  if (match.frozen) {
    render(ctx, match, audio);
    input.endFrame();
    return;
  }

  // Menus and meta keys work in every phase.
  if (input.mutePressed()) audio.toggleMute();
  if (input.pausePressed()) {
    if (match.phase === PHASE.PAUSED) {
      match.phase = match.phaseBeforePause;
    } else if (
      match.phase === PHASE.PLAY || match.phase === PHASE.COUNTDOWN || match.phase === PHASE.GOAL
    ) {
      match.phaseBeforePause = match.phase;
      match.phase = PHASE.PAUSED;
    }
  }

  if (match.phase === PHASE.TITLE) {
    if (input.confirmPressed()) {
      audio.unlock();
      audio.click();
      startMatch(match);
    }
  } else if (match.phase === PHASE.FULL_TIME) {
    if (input.restartPressed() || input.confirmPressed()) {
      audio.unlock();
      audio.click();
      startMatch(match);
    }
  }

  if (match.phase !== PHASE.PAUSED) {
    update(match, liveControls(), dt);
  }
  render(ctx, match, audio);
  input.endFrame();
}

// Deterministic screenshot mode: ?shot=start|play|goal|end&seed=N
// The scene is scripted, stepped with the same update() the live game
// uses, then frozen on one rendered frame.
const shotName = params.get('shot');
if (shotName) {
  const plan = shotPlan(shotName);
  plan.setup(match);
  const step = 1 / 60;
  let ticks = 0;
  while (ticks < plan.ticks) {
    const controls = plan.controlsAt ? plan.controlsAt(ticks, match) : { autopilot: true, moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false };
    update(match, controls, step);
    ticks++;
    if (plan.stopWhen && plan.stopWhen(match)) break;
  }
  if (plan.finish) plan.finish(match, update);
  match.frozen = true;
  render(ctx, match, audio);
  window.__shotDone = true;
  // Debug hook: the final state, readable with --dump-dom.
  document.title = JSON.stringify({
    phase: match.phase,
    score: [match.scoreHome, match.scoreAway],
    clock: Math.round(match.clock * 10) / 10,
    ball: { x: Math.round(match.ball.x), y: Math.round(match.ball.y), owner: match.ball.owner ? `${match.ball.owner.team}${match.ball.owner.number}` : null },
    players: [...match.home, ...match.away].map((p) => `${p.team}${p.number}@${Math.round(p.x)},${Math.round(p.y)}->${Math.round(p.targetX)},${Math.round(p.targetY)}`),
  });
}

requestAnimationFrame(frame);

// Debug hook: the live match state, for play-testing from a console.
window.__match = match;
