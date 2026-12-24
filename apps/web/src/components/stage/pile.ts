export type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  squash: number;
  bounce: number;
  moved: number;
};
export type Pile = {
  bodies: Body[];
  radius: number;
  width: number;
  height: number;
  age: number;
};
export type Grip = { body: Body; x: number; y: number };

const GRAVITY = 2600;
const RESTITUTION = 0.32;
const FRICTION = 0.35;
const STEP = 1 / 240;
const MARGIN = 1.16;
const CALMING = 0.012;

function radiusFor(count: number, width: number, free: number) {
  for (let radius = 165; radius > 24; radius -= 3) {
    const row = Math.max(1, Math.floor((width - radius * 0.4) / (radius * 2.1)));
    if (Math.ceil(count / row) * radius * 2.05 <= free) return radius;
  }
  return 24;
}

export function createPile(
  count: number,
  width: number,
  height: number,
  free: number,
  settled = false,
): Pile {
  const radius = radiusFor(count, width, free);
  const bodies = Array.from({ length: count }, (_, i) => ({
    x: radius + (width - radius * 2) * (0.12 + 0.76 * ((0.3 + i * 0.382) % 1)),
    y: -radius * (1.6 + i * 1.9),
    vx: ((i % 3) - 1) * 60,
    vy: 0,
    angle: ((i * 0.37) % 1) * 1.2 - 0.6,
    spin: 0,
    squash: 0,
    bounce: 0,
    moved: 99,
  }));
  const pile = { bodies, radius, width, height, age: 0 };
  if (settled) for (let i = 0; i < 900; i++) stepPile(pile, 1 / 60, null);
  return pile;
}

function hit(body: Body, speed: number) {
  if (speed > 160) body.bounce -= Math.min(6, speed / 260);
}

function rub(body: Body, nx: number, ny: number, push: number, { radius, age }: Pile) {
  const slide = body.vx * -ny + body.vy * nx - body.spin * radius;
  const pull = Math.max(-push * FRICTION, Math.min(push * FRICTION, slide / 3));
  body.vx += ny * pull;
  body.vy -= nx * pull;
  body.spin += (pull * 2) / radius;
  const keep = 1 - CALMING * (1 + Math.max(0, age - 1.5) * 2);
  body.vx *= keep;
  body.vy *= keep;
  body.spin *= keep;
}

export function stepPile(pile: Pile, seconds: number, grip: Grip | null) {
  const { bodies, radius, width, height } = pile;
  pile.age = grip ? 0 : Math.min(8, pile.age + seconds);
  const steps = Math.max(1, Math.round(seconds / STEP));
  const dt = seconds / steps;
  const before = bodies.map(({ x, y }) => [x, y] as const);
  for (let n = 0; n < steps; n++) {
    const start = bodies.map(({ x, y }) => [x, y] as const);
    for (const body of bodies) {
      if (grip?.body === body) {
        body.vx = (grip.x - body.x) * 14;
        body.vy = (grip.y - body.y) * 14;
      } else body.vy += GRAVITY * dt;
      body.vx *= 1 - 0.25 * dt;
      body.spin *= 1 - 1.4 * dt;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.angle += body.spin * dt;
      body.bounce += (-420 * body.squash - 17 * body.bounce) * dt;
      body.squash += body.bounce * dt;
    }
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]!;
        const b = bodies[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const gap = Math.hypot(dx, dy) || 0.001;
        const over = radius * 2 - gap;
        if (over <= 0) continue;
        const nx = dx / gap;
        const ny = dy / gap;
        a.x -= nx * over * 0.2;
        a.y -= ny * over * 0.2;
        b.x += nx * over * 0.2;
        b.y += ny * over * 0.2;
        const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (closing <= 0) continue;
        const push = (closing * (1 + (closing > 60 ? RESTITUTION : 0))) / 2;
        a.vx -= nx * push;
        a.vy -= ny * push;
        b.vx += nx * push;
        b.vy += ny * push;
        rub(a, -nx, -ny, push, pile);
        rub(b, nx, ny, push, pile);
        hit(a, closing);
        hit(b, closing);
      }
    for (const body of bodies) {
      const walls: [number, number, number][] = [
        [0, -1, body.y + radius - height],
        [1, 0, radius * MARGIN - body.x],
        [-1, 0, body.x + radius * MARGIN - width],
      ];
      for (const [nx, ny, over] of walls) {
        if (over <= 0) continue;
        body.x += nx * over;
        body.y += ny * over;
        const speed = -(body.vx * nx + body.vy * ny);
        if (speed <= 0) continue;
        const push = speed * (1 + (speed > 60 ? RESTITUTION : 0));
        body.vx += nx * push;
        body.vy += ny * push;
        rub(body, nx, ny, push, pile);
        hit(body, speed);
      }
    }
    bodies.forEach((body, i) => {
      const [x, y] = start[i]!;
      const speed = Math.hypot(body.vx, body.vy);
      const real = Math.hypot(body.x - x, body.y - y) / dt;
      if (speed > 80 || real >= speed) return;
      body.vx *= real / speed;
      body.vy *= real / speed;
    });
  }
  bodies.forEach((body, i) => {
    const [x, y] = before[i]!;
    body.moved = Math.hypot(body.x - x, body.y - y) / seconds;
  });
}

export const isStill = ({ bodies }: Pile) =>
  bodies.every((b) => b.moved < 6 && Math.abs(b.spin) < 0.12 && Math.abs(b.bounce) < 0.05);

export const bodyAt = ({ bodies, radius }: Pile, x: number, y: number) =>
  bodies.findLast((b) => Math.hypot(b.x - x, b.y - y) < radius * 1.1) ?? null;
