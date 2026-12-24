import { expect, test } from "vite-plus/test";

import { spin } from "./actor";
import { clipAbove, clipBelow, edgeY } from "./edge";
import { bodyAt, createPile, isStill, stepPile } from "./pile";

test("the pour starts under the screen and ends above it", () => {
  for (let x = 0; x <= 1400; x += 100) {
    expect(edgeY(x, { t: 0.001, seed: 1 }, 800, 0.09)).toBeGreaterThan(790);
    expect(edgeY(x, { t: 0.999, seed: 1 }, 800, 0.09)).toBeLessThan(10);
  }
  expect(clipBelow({ t: 0, seed: 1 }, 1400, 800, 0.09)).toBe("inset(100%)");
  expect(clipBelow({ t: 1, seed: 1 }, 1400, 800, 0.09)).toBe("none");
  expect(clipAbove({ t: 0, seed: 1 }, 1400, 800, 0.09)).toBe("none");
  expect(clipAbove({ t: 1, seed: 1 }, 1400, 800, 0.09)).toBe("inset(100%)");
});

test("a toy turns right and looks up", () => {
  const right = spin(0.3, 0, 0);
  const up = spin(0, 0, 0.3);
  expect(right[6]).toBeCloseTo(Math.sin(0.3));
  expect(up[7]).toBeCloseTo(Math.sin(0.3));
  expect(spin(0, -0.4, -0.4).map((n) => Math.round(n * 1e6) / 1e6 + 0)).toEqual([
    1, 0, 0, 0, 1, 0, 0, 0, 1,
  ]);
});

test.each([
  [390, 844],
  [1440, 900],
  [2560, 1300],
  [844, 390],
  [360, 640],
])("the pile settles inside a %i by %i screen without overlaps", (width, height) => {
  const free = height * 0.55;
  const pile = createPile(7, width, height, free);
  let frames = 0;
  while (frames < 900 && !(frames > 60 && isStill(pile))) {
    stepPile(pile, 1 / 60, null);
    frames++;
  }
  expect(frames).toBeLessThan(900);
  expect(Math.min(...pile.bodies.map((body) => body.y))).toBeGreaterThan(
    height - free - pile.radius * 0.5,
  );
  for (const a of pile.bodies) {
    expect(a.x).toBeGreaterThanOrEqual(pile.radius - 1);
    expect(a.x).toBeLessThanOrEqual(width - pile.radius + 1);
    expect(a.y).toBeLessThanOrEqual(height - pile.radius + 1);
    for (const b of pile.bodies)
      if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(pile.radius * 2 * 0.95);
    expect(bodyAt(pile, a.x, a.y)).toBe(a);
  }
});

test("a held toy follows the finger", () => {
  const pile = createPile(7, 1440, 900, 560, true);
  const body = pile.bodies[2]!;
  for (let i = 0; i < 90; i++) stepPile(pile, 1 / 60, { body, x: 700, y: 200 });
  expect(Math.hypot(body.x - 700, body.y - 200)).toBeLessThan(12);
});
