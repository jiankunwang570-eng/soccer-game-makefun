// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays
// the real match forward from a fresh world for a fixed stretch, steered
// by a simple autopilot for the red side (blue is always AI), so every
// frame is what a short game really looks like and the same seed always
// gives the same frame. The pilot chases a loose ball, dribbles at the
// goal, passes when crowded and shoots when it is close enough.
import { FIELD, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { ACTION_PASS, ACTION_SHOOT, ACTION_SPRINT } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 24;
const SCENE_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 400;
const SHOOT_RANGE = 330;

/** The pilot's orders for one step, from the world as it stands. */
function pilotOrders(state) {
  const ball = state.ball;
  const controlled = state.players.find((p) => p.team === 0 && p.index === state.controlled);
  if (controlled === undefined) return { x: 0, y: 0, actions: [], aim: null };
  const goalX = FIELD.width - FIELD.margin;
  const goalY = FIELD.height / 2;
  if (ball.owner === controlled) {
    // Attack down a lane, not straight at the middle: a wide run sets
    // up a far-corner shot, which is what beats a keeper. The lane is
    // the side the carrier is already on.
    const laneY = goalY + (controlled.y > goalY ? 80 : -80);
    const distGoal = Math.hypot(goalX - controlled.x, laneY - controlled.y);
    const nearestFoe = Math.min(
      ...state.players.filter((p) => p.team === 1).map((p) => Math.hypot(p.x - controlled.x, p.y - controlled.y)),
    );
    if (distGoal < SHOOT_RANGE) {
      return { x: 0, y: 0, actions: [ACTION_SHOOT], aim: { x: goalX, y: goalY + (controlled.y > goalY ? -62 : 62) } };
    }
    if (nearestFoe < 55) return { x: 0, y: 0, actions: [ACTION_PASS], aim: null };
    const dx = goalX - controlled.x;
    const dy = laneY - controlled.y;
    const length = Math.hypot(dx, dy) || 1;
    // Sprint in space, walk when a defender is close: a human would.
    const sprint = nearestFoe > 130 ? [ACTION_SPRINT] : [];
    return { x: dx / length, y: dy / length, actions: sprint, aim: null };
  }
  if (ball.owner !== null && ball.owner.team === 0) {
    return { x: 0, y: 0, actions: [], aim: null };
  }
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const length = Math.hypot(dx, dy) || 1;
  const chase = length > 200 ? [ACTION_SPRINT] : [];
  return { x: dx / length, y: dy / length, actions: chase, aim: null };
}

function runSteps(world, input, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const orders = pilotOrders(world.state);
    input.set(orders, orders.actions, orders.aim);
    const events = world.step(STEP, input);
    input.endFrame();
    if (until !== undefined && events.includes(until)) return true;
  }
  return false;
}

/**
 * Stage the named scene and return the screen to draw over it and the
 * best score to show. Any other name stages the title screen.
 */
export function stageShot(name, world, input) {
  world.reset();
  if (name === 'goal') {
    const scored = runSteps(world, input, SCENE_LIMIT_SECONDS, EVENT_GOAL);
    if (!scored) {
      // A goalless run still shows a real attack building.
      return { screen: SCREEN_PLAY, best: 0 };
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'play') {
    runSteps(world, input, PLAY_SECONDS);
    // Capture open play, not a goal celebration: if the run ended in a
    // goal or kickoff phase, step on until the match is flowing again.
    for (let extra = 0; extra < Math.floor(10 / STEP) && world.state.phase !== 'play'; extra += 1) {
      const orders = pilotOrders(world.state);
      input.set(orders, orders.actions, orders.aim);
      world.step(STEP, input);
      input.endFrame();
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    runSteps(world, input, END_LIMIT_SECONDS, EVENT_FULLTIME);
    return { screen: SCREEN_OVER, best: world.state.score[0] };
  }
  // The title shot is a fresh kickoff: no steps run, so the clock still
  // reads 2:00 and both teams stand in formation.
  return { screen: SCREEN_TITLE, best: 0 };
}
