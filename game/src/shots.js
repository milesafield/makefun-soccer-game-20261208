// Street Kickoff — deterministic screenshot scenes.
// One job: set up each of the four screenshots (?shot=start|play|goal|end)
// as a scripted run of the real game: the same update() the live game uses,
// stepped a fixed number of ticks from a fixed seed, then frozen on one frame.
// Nothing here is a mock render; the pixels come from the game's own code.

import { PITCH } from './config.js';
import { resetPositions, startMatch, PHASE } from './world.js';

const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;
const IDLE = { autopilot: true, moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false };

function scriptedAttack(match, ticks) {
  // Drive the ball up the right wing, then shoot. Used by the play and
  // goal scenes; the numbers below are the script, not the game.
  if (ticks < 80) {
    return { autopilot: false, moveX: 0.85, moveY: -0.5, sprint: true, pass: false, shoot: false };
  }
  if (ticks === 100) {
    return { autopilot: false, moveX: 0, moveY: 0, sprint: false, pass: true, shoot: false };
  }
  if (ticks >= 100 && ticks < 130) {
    return { autopilot: false, moveX: 0.9, moveY: 0.2, sprint: true, pass: false, shoot: false };
  }
  if (ticks === 150) {
    return { autopilot: false, moveX: 0, moveY: 0, sprint: false, pass: false, shoot: true };
  }
  return { ...IDLE };
}

export function shotPlan(name) {
  if (name === 'start') {
    return {
      ticks: 240,
      setup(match) {
        // Title screen over a live attract match: the AI plays itself.
        resetPositions(match, 'home');
        match.phase = PHASE.TITLE;
      },
      controlsAt: () => ({ ...IDLE }),
    };
  }

  if (name === 'play') {
    return {
      ticks: 430,
      setup(match) {
        startMatch(match);
        match.countdown = 0.01;
      },
      controlsAt: (ticks, match) => scriptedAttack(match, ticks),
    };
  }

  if (name === 'goal') {
    let placed = false;
    return {
      ticks: 1400,
      setup(match) {
        startMatch(match);
        match.countdown = 0.01;
      },
      controlsAt: (ticks, match) => {
        if (match.phase === PHASE.GOAL) return { ...IDLE };
        if (ticks > 620 && !placed) {
          // Fallback: put the forward point-blank in front of the goal and
          // let the real physics score it, so the scene always celebrates.
          placed = true;
          const forward = match.home[4];
          const ball = match.ball;
          if (ball.owner) ball.owner.hasBall = false;
          forward.x = PITCH.right - 70;
          forward.y = CENTRE_Y + 24;
          forward.vx = 0;
          forward.vy = 0;
          ball.owner = forward;
          forward.hasBall = true;
          ball.x = forward.x + 22;
          ball.y = forward.y;
          return { autopilot: false, moveX: 0, moveY: 0, sprint: false, pass: false, shoot: true };
        }
        return scriptedAttack(match, ticks);
      },
      stopWhen: (match) => match.phase === PHASE.GOAL && match.goalTimer < 2.1,
      finish(match, update) {
        // Let the celebration breathe: confetti falls, the crowd jumps.
        match.goalTimer = 1.5;
        for (let i = 0; i < 28; i++) update(match, { ...IDLE }, 1 / 60);
      },
    };
  }

  if (name === 'end') {
    return {
      ticks: 11000,
      setup(match) {
        startMatch(match);
        match.countdown = 0.01;
      },
      controlsAt: () => ({ ...IDLE }),
      stopWhen: (match) => match.phase === PHASE.FULL_TIME,
      finish(match, update) {
        for (let i = 0; i < 40; i++) update(match, { ...IDLE }, 1 / 60);
      },
    };
  }

  // Unknown scene: just show the title.
  return {
    ticks: 60,
    setup(match) {
      resetPositions(match, 'home');
      match.phase = PHASE.TITLE;
    },
    controlsAt: () => ({ ...IDLE }),
  };
}
