// Neon Strikers — everything the eye sees: the stands and crowd, the
// marked pitch, the two teams, the ball, the scoreboard and the banners.
// Drawing is pure canvas, no images, so the game ships as code alone.
import { FIELD, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_ROWS = 5;
const CROWD_COLS = 46;
const CROWD_COLOURS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];
  for (let row = 0; row < CROWD_ROWS; row += 1) {
    for (let col = 0; col < CROWD_COLS; col += 1) {
      crowd.push({
        x: 18 + col * ((FIELD.width - 36) / CROWD_COLS),
        y: 10 + row * 7,
        colour: CROWD_COLOURS[(row * 7 + col * 3) % CROWD_COLOURS.length],
        phase: (row * 0.7 + col * 0.23) % (Math.PI * 2),
      });
    }
  }

  function drawCrowd(time, excite) {
    // Both stands: the strips above and below the pitch lines. The crowd
    // is painted after the pitch, or the grass covers it.
    for (const person of crowd) {
      const jump = excite * Math.abs(Math.sin(time * 9 + person.phase)) * 6;
      ctx.fillStyle = person.colour;
      ctx.beginPath();
      ctx.arc(person.x, person.y - jump, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const person of crowd) {
      const jump = excite * Math.abs(Math.sin(time * 9 + person.phase)) * 6;
      ctx.fillStyle = person.colour;
      ctx.beginPath();
      ctx.arc(person.x, FIELD.height - person.y - jump, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#166534';
    const stripe = 60;
    for (let x = 0; x < FIELD.width; x += stripe * 2) {
      ctx.fillRect(x, FIELD.margin, stripe, FIELD.height - FIELD.margin * 2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = FIELD.lineWidth;
    ctx.strokeRect(FIELD.margin, FIELD.margin, FIELD.width - FIELD.margin * 2, FIELD.height - FIELD.margin * 2);
    ctx.beginPath();
    ctx.moveTo(FIELD.width / 2, FIELD.margin);
    ctx.lineTo(FIELD.width / 2, FIELD.height - FIELD.margin);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, FIELD.height / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, FIELD.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      const x0 = side === -1 ? FIELD.margin : FIELD.width - FIELD.margin;
      ctx.strokeRect(
        side === -1 ? x0 : x0 - 96,
        FIELD.height / 2 - 110,
        96,
        220,
      );
      ctx.strokeRect(
        side === -1 ? x0 : x0 - 40,
        FIELD.height / 2 - 62,
        40,
        124,
      );
      ctx.beginPath();
      ctx.arc(side === -1 ? x0 + 66 : x0 - 66, FIELD.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGoal(side) {
    const x = side === -1 ? FIELD.margin - FIELD.goalDepth : FIELD.width - FIELD.margin;
    const top = FIELD.height / 2 - FIELD.goalWidth / 2;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, top, FIELD.goalDepth, FIELD.goalWidth);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (let gx = x; gx <= x + FIELD.goalDepth; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, top + FIELD.goalWidth);
      ctx.stroke();
    }
    for (let gy = top; gy <= top + FIELD.goalWidth; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + FIELD.goalDepth, gy);
      ctx.stroke();
    }
  }

  function drawPlayer(player, controlled, time) {
    const team = TEAMS[player.team];
    const shadow = 3;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + shadow + 10, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shirt;
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    if (player.keeper) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(player.x - 11, player.y - 11, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (controlled) {
      const pulse = 3 + Math.sin(time * 6) * 1.5;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 15 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 26 - pulse);
      ctx.lineTo(player.x - 6, player.y - 34 - pulse);
      ctx.lineTo(player.x + 6, player.y - 34 - pulse);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBall(ball) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 4, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    const barHeight = 34;
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    ctx.fillRect(0, 0, FIELD.width, barHeight);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.fillText(`${TEAMS[0].short} ${state.score[0]}`, 16, barHeight / 2 + 1);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('—', FIELD.width / 2 - 120, barHeight / 2 + 1);
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.fillText(`${state.score[1]} ${TEAMS[1].short}`, FIELD.width / 2 - 96, barHeight / 2 + 1);
    const minutes = Math.floor(state.clock / 60);
    const seconds = Math.floor(state.clock % 60);
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.fillText(`${minutes}:${String(seconds).padStart(2, '0')}`, FIELD.width / 2 + 130, barHeight / 2 + 1);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    const stamina = state.players.find((p) => p.team === 0 && p.index === state.controlled);
    const staminaText = stamina === undefined ? '' : `SPRINT ${Math.round(stamina.stamina)}%`;
    ctx.fillText(staminaText, FIELD.width - 16, barHeight / 2 + 1);
    if (stamina !== undefined) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(FIELD.width - 130, barHeight - 7, 110, 4);
      ctx.fillStyle = stamina.stamina > 30 ? '#4ade80' : '#f87171';
      ctx.fillRect(FIELD.width - 130, barHeight - 7, 110 * (stamina.stamina / 100), 4);
    }
  }

  function banner(text, subtext) {
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.fillRect(0, FIELD.height / 2 - 64, FIELD.width, 128);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, FIELD.width / 2, FIELD.height / 2 - 14);
    if (subtext !== undefined) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(subtext, FIELD.width / 2, FIELD.height / 2 + 34);
    }
  }

  function overlayPanel(lines) {
    ctx.fillStyle = 'rgba(2,6,23,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let y = FIELD.height / 2 - (lines.length - 1) * 26;
    for (const line of lines) {
      ctx.fillStyle = line.colour ?? '#e2e8f0';
      ctx.font = line.font ?? '20px system-ui, sans-serif';
      ctx.fillText(line.text, FIELD.width / 2, y);
      y += 52;
    }
  }

  return {
    draw(state, screen, time, best) {
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = '#0b3d1e';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPitch();
      drawGoal(-1);
      drawGoal(1);
      drawCrowd(time, state.crowdExcite);
      for (const player of state.players) {
        drawPlayer(player, screen === SCREEN_PLAY && player.team === 0 && player.index === state.controlled, time);
      }
      drawBall(state.ball);
      drawScoreboard(state);
      if (state.phase === 'goal' && screen !== SCREEN_OVER) {
        const scorer = TEAMS[state.goalTeam ?? 0];
        banner('GOAL!', `${scorer.name} score — ${state.score[0]} : ${state.score[1]}`);
      }
      if (screen === SCREEN_TITLE) {
        overlayPanel([
          { text: 'NEON STRIKERS', font: 'bold 56px system-ui, sans-serif', colour: '#fde047' },
          { text: 'Crimson Comets vs Azure Arrows — a 2-minute 5-a-side match', font: '21px system-ui, sans-serif' },
          { text: 'Move: WASD / arrows   •   Pass: Space   •   Shoot: K or click', font: '18px system-ui, sans-serif' },
          { text: 'Sprint: Shift (watch stamina)   •   Pause: P   •   Mute: M', font: '18px system-ui, sans-serif' },
          { text: 'Press Enter to kick off', font: 'bold 22px system-ui, sans-serif', colour: '#4ade80' },
          { text: `Best result so far: ${best}`, font: '16px system-ui, sans-serif', colour: '#94a3b8' },
        ]);
      }
      if (screen === SCREEN_PAUSED) {
        overlayPanel([
          { text: 'PAUSED', font: 'bold 44px system-ui, sans-serif', colour: '#fde047' },
          { text: 'Press P to resume', font: '20px system-ui, sans-serif' },
        ]);
      }
      if (screen === SCREEN_OVER) {
        const winner = state.score[0] === state.score[1]
          ? 'A draw — honours even'
          : `${TEAMS[state.score[0] > state.score[1] ? 0 : 1].name} win it`;
        overlayPanel([
          { text: 'FULL TIME', font: 'bold 48px system-ui, sans-serif', colour: '#fde047' },
          { text: `${TEAMS[0].short} ${state.score[0]} : ${state.score[1]} ${TEAMS[1].short}`, font: 'bold 34px system-ui, sans-serif' },
          { text: winner, font: '22px system-ui, sans-serif' },
          { text: `Shots — ${TEAMS[0].short} ${state.shots[0]} · ${TEAMS[1].short} ${state.shots[1]}`, font: '18px system-ui, sans-serif', colour: '#94a3b8' },
          { text: 'Press Enter to play again', font: 'bold 20px system-ui, sans-serif', colour: '#4ade80' },
        ]);
      }
    },
  };
}
