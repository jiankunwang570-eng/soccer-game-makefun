// Neon Strikers — the match itself: players, the ball, team AI and the
// clock. The world knows nothing about the canvas or the keyboard; it
// advances in fixed steps and reports what happened as events.
import { BALL, FIELD, FORMATION, MATCH_SECONDS, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_GOAL = 'goal';
export const EVENT_FULLTIME = 'fulltime';
export const EVENT_KICK = 'kick';
export const EVENT_TACKLE = 'tackle';
export const EVENT_SAVE = 'save';

const GOAL_TOP = FIELD.height / 2 - FIELD.goalWidth / 2;
const GOAL_BOTTOM = FIELD.height / 2 + FIELD.goalWidth / 2;
const LEFT_LINE = FIELD.margin;
const RIGHT_LINE = FIELD.width - FIELD.margin;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A player on the pitch. `side` is 0 (left, attacks right) or 1. */
function makePlayer(team, index, random) {
  const home = FORMATION[index];
  const baseX = team.attackX === 1 ? home.x : 1 - home.x;
  return {
    team: team.id,
    index,
    keeper: home.keeper === true,
    homeX: baseX * FIELD.width,
    homeY: home.y * FIELD.height,
    x: baseX * FIELD.width,
    y: home.y * FIELD.height,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    cooldown: 0,
    pressTime: 0,
    number: index + 1,
    skin: random.range(0.85, 1.1),
  };
}

export function createWorld(random) {
  const players = [];
  for (const team of TEAMS) {
    for (let index = 0; index < 5; index += 1) players.push(makePlayer(team, index, random));
  }

  const state = {
    players,
    ball: { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, owner: null },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'kickoff',
    phaseTime: 0,
    controlled: 3,
    goalTeam: null,
    goalScorer: null,
    lastEvent: null,
    shots: [0, 0],
    crowdExcite: 0,
    time: 0,
  };

  function teamPlayers(teamId) {
    return players.filter((player) => player.team === teamId);
  }

  function goalX(teamId) {
    return TEAMS[teamId].attackX === 1 ? RIGHT_LINE : LEFT_LINE;
  }

  function resetPositions(kickoffTeam) {
    for (const player of players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.cooldown = 0;
      player.pressTime = 0;
      player.stamina = PLAYER.staminaMax;
    }
    state.ball.x = FIELD.width / 2;
    state.ball.y = FIELD.height / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.lastKicker = null;
    state.ball.kickTime = -10;
    const kickoff = teamPlayers(kickoffTeam)[3];
    state.ball.owner = kickoff;
    kickoff.x = FIELD.width / 2 - TEAMS[kickoffTeam].attackX * 26;
    kickoff.y = FIELD.height / 2;
    state.controlled = 3;
    state.phase = 'kickoff';
    state.phaseTime = 0;
  }

  function nearestToBall(teamId, includeKeeper) {
    let best = null;
    let bestDistance = Infinity;
    for (const player of teamPlayers(teamId)) {
      if (player.keeper && includeKeeper !== true) continue;
      const d = distance(player.x, player.y, state.ball.x, state.ball.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = player;
      }
    }
    return best;
  }

  function movePlayer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      player.vx = 0;
      player.vy = 0;
      return;
    }
    const capped = Math.min(speed, d / dt);
    player.vx = (dx / d) * capped;
    player.vy = (dy / d) * capped;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
  }

  function keepInField(player) {
    player.x = clamp(player.x, FIELD.margin - 14, FIELD.width - FIELD.margin + 14);
    player.y = clamp(player.y, FIELD.margin - 14, FIELD.height - FIELD.margin + 14);
  }

  function separatePlayers() {
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  /** The best pass target: a teammate ahead of the carrier, toward goal. */
  function pickPassTarget(carrier) {
    const mates = teamPlayers(carrier.team).filter((player) => player !== carrier && !player.keeper);
    const attack = TEAMS[carrier.team].attackX;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const ahead = (mate.x - carrier.x) * attack;
      const openness = Math.min(
        ...teamPlayers(1 - carrier.team).map((foe) => distance(mate.x, mate.y, foe.x, foe.y)),
      );
      // Prefer a passing lane no opponent stands in: a pass threaded
      // through a crowd is intercepted and comes straight back.
      let blocked = 0;
      for (const foe of teamPlayers(1 - carrier.team)) {
        if (distanceToSegment(foe.x, foe.y, carrier.x, carrier.y, mate.x, mate.y) < 45) blocked += 1;
      }
      const score = ahead * 1.4 + openness - distance(mate.x, mate.y, carrier.x, carrier.y) * 0.4 - blocked * 60;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function distanceToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lengthSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function kickBall(from, tx, ty, speed, events) {
    const dx = tx - from.x;
    const dy = ty - from.y;
    const d = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / d) * speed;
    state.ball.vy = (dy / d) * speed;
    state.ball.owner = null;
    // The kicker cannot catch their own ball for half a second: without
    // this a keeper's pass is recaptured before it reaches a teammate.
    state.ball.lastKicker = from;
    state.ball.kickTime = state.time;
    events.push(EVENT_KICK);
  }

  function doPass(carrier, events) {
    const target = pickPassTarget(carrier);
    if (target === null) return;
    const lead = 0.35;
    kickBall(
      carrier,
      target.x + target.vx * lead,
      target.y + target.vy * lead,
      BALL.passSpeed,
      events,
    );
  }

  function doShoot(carrier, aim, events) {
    const targetX = aim !== null ? aim.x : goalX(carrier.team);
    const targetY = aim !== null ? aim.y : FIELD.height / 2 + (carrier.y - FIELD.height / 2) * 0.3;
    state.shots[carrier.team] += 1;
    kickBall(carrier, targetX, targetY, BALL.shootSpeed, events);
  }

  function keeperThink(keeper, dt, events) {
    // A keeper who catches the ball plays it out to a teammate instead
    // of standing on it for the rest of the match.
    if (state.ball.owner === keeper) {
      keeper.holdTime = (keeper.holdTime ?? 0) + dt;
      // Drift back to the middle of the goal line while holding the ball,
      // so a crowd of opponents cannot pin the keeper in a corner.
      const lineX = keeper.team === 0 ? LEFT_LINE + 6 : RIGHT_LINE - 6;
      movePlayer(keeper, lineX, FIELD.height / 2, 90, dt);
      if (keeper.holdTime > 0.7) {
        keeper.holdTime = 0;
        doPass(keeper, events);
      }
      return null;
    }
    keeper.holdTime = 0;
    const ball = state.ball;
    const lineX = keeper.team === 0 ? LEFT_LINE + 6 : RIGHT_LINE - 6;
    // Smother: an opposing carrier who dribbles right up to the keeper
    // loses the ball. Without this a fast carrier just walks around the
    // keeper and over the line, every attack.
    const carrier = ball.owner;
    if (carrier !== null && carrier.team !== keeper.team
      && distance(keeper.x, keeper.y, carrier.x, carrier.y) < 30) {
      state.ball.owner = keeper;
      return EVENT_SAVE;
    }
    const trackY = clamp(
      FIELD.height / 2 + (ball.y - FIELD.height / 2) * 0.3,
      GOAL_TOP + 12,
      GOAL_BOTTOM - 12,
    );
    // Come off the line to close down a carrier who is nearly in:
    // halfway toward them, so they must shoot before they arrive.
    let targetX = lineX + (keeper.team === 0 ? -4 : 4);
    let targetY = trackY;
    if (carrier !== null && carrier.team !== keeper.team) {
      const distGoal = Math.abs(carrier.x - lineX);
      if (distGoal < 250) targetX = lineX + (carrier.x - lineX) * 0.5;
    }
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const towardMe = keeper.team === 0 ? ball.vx < -50 : ball.vx > 50;
    const shotInFlight = ball.owner === null && ballSpeed > 450 && towardMe;
    // A shot gets a dive, not a stroll: the keeper reacts a beat late
    // and dives at where the ball will cross the line, not where it is
    // now — chasing its current height always arrives too late. A slow
    // ball is caught the easy way, as before. And when the ball is close
    // to the goal the keeper shadows it quickly, so a carrier cannot
    // simply walk around them into the net.
    const ballNear = Math.abs(ball.x - lineX) < 350;
    // Closing down a carrier has to be quicker than the carrier's
    // sprint, or they simply run around the keeper and walk the ball
    // in — the keeper must win that race.
    const closingDown = carrier !== null && carrier.team !== keeper.team
      && Math.abs(carrier.x - lineX) < 250;
    const speed = shotInFlight ? 250 : closingDown ? 340 : ballNear ? 280 : 130;
    const reacted = !shotInFlight || state.time - (ball.kickTime ?? -10) > 0.12;
    if (shotInFlight && ball.vx !== 0) {
      const timeToLine = (lineX - ball.x) / ball.vx;
      if (timeToLine > 0) {
        targetY = clamp(ball.y + ball.vy * timeToLine, GOAL_TOP + 12, GOAL_BOTTOM - 12);
      }
    }
    if (reacted) movePlayer(keeper, targetX, targetY, speed, dt);
    if (ball.owner === null) {
      const catchRadius = ballSpeed > 450 ? 22 : BALL.captureRadius + 6;
      // The kicker cannot catch their own ball for half a second: without
      // this the keeper recaptures the pass they just played out.
      const ownKick = keeper === ball.lastKicker && state.time - (ball.kickTime ?? -10) < 0.5;
      if (!ownKick && distance(keeper.x, keeper.y, ball.x, ball.y) < catchRadius) {
        state.ball.owner = keeper;
        return EVENT_SAVE;
      }
    }
    return null;
  }

  function outfieldThink(player, dt, events) {
    const ball = state.ball;
    const attack = TEAMS[player.team].attackX;
    if (ball.owner === player) {
      // Dribble: carry the ball toward the opposing goal, veering away
      // from the nearest opponent. Close enough, shoot for the far
      // corner — the one away from the carrier's side, which the keeper
      // has furthest to travel to. Keep the carrier's lane on the way
      // in: a wide run is what sets that shot up.
      const goalDist = Math.hypot(goalX(player.team) - player.x, FIELD.height / 2 - player.y);
      if (goalDist < 330) {
        const corner = player.y > FIELD.height / 2 ? GOAL_TOP + 14 : GOAL_BOTTOM - 14;
        doShoot(player, { x: goalX(player.team), y: corner }, events);
        return;
      }
      const foe = nearestToBall(1 - player.team, false);
      let tx = goalX(player.team);
      let ty = FIELD.height / 2 + (player.y - FIELD.height / 2) * 0.7;
      if (foe !== null) {
        const d = distance(player.x, player.y, foe.x, foe.y);
        if (d < 90) {
          ty += player.y < foe.y ? -70 : 70;
          tx = player.x + attack * 60;
        }
      }
      movePlayer(player, tx, ty, PLAYER.walkSpeed, dt);
      return;
    }
    if (ball.owner !== null && ball.owner.team === player.team) {
      // Support run: hold a lane ahead of the carrier.
      const carrier = ball.owner;
      const tx = clamp(carrier.x + attack * 130, FIELD.margin, FIELD.width - FIELD.margin);
      const ty = clamp(player.homeY + (ball.y - FIELD.height / 2) * 0.5, FIELD.margin, FIELD.height - FIELD.margin);
      movePlayer(player, tx, ty, PLAYER.walkSpeed * 0.8, dt);
      return;
    }
    if (ball.owner === null) {
      // Loose ball: the nearest chases it, the rest hold shape.
      const chaser = nearestToBall(player.team, false);
      if (chaser === player) {
        movePlayer(player, ball.x, ball.y, PLAYER.walkSpeed, dt);
      } else {
        movePlayer(player, player.homeX, player.homeY, PLAYER.walkSpeed * 0.7, dt);
      }
      return;
    }
    // Defending: the nearest presses the carrier, the rest fall back.
    // The presser is a touch slower than the carrier, so a dribble can
    // beat the press and the carrier must still be crowded to lose it.
    const presser = nearestToBall(player.team, false);
    if (presser === player) {
      movePlayer(player, ball.owner.x, ball.owner.y, PLAYER.walkSpeed * 0.95, dt);
    } else {
      const tx = player.homeX + (ball.x - FIELD.width / 2) * 0.25;
      const ty = player.homeY + (ball.y - FIELD.height / 2) * 0.35;
      movePlayer(player, tx, ty, PLAYER.walkSpeed * 0.75, dt);
    }
  }

  function updateControlled(input, dt, events) {
    const controlled = players.find((player) => player.team === 0 && player.index === state.controlled);
    if (controlled === undefined || controlled.keeper) return;
    const move = input.move();
    const sprinting = input.heldAction('sprint') && controlled.stamina > 1 && (move.x !== 0 || move.y !== 0);
    const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    controlled.stamina = clamp(
      controlled.stamina + (sprinting ? -PLAYER.staminaDrain : PLAYER.staminaRegen) * dt,
      0,
      PLAYER.staminaMax,
    );
    controlled.x += move.x * speed * dt;
    controlled.y += move.y * speed * dt;
    controlled.vx = move.x * speed;
    controlled.vy = move.y * speed;
    keepInField(controlled);
    if (state.ball.owner === controlled) {
      if (input.pressedAction('pass')) doPass(controlled, events);
      else if (input.pressedAction('shoot')) doShoot(controlled, input.aimPoint(), events);
    }
  }

  function updateBall(dt, events) {
    const ball = state.ball;
    if (ball.owner !== null) {
      const owner = ball.owner;
      const ahead = Math.hypot(owner.vx, owner.vy) > 20
        ? Math.atan2(owner.vy, owner.vx)
        : (TEAMS[owner.team].attackX === 1 ? 0 : Math.PI);
      ball.x = owner.x + Math.cos(ahead) * (PLAYER.radius + BALL.radius - 2);
      ball.y = owner.y + Math.sin(ahead) * (PLAYER.radius + BALL.radius - 2);
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      // A pressing opponent can win it back after crowding the carrier.
      // Crowding is one fact per step, not one per opponent: several
      // opponents nearby must not cancel each other out.
      let pressed = false;
      if (!owner.keeper) {
        for (const foe of teamPlayers(1 - owner.team)) {
          if (foe.keeper) continue;
          if (distance(foe.x, foe.y, owner.x, owner.y) < PLAYER.radius * 2 + 2) {
            pressed = true;
            break;
          }
        }
      }
      if (pressed) {
        owner.pressTime += dt;
        if (owner.pressTime > 0.8) {
          owner.pressTime = 0;
          ball.owner = null;
          // A real deflection, not a nudge: the ball must travel far
          // enough that the pressing side can actually take it.
          const attack = TEAMS[1 - owner.team].attackX;
          const angle = (attack === 1 ? 0 : Math.PI) + (random.next() - 0.5) * 1.2;
          ball.vx = Math.cos(angle) * 300;
          ball.vy = Math.sin(angle) * 300;
          ball.lastKicker = owner;
          ball.kickTime = state.time;
          events.push(EVENT_TACKLE);
        }
      } else {
        owner.pressTime = Math.max(0, owner.pressTime - dt);
      }
      // A carrier who walks the ball over the line scores: the goal check
      // belongs here too, not only on a loose ball. The line itself is
      // the goal: a steep shot is still in the mouth at the line even
      // when it would leave it a step past the net's depth.
      if (ball.x < LEFT_LINE && ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) {
        return goalScored(1, events);
      }
      if (ball.x > RIGHT_LINE && ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) {
        return goalScored(0, events);
      }
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= BALL.friction;
    ball.vy *= BALL.friction;
    if (Math.hypot(ball.vx, ball.vy) < 12) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Walls bounce, except the goal mouths.
    const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
    if (!inMouth) {
      if (ball.x - BALL.radius < LEFT_LINE) {
        ball.x = LEFT_LINE + BALL.radius;
        ball.vx = Math.abs(ball.vx);
        events.push('bounce');
      }
      if (ball.x + BALL.radius > RIGHT_LINE) {
        ball.x = RIGHT_LINE - BALL.radius;
        ball.vx = -Math.abs(ball.vx);
        events.push('bounce');
      }
    }
    if (ball.y - BALL.radius < FIELD.margin) {
      ball.y = FIELD.margin + BALL.radius;
      ball.vy = Math.abs(ball.vy);
      events.push('bounce');
    }
    if (ball.y + BALL.radius > FIELD.height - FIELD.margin) {
      ball.y = FIELD.height - FIELD.margin - BALL.radius;
      ball.vy = -Math.abs(ball.vy);
      events.push('bounce');
    }
    // Goals: the line itself decides, for the same reason as above.
    if (ball.x < LEFT_LINE && inMouth) return goalScored(1, events);
    if (ball.x > RIGHT_LINE && inMouth) return goalScored(0, events);
    // A loose ball is caught by the nearest player who reaches it. The
    // player who just kicked it cannot catch it for half a second.
    // A fast ball is too quick to catch, but a player in its path can
    // still block it: it ricochets off them and loses most of its pace,
    // so it can be collected. Without this a hard shot that misses the
    // goal rolls the whole length of the field, outrunning everyone.
    if (Math.hypot(ball.vx, ball.vy) >= 340) {
      for (const player of players) {
        if (player === ball.lastKicker && state.time - (ball.kickTime ?? -10) < 0.3) continue;
        const dist = distance(player.x, player.y, ball.x, ball.y);
        if (dist < BALL.radius + 13 && dist > 0.01) {
          const nx = (ball.x - player.x) / dist;
          const ny = (ball.y - player.y) / dist;
          const dot = ball.vx * nx + ball.vy * ny;
          ball.vx = (ball.vx - 2 * dot * nx) * 0.4;
          ball.vy = (ball.vy - 2 * dot * ny) * 0.4;
          ball.lastKicker = player;
          ball.kickTime = state.time;
          events.push('block');
          break;
        }
      }
    }
    if (Math.hypot(ball.vx, ball.vy) < 340) {
      for (const player of players) {
        if (player === ball.lastKicker && state.time - (ball.kickTime ?? -10) < 0.5) continue;
        if (distance(player.x, player.y, ball.x, ball.y) < BALL.captureRadius) {
          ball.owner = player;
          ball.vx = 0;
          ball.vy = 0;
          break;
        }
      }
    }
  }

  function goalScored(teamId, events) {
    state.score[teamId] += 1;
    state.goalTeam = teamId;
    state.goalScorer = state.ball.owner;
    state.phase = 'goal';
    state.phaseTime = 0;
    state.crowdExcite = 1;
    state.ball.owner = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    events.push(EVENT_GOAL);
  }

  function switchControl() {
    // The human always drives the red outfield player nearest the ball.
    const best = nearestToBall(0, false);
    if (best !== null) state.controlled = best.index;
  }

  resetPositions(0);

  return {
    state,
    reset() {
      state.score = [0, 0];
      state.clock = MATCH_SECONDS;
      state.goalTeam = null;
      state.crowdExcite = 0;
      state.time = 0;
      resetPositions(0);
    },
    /**
     * Advance the match one fixed step. `input` is the human's input
     * (ignored on the blue side: blue is always AI). Returns the events
     * that happened this step, for sounds and banners.
     */
    step(dt, input) {
      const events = [];
      state.time += dt;
      state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.35);
      if (state.phase === 'fulltime') return events;
      if (state.phase === 'goal') {
        state.phaseTime += dt;
        // The ball rests in the net while the crowd celebrates; it must not
        // be re-checked for a goal while it sits past the line.
        if (state.phaseTime > 2.4) {
          resetPositions(state.goalTeam === 0 ? 1 : 0);
          state.phase = 'play';
        }
        return events;
      }
      if (state.phase === 'kickoff') {
        state.phaseTime += dt;
        if (state.phaseTime > 0.9) state.phase = 'play';
        return events;
      }
      state.clock = Math.max(0, state.clock - dt);
      for (const player of players) {
        player.cooldown = Math.max(0, player.cooldown - dt);
      }
      updateControlled(input, dt, events);
      for (const player of players) {
        if (player.team === 0 && player.index === state.controlled) continue;
        if (player.keeper) {
          const saved = keeperThink(player, dt, events);
          if (saved !== null) events.push(saved);
        } else {
          outfieldThink(player, dt, events);
        }
        keepInField(player);
      }
      separatePlayers();
      updateBall(dt, events);
      switchControl();
      if (state.clock <= 0) {
        state.phase = 'fulltime';
        state.phaseTime = 0;
        events.push(EVENT_FULLTIME);
      }
      return events;
    },
  };
}
