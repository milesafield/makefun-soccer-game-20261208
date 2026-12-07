// Street Kickoff — everything the eye sees.
// One job: paint the match on a canvas — the pitch and its markings, the
// crowd, the players, the ball, the scoreboard, and the screens between
// kickoff and full time. Nothing here changes the game state.

import { VIEW, PITCH, TEAMS, MATCH } from './config.js';
import { PHASE } from './world.js';

const CENTRE_X = (PITCH.left + PITCH.right) / 2;
const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;
const CROWD_COLORS = ['#ff6b6b', '#ffd166', '#4ecdc4', '#f7fff7', '#ff9f1c', '#c77dff', '#ff8fa3'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

function drawCrowd(ctx, match) {
  const excitement = match.excitement;
  for (const dot of match.crowd) {
    const bounce = excitement > 0.12
      ? -Math.abs(Math.sin(match.time * 7 + dot.phase)) * excitement * 11
      : Math.sin(match.time * 1.4 + dot.phase) * 1.2;
    ctx.fillStyle = CROWD_COLORS[Math.floor(dot.hue * CROWD_COLORS.length) % CROWD_COLORS.length];
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + bounce, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 11;
  const stripeW = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#35a047' : '#2e9440';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTRE_X, PITCH.top);
  ctx.lineTo(CENTRE_X, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE_X, CENTRE_Y, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(CENTRE_X, CENTRE_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and spots, both ends.
  for (const side of [1, -1]) {
    const edge = side === 1 ? PITCH.left : PITCH.right;
    const boxW = 132;
    const boxH = 268;
    const areaW = 58;
    const areaH = 158;
    ctx.strokeRect(
      side === 1 ? edge : edge - boxW,
      CENTRE_Y - boxH / 2,
      boxW,
      boxH,
    );
    ctx.strokeRect(
      side === 1 ? edge : edge - areaW,
      CENTRE_Y - areaH / 2,
      areaW,
      areaH,
    );
    ctx.beginPath();
    ctx.arc(side === 1 ? edge + 92 : edge - 92, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const top of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(edge, top, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  // side: -1 for the left goal (home defends it), +1 for the right.
  const edge = side === -1 ? PITCH.left : PITCH.right;
  const x0 = side === -1 ? edge - PITCH.goalDepth : edge;
  const y0 = CENTRE_Y - PITCH.goalHalfHeight;
  const w = PITCH.goalDepth;
  const h = PITCH.goalHalfHeight * 2;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let gx = x0 + 8; gx < x0 + w; gx += 8) {
    ctx.beginPath();
    ctx.moveTo(gx, y0);
    ctx.lineTo(gx, y0 + h);
    ctx.stroke();
  }
  for (let gy = y0 + 8; gy < y0 + h; gy += 8) {
    ctx.beginPath();
    ctx.moveTo(x0, gy);
    ctx.lineTo(x0 + w, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(x0, y0, w, h);
  ctx.fillStyle = '#ffffff';
  for (const [px, py] of [[x0, y0], [x0 + w, y0], [x0, y0 + h], [x0 + w, y0 + h]]) {
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, match, player) {
  const team = player.team === 'home' ? TEAMS.home : TEAMS.away;
  const isControlled = match.controlled === player && match.phase !== PHASE.TITLE;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 11, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled marker.
  if (isControlled) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 30);
    ctx.lineTo(player.x - 7, player.y - 40);
    ctx.lineTo(player.x + 7, player.y - 40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body.
  const grad = ctx.createRadialGradient(player.x - 5, player.y - 6, 3, player.x, player.y, 16);
  grad.addColorStop(0, team.kit);
  grad.addColorStop(1, team.kitDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick: a little boot pointing where the player runs.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(player.x + player.facingX * 11, player.y + player.facingY * 11, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Stamina bar over the controlled player.
  if (isControlled) {
    const w = 38;
    const ratio = player.stamina / 100;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, player.x - w / 2, player.y + 22, w, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = ratio > 0.35 ? '#7CFC66' : ratio > 0.15 ? '#ffd166' : '#ff6b6b';
    if (ratio > 0.01) {
      roundRect(ctx, player.x - w / 2, player.y + 22, w * ratio, 5, 2.5);
      ctx.fill();
    }
  }
}

function drawBall(ctx, match) {
  const ball = match.ball;
  // Motion trail: the ball has to read at speed.
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    const alpha = (i / ball.trail.length) * 0.22;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const lift = 1 + ball.z / 320;
  // Shadow stays on the ground while the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1d3557';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - ball.z * 0.55, 9 * lift, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Patches so it reads as a ball, not a dot.
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - ball.z * 0.55 - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 4, ball.y - ball.z * 0.55 + 3, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, match) {
  for (const piece of match.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.angle);
    ctx.fillStyle = piece.color;
    ctx.globalAlpha = Math.max(0, piece.life);
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, match, audio) {
  // Top bar.
  ctx.fillStyle = '#0e1e33';
  ctx.fillRect(0, 0, VIEW.width, 72);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 70, VIEW.width, 2);
  // Brand, left.
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 22px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚽ STREET KICKOFF', 24, 38);
  // Score pill, centre.
  const pillW = 340;
  const pillX = (VIEW.width - pillW) / 2;
  ctx.fillStyle = '#16283f';
  roundRect(ctx, pillX, 10, pillW, 52, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 24px "Arial Black", Arial, sans-serif';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillText(TEAMS.home.name, pillX + 78, 37);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.scoreHome}  –  ${match.scoreAway}`, pillX + pillW / 2, 37);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillText(TEAMS.away.name, pillX + pillW - 78, 37);
  // Clock pill, right of the score.
  const clockText = match.phase === PHASE.FULL_TIME ? 'FULL TIME' : formatClock(match.clock);
  ctx.font = '900 22px "Arial Black", Arial, sans-serif';
  const clockW = Math.max(96, ctx.measureText(clockText).width + 28);
  ctx.fillStyle = match.phase === PHASE.FULL_TIME ? '#e5484d' : '#1d3557';
  roundRect(ctx, pillX + pillW + 14, 10, clockW, 52, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(clockText, pillX + pillW + 14 + clockW / 2, 37);
  // Mute state, right.
  ctx.font = '14px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'right';
  ctx.fillText(audio.muted ? '🔇 muted (M)' : '🔊 sound on (M)', VIEW.width - 24, 38);
}

function drawHints(ctx) {
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD / arrows — move      SHIFT — sprint      SPACE — pass      K or CLICK — shoot      P — pause',
    VIEW.width / 2,
    VIEW.height - 12,
  );
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(6,16,30,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 84px "Arial Black", Arial, sans-serif';
  ctx.fillText('STREET KICKOFF', VIEW.width / 2, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 26px Arial, sans-serif';
  ctx.fillText('5 v 5 street soccer — two minutes, most goals wins', VIEW.width / 2, 300);
  ctx.font = '17px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD / arrows move · SHIFT sprint (watch stamina) · SPACE pass · K or CLICK shoot', VIEW.width / 2, 360);
  ctx.fillText('Your red EMBER side attacks right. Beat the blue AZURE keepers, mind the clock.', VIEW.width / 2, 390);
  const pulse = 0.65 + Math.sin(match.time * 3) * 0.35;
  ctx.fillStyle = `rgba(255,209,102,${pulse.toFixed(3)})`;
  ctx.font = '900 30px "Arial Black", Arial, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO KICK OFF', VIEW.width / 2, 470);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '14px Arial, sans-serif';
  ctx.fillText('A tiny original game — no licences, no borrowed art, just a ball and a street.', VIEW.width / 2, 540);
}

function drawCountdown(ctx, match) {
  const n = Math.ceil(match.countdown);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6,16,30,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 120px "Arial Black", Arial, sans-serif';
  ctx.fillText(String(Math.max(1, n)), VIEW.width / 2, VIEW.height / 2 - 20);
  ctx.font = '600 26px Arial, sans-serif';
  ctx.fillText('Get ready…', VIEW.width / 2, VIEW.height / 2 + 60);
}

function drawGoalBanner(ctx, match) {
  const progress = 1 - match.goalTimer / MATCH.goalCelebrationSeconds;
  const scale = progress < 0.15 ? 0.6 + (progress / 0.15) * 0.4 : 1;
  const team = match.lastScorer === 'home' ? TEAMS.home : TEAMS.away;
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.fillStyle = team.kit;
  ctx.font = '900 100px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillText('GOAL!', 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Arial Black", Arial, sans-serif';
  ctx.fillText(
    `${team.name} SCORE — ${match.scoreHome} : ${match.scoreAway}`,
    0,
    78,
  );
  ctx.restore();
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(6,16,30,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const panelW = 560;
  const panelH = 320;
  const panelX = (VIEW.width - panelW) / 2;
  const panelY = (VIEW.height - panelH) / 2 - 10;
  ctx.fillStyle = '#12263f';
  roundRect(ctx, panelX, panelY, panelW, panelH, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 44px "Arial Black", Arial, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, panelY + 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px "Arial Black", Arial, sans-serif';
  ctx.fillText(
    `${TEAMS.home.short} ${match.scoreHome} – ${match.scoreAway} ${TEAMS.away.short}`,
    VIEW.width / 2,
    panelY + 150,
  );
  const result = match.scoreHome > match.scoreAway
    ? '🔥 EMBER WIN THE STREET!'
    : match.scoreAway > match.scoreHome
      ? 'AZURE TAKE IT THIS TIME.'
      : "IT'S A DRAW — RUN IT BACK!";
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 24px Arial, sans-serif';
  ctx.fillText(result, VIEW.width / 2, panelY + 205);
  const pulse = 0.65 + Math.sin(match.time * 3) * 0.35;
  ctx.fillStyle = `rgba(255,209,102,${pulse.toFixed(3)})`;
  ctx.font = '900 22px "Arial Black", Arial, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW.width / 2, panelY + 262);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,16,30,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px "Arial Black", Arial, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  ctx.font = '600 22px Arial, sans-serif';
  ctx.fillText('Press P to get back on the pitch', VIEW.width / 2, VIEW.height / 2 + 48);
}

/** Paint one frame of the match. */
export function render(ctx, match, audio) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  // Surround: dark asphalt around the green.
  ctx.fillStyle = '#1d2b1f';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, match);
  drawPitch(ctx);
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
  for (const player of [...match.home, ...match.away]) drawPlayer(ctx, match, player);
  drawBall(ctx, match);
  drawConfetti(ctx, match);
  drawScoreboard(ctx, match, audio);
  drawHints(ctx);

  if (match.phase === PHASE.TITLE) drawTitle(ctx, match);
  else if (match.phase === PHASE.COUNTDOWN) drawCountdown(ctx, match);
  else if (match.phase === PHASE.GOAL) drawGoalBanner(ctx, match);
  else if (match.phase === PHASE.FULL_TIME) drawFullTime(ctx, match);
  else if (match.phase === PHASE.PAUSED) drawPaused(ctx);
}
