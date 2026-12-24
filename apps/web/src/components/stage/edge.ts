export type Edge = { t: number; seed: number };

const TAU = Math.PI * 2;

export function edgeY(x: number, { t, seed }: Edge, height: number, sway: number) {
  if (t >= 1) return -1e4;
  if (t <= 0) return 1e4;
  const u = x / height;
  const wave =
    0.5 * Math.sin(u * 4.6 + seed + t * 2.6) +
    0.32 * Math.sin(u * 9.1 - t * 3.4 + seed * 2.3) +
    0.18 * Math.sin(u * 17 + t * 5 + seed * 4.1);
  return height * (1 - t) + wave * sway * height * Math.sin(t * Math.PI);
}

export const edgeSource = `
float edgeY(float x, vec2 e, float height, float sway) {
  if (e.x >= 1.0) return -1e4;
  if (e.x <= 0.0) return 1e4;
  float u = x / height;
  float wave = 0.5 * sin(u * 4.6 + e.y + e.x * 2.6)
    + 0.32 * sin(u * 9.1 - e.x * 3.4 + e.y * 2.3)
    + 0.18 * sin(u * 17.0 + e.x * 5.0 + e.y * 4.1);
  return height * (1.0 - e.x) + wave * sway * height * sin(e.x * 3.14159265);
}
`;

const STEPS = 28;

const trace = (edge: Edge, width: number, height: number, sway: number) =>
  Array.from({ length: STEPS + 1 }, (_, i) => {
    const x = (i / STEPS) * width;
    return `${x.toFixed(1)}px ${edgeY(x, edge, height, sway).toFixed(1)}px`;
  }).join(",");

export function clipBelow(edge: Edge, width: number, height: number, sway: number) {
  if (edge.t >= 1) return "none";
  if (edge.t <= 0) return "inset(100%)";
  return `polygon(${trace(edge, width, height, sway)},${width}px 200%,0 200%)`;
}

export function clipAbove(edge: Edge, width: number, height: number, sway: number) {
  if (edge.t >= 1) return "inset(100%)";
  if (edge.t <= 0) return "none";
  return `polygon(${trace(edge, width, height, sway)},${width}px -100%,0 -100%)`;
}

export const seedOf = (index: number) => (index * 2.399963) % TAU;
