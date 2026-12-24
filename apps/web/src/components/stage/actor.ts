import type { SceneKey } from "@/lib/scenes";

import { ACT_FRAMES, PITCHES, YAWS, TOY_STEP } from "./assets";
import { SHOTS } from "./shaders";

export type Shot = {
  cell: [col: number, row: number];
  turn: number;
  from: number;
  to: number;
  weight: number;
  act: boolean;
};

export function spin(turn: number, from: number, to: number) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [cf, sf, ct, st] = [Math.cos(from), Math.sin(from), Math.cos(to), Math.sin(to)];
  return [
    c,
    -st * s,
    -ct * s,
    s * sf,
    ct * cf + st * c * sf,
    -st * cf + ct * c * sf,
    s * cf,
    -ct * sf + st * c * cf,
    st * sf + ct * c * cf,
  ];
}

export const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

const sharpen = (part: number) => {
  const t = clamp((part - 0.3) / 0.4, 0, 1);
  return t * t * (3 - 2 * t);
};

function between(table: readonly number[], value: number) {
  const down = table[0]! > table[table.length - 1]!;
  let i = 0;
  while (i < table.length - 2 && (down ? value < table[i + 1]! : value > table[i + 1]!)) i++;
  const part = clamp((value - table[i]!) / (table[i + 1]! - table[i]!), 0, 1);
  const mix = sharpen(part);
  return [
    { index: i, weight: 1 - mix },
    { index: i + 1, weight: mix },
  ];
}

const GECKO_COLUMNS = 9;
const TOY_YAWS = Array.from({ length: 9 }, (_, i) => (i - 4) * TOY_STEP);

export function geckoShots(yaw: number, pitch: number): Shot[] {
  return between(PITCHES, pitch).flatMap((row) =>
    between(YAWS, yaw).map((col) => ({
      cell: [col.index % GECKO_COLUMNS, row.index],
      turn: yaw - YAWS[col.index]!,
      from: PITCHES[row.index]!,
      to: pitch,
      weight: row.weight * col.weight,
      act: false,
    })),
  );
}

export function toyShots(
  yaw: number,
  from: number,
  tilt: number,
  act: number,
  moves: boolean,
  melts: boolean,
): Shot[] {
  const to = from + tilt;
  if (act > 0 && act < 1 && moves) {
    const exact = act * (ACT_FRAMES + 1);
    const at = melts ? exact : Math.round(exact);
    const low = Math.min(ACT_FRAMES, Math.floor(at));
    return [low, low + 1].map((frame, i) => {
      const weight = i ? at - low : 1 - at + low;
      const shot = { turn: yaw, from, to, weight };
      if (frame === 0) return { ...shot, cell: [1, 2], act: false };
      if (frame > ACT_FRAMES) return { ...shot, cell: [4, 0], act: false };
      return { ...shot, cell: [(frame - 1) % 5, Math.floor((frame - 1) / 5)], act: true };
    });
  }
  return between(TOY_YAWS, yaw).map(({ index, weight }) => {
    const cell = act > 0.5 ? index : index + 9;
    return {
      cell: [cell % 6, Math.floor(cell / 6)],
      turn: yaw - TOY_YAWS[index]!,
      from,
      to,
      weight,
      act: false,
    };
  });
}

export function packShots(shots: Shot[]) {
  const weights = Array.from({ length: SHOTS }, () => 0);
  const turns = Array.from({ length: SHOTS * 9 }, () => 0);
  const cells = Array.from({ length: SHOTS * 4 }, () => 0);
  shots.slice(0, SHOTS).forEach((shot, i) => {
    weights[i] = shot.weight;
    turns.splice(i * 9, 9, ...spin(shot.turn, shot.from, shot.to));
    cells.splice(i * 4, 4, shot.cell[0], shot.cell[1], 0, shot.act ? 1 : 0);
  });
  return { weights, turns, cells };
}

export const lens: Record<SceneKey, [pitch: number, span: number]> = {
  gecko: [0, 200],
  car: [-0.16, 200],
  brace: [0, 150],
  note: [-0.06, 212],
  mask: [-0.02, 168],
  drawer: [-0.3, 216],
  island: [-0.55, 200],
};

export type Feet = [down: number, wide: number, dark: number];
export const feet: Record<SceneKey, Feet> = {
  gecko: [0.4, 0.3, 0.5],
  car: [0.42, 0.42, 0.6],
  brace: [0.41, 0.24, 0.5],
  note: [0.47, 0.3, 0.4],
  mask: [0.43, 0.2, 0.4],
  drawer: [0.42, 0.34, 0.55],
  island: [0.4, 0.4, 0.55],
};

export type Body = {
  act: number;
  goal: number;
  lift: number;
  fall: number;
  squash: number;
  bounce: number;
  shear: number;
  sway: number;
  yaw: number;
  drag: number;
  press: number;
  pressGoal: number;
  pressAt: [number, number];
};

export const createBody = (): Body => ({
  act: 0,
  goal: 0,
  lift: 0,
  fall: 0,
  squash: 0,
  bounce: 0,
  shear: 0,
  sway: 0,
  yaw: 0,
  drag: 0,
  press: 0,
  pressGoal: 0,
  pressAt: [0, 0],
});

const ACT_SECONDS = 0.85;
const DROP = 9.5;

export function stepBody(body: Body, look: number, held: boolean, dt: number) {
  if (body.lift < 0 || body.fall < 0) {
    body.fall += DROP * dt;
    body.lift += body.fall * dt;
    if (body.lift >= 0) {
      body.lift = 0;
      body.bounce -= body.fall * 1.15;
      body.fall = body.fall > 1.4 ? -body.fall * 0.3 : 0;
      body.goal = 1;
    }
  }
  const turning = body.act !== body.goal;
  const wanted = turning ? 0 : look + body.drag;
  body.yaw += (wanted - body.yaw) * (1 - Math.exp(-dt / (turning ? 0.05 : 0.085)));
  if (turning && Math.abs(body.yaw) < 0.1) {
    const step = dt / ACT_SECONDS;
    body.act =
      body.goal > body.act
        ? Math.min(body.goal, body.act + step)
        : Math.max(body.goal, body.act - step);
    if (body.act === body.goal) body.bounce += 0.9;
  }
  if (!held) body.drag *= Math.exp(-dt / 0.35);
  const parts = Math.max(1, Math.round(dt / 0.004));
  const h = dt / parts;
  for (let i = 0; i < parts; i++) {
    body.bounce += (-330 * body.squash - 12 * body.bounce) * h;
    body.squash = clamp(body.squash + body.bounce * h, -0.3, 0.3);
    body.sway += (-210 * body.shear - 8 * body.sway) * h;
    body.shear = clamp(body.shear + body.sway * h, -0.22, 0.22);
  }
  body.press += (body.pressGoal - body.press) * (1 - Math.exp(-dt / 0.06));
  return (
    body.lift < 0 ||
    body.fall < 0 ||
    turning ||
    Math.abs(wanted - body.yaw) > 0.002 ||
    Math.abs(body.drag) > 0.004 ||
    Math.abs(body.squash) + Math.abs(body.bounce) * 0.05 > 0.001 ||
    Math.abs(body.shear) + Math.abs(body.sway) * 0.05 > 0.001 ||
    Math.abs(body.pressGoal - body.press) > 0.01
  );
}
