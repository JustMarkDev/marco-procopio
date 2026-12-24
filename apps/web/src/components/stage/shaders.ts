import { edgeSource } from "./edge";

export const SWAY = 0.085;
export const BLOBS = 7;
export const SHOTS = 4;

export const grainSource = `
out vec4 color;
float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 17.3);
}
float noise(vec2 p, float wrap) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(mod(i, wrap)), b = hash(mod(i + vec2(1.0, 0.0), wrap));
  float c = hash(mod(i + vec2(0.0, 1.0), wrap)), d = hash(mod(i + 1.0, wrap));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
void main() {
  vec2 p = gl_FragCoord.xy / 512.0;
  float broad = noise(p * 4.0, 4.0) * 0.6 + noise(p * 9.0 + 3.0, 9.0) * 0.4;
  float fine = noise(p * 32.0, 32.0) * 0.6 + noise(p * 64.0, 64.0) * 0.4;
  float prints = 0.0;
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    vec2 c = vec2(hash(vec2(n, 3.0)), hash(vec2(n, 7.0)));
    vec2 d = fract(p - c + 0.5) - 0.5;
    float turn = n * 1.7;
    d = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * d;
    float r = length(d * vec2(1.45, 1.0));
    vec2 w = vec2(noise(p * 11.0, 11.0), noise(p * 11.0 + 5.0, 11.0)) - 0.5;
    float ridge = length((d + vec2(0.0, 0.045)) * vec2(1.9, 0.8) + w * 0.03);
    float lines = 0.5 + 0.5 * sin(ridge * 560.0);
    float worn = smoothstep(0.1, 0.05, r + w.x * 0.05) * (0.45 + 0.55 * noise(p * 23.0, 23.0));
    prints = max(prints, lines * worn);
  }
  color = vec4(broad, fine, prints, 1.0);
}
`;

export const touchSource = `
uniform sampler2D uBefore;
uniform vec2 uCells, uSize, uFrom, uTo, uPush;
uniform vec3 uFade;
uniform float uRadius, uPress;
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy / uCells;
  vec4 now = texture(uBefore, uv);
  now.r = max(0.0, now.r * uFade.x - uFade.z);
  now.gb *= uFade.y;
  if (uPress > 0.0) {
    vec2 p = uv * uSize, along = uTo - uFrom;
    float t = clamp(dot(p - uFrom, along) / max(dot(along, along), 0.001), 0.0, 1.0);
    float near = exp(-pow(length(p - uFrom - along * t) / uRadius, 2.0) * 2.2);
    now.r = max(now.r, near * uPress);
    now.gb = clamp(now.gb + uPush * near, -46.0, 46.0);
  }
  color = now;
}
`;

export const blurSource = `
uniform sampler2D uSource;
uniform vec2 uCells, uStep;
uniform vec3 uWidths;
uniform float uFirst;
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy / uCells;
  vec3 sum = vec3(0.0), total = vec3(0.0);
  for (int i = -60; i <= 60; i++) {
    float x = float(i) / 60.0 * 2.6;
    float w = exp(-0.5 * x * x);
    vec3 a = texture(uSource, uv + uStep * uWidths.x * x).rgb;
    vec3 b = texture(uSource, uv + uStep * uWidths.y * x).rgb;
    vec3 c = texture(uSource, uv + uStep * uWidths.z * x).rgb;
    sum += w * (uFirst > 0.5 ? vec3(a.r, b.r, c.r) : vec3(a.r, b.g, c.b));
    total += w;
  }
  color = vec4(sum / total, 1.0);
}
`;

export const pillowSource = `
uniform sampler2D uMask, uBlur;
uniform vec2 uCells;
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy / uCells;
  vec2 mask = texture(uMask, uv).rg;
  vec3 blur = texture(uBlur, uv).rgb;
  vec3 inside = clamp(blur * 2.0 - 1.0, 0.0, 1.0);
  float high = sqrt(dot(inside, vec3(0.3, 0.35, 0.35)) + 0.0004) - 0.02;
  high *= sqrt(clamp((blur.r * 2.0 - 1.0) * 1.5, 0.0, 1.0));
  color = vec4(max(high, 0.0), mask.r, mask.r > 0.02 ? mask.g / mask.r : 0.0, blur.b);
}
`;

export const sceneSource = `
uniform vec2 uPixels, uSize, uLamp, uOwn, uNext;
uniform vec3 uBack, uType;
uniform vec4 uTitle, uGlow;
uniform vec4 uBlobs[${BLOBS}];
uniform float uGrow, uPuff, uTime;
uniform sampler2D uLetters, uTouch, uGrain;
out vec4 color;
${edgeSource}
vec4 letters(vec2 p) {
  vec2 uv = (p - uTitle.xy) / uTitle.zw;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec4(0.0);
  return texture(uLetters, uv);
}
float swell(float place) {
  float t = uGrow - place * 0.5;
  return t <= 0.0 ? 0.0 : 1.0 - exp(-5.2 * t) * cos(11.0 * t);
}
float high(vec2 p) {
  vec4 finger = texture(uTouch, p / uSize);
  float dent = smoothstep(0.0, 1.0, finger.r);
  float rim = smoothstep(0.03, 0.22, finger.r) * smoothstep(0.55, 0.22, finger.r);
  vec4 type = letters(p - finger.gb);
  vec3 grain = texture(uGrain, p / 620.0).rgb;
  float h = grain.r * 7.0 + grain.g * 0.5 + grain.b * 0.3;
  h += type.r * uPuff * swell(type.b) * (1.0 - 0.6 * dent);
  h += rim * 4.5 - dent * 15.0;
  float inside = p.y - edgeY(p.x, uOwn, uSize.y, ${SWAY});
  if (inside < 30.0) {
    float b = 1.0 - clamp(inside / 30.0, 0.0, 1.0);
    h += 22.0 * sqrt(max(0.0, 1.0 - b * b)) - 22.0;
  }
  return h;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uPixels.y - gl_FragCoord.y) * uSize / uPixels;
  float own = p.y - edgeY(p.x, uOwn, uSize.y, ${SWAY});
  if (own < -1.0) discard;
  float heat = uGlow.w;
  if (heat > 0.0) {
    float above = smoothstep(uGlow.z * 1.7, 0.0, distance(p, uGlow.xy - vec2(0.0, uGlow.z * 0.7)));
    p.x += sin(p.y * 0.055 + uTime * 4.2) * above * heat * 2.4;
  }
  vec2 e = vec2(1.6, 0.0);
  float hx = high(p + e.xy) - high(p - e.xy);
  float hy = high(p + e.yx) - high(p - e.yx);
  vec3 n = normalize(vec3(-hx, -hy, 3.2));
  vec4 finger = texture(uTouch, p / uSize);
  vec4 type = letters(p - finger.gb);
  float up = clamp(swell(type.b), 0.0, 1.2);
  float grown = clamp(uGrow * 1.6, 0.0, 1.0);
  float shade = letters(p - vec2(0.05, 0.12) * uPuff).a * (1.0 - type.g) * grown;
  float dark = shade * 0.42;
  for (int i = 0; i < ${BLOBS}; i++) {
    vec4 blob = uBlobs[i];
    if (blob.w <= 0.0) continue;
    vec2 d = (p - blob.xy) / vec2(blob.z, blob.z * 0.2);
    dark += blob.w * exp(-dot(d, d) * 1.7);
  }
  float under = edgeY(p.x, uNext, uSize.y, ${SWAY}) - p.y;
  dark += 0.45 * exp(-max(under, 0.0) / 34.0);

  vec3 base = mix(uBack, uType, type.g);
  vec3 key = normalize(vec3(-0.42, -0.62, 0.78));
  float lit = dot(n, key) / key.z;
  vec3 lamp = vec3(uLamp - p, 300.0);
  float close = exp(-dot(lamp.xy, lamp.xy) / (uSize.y * uSize.y * 0.16));
  float glance = dot(n, normalize(lamp)) - n.z * 0.7;
  float light = clamp(mix(1.0, lit, 0.62), 0.0, 1.6) + close * (0.05 + 0.3 * clamp(glance, -0.3, 0.6));
  light *= 1.0 - clamp(dark, 0.0, 0.62);
  vec3 low = base * mix(base, vec3(1.0), 0.32);
  vec3 col = light < 1.0 ? mix(low * 0.62, base, light) : base + (1.0 - base) * (light - 1.0) * 0.55;
  vec3 halfway = normalize(key + vec3(0.0, 0.0, 1.0));
  float gloss = pow(max(dot(n, halfway), 0.0), 46.0);
  gloss = max(0.0, gloss - pow(halfway.z, 46.0) * 1.6);
  vec3 toLamp = normalize(normalize(lamp) + vec3(0.0, 0.0, 1.0));
  float spark = pow(max(dot(n, toLamp), 0.0), 70.0) * close * (1.0 - smoothstep(0.985, 1.0, n.z));
  col += gloss * mix(0.16, 0.6 * up, type.g) + spark * mix(0.1, 0.28, type.g);
  if (heat > 0.0) {
    vec2 d = (p - uGlow.xy) / uGlow.z;
    float r = length(d);
    float halo = exp(-max(r - 0.9, 0.0) * 2.1) * heat;
    float facing = 1.0 + 1.6 * dot(n.xy, normalize(uGlow.xy - p));
    vec3 fire = mix(vec3(0.9, 0.04, 0.5), vec3(1.0, 0.45, 0.06), smoothstep(0.1, 0.75, halo));
    col = mix(col, fire, clamp(halo * facing * 0.72, 0.0, 0.94) * (1.0 - type.g * 0.55));
  }
  color = vec4(col, 1.0) * smoothstep(-0.8, 0.8, own);
}
`;

export const toyVertex = `#version 300 es
uniform vec2 uSize, uAt, uTurn, uSquash;
uniform float uSide, uShear;
out vec2 vSpot, vScreen;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) - 0.5;
  vSpot = c;
  vec2 q = vec2(c.x * uSquash.x + uShear * (c.y + 0.5), (c.y + 0.5) * uSquash.y - 0.5) * uSide;
  vec2 p = uAt + vec2(q.x * uTurn.x + q.y * uTurn.y, q.x * uTurn.y - q.y * uTurn.x);
  vScreen = p;
  gl_Position = vec4(p / uSize * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}
`;

export const toySource = `
uniform vec2 uSize, uLamp, uOwn, uNext, uTurn;
uniform vec3 uPress, uBack;
uniform vec4 uGrid;
uniform vec4 uWeights;
uniform mat3 uTurns[${SHOTS}];
uniform vec4 uCells[${SHOTS}];
uniform float uLens, uHeat, uTime, uFlat;
uniform sampler2D uRest, uRestRelief, uAct, uActRelief, uGrain;
in vec2 vSpot, vScreen;
out vec4 color;
${edgeSource}
vec2 cell(vec2 s, vec4 c) {
  vec2 grid = c.w > 0.5 ? uGrid.zw : uGrid.xy;
  s = clamp(s, -0.494, 0.494);
  return (c.xy + vec2(0.5 + s.x, 0.5 - s.y)) / grid;
}
float relief(vec2 at, float part, float act) {
  at.y = (at.y + part) / 3.0;
  return act > 0.5 ? texture(uActRelief, at).r : texture(uRestRelief, at).r;
}
void main() {
  float own = vScreen.y - edgeY(vScreen.x, uOwn, uSize.y, ${SWAY});
  if (own < -1.0) discard;
  vec2 off = vSpot - uPress.xy;
  float push = exp(-dot(off, off) / 0.011) * uPress.z;
  vec2 q = vSpot + off * push * 0.55;
  vec4 paint = vec4(0.0);
  vec3 n = vec3(0.0);
  for (int i = 0; i < ${SHOTS}; i++) {
    float weight = uWeights[i];
    if (weight <= 0.004) continue;
    vec4 c = uCells[i];
    mat3 m = uTurns[i];
    mat2 back = inverse(mat2(m));
    vec2 s = q;
    for (int k = 0; k < 5; k++) {
      float z = relief(cell(s, c), 0.0, c.w) - 0.5;
      float w = 1.0 - z * uLens;
      float far = m[0].z * s.x * w + m[1].z * s.y * w + m[2].z * z;
      vec2 to = back * (q * (1.0 - far * uLens) - m[2].xy * z) / w;
      s = mix(s, to, k == 0 ? 1.0 : 0.7);
    }
    vec2 at = cell(s, c);
    paint += weight * (c.w > 0.5 ? texture(uAct, at) : texture(uRest, at));
    vec2 side = vec2(relief(at, 1.0, c.w), relief(at, 2.0, c.w)) * 2.0 - 1.0;
    n += weight * (m * vec3(side, sqrt(max(0.0, 1.0 - dot(side, side)))));
  }
  if (paint.a < 0.004) discard;
  n.xy -= off / 0.105 * push * 0.9;
  float flatness = min(dot(n.xy, n.xy), 0.98);
  n = vec3(n.xy, sqrt(1.0 - flatness));
  n = normalize(n);
  n.xy = vec2(n.x * uTurn.x + n.y * uTurn.y, -n.x * uTurn.y + n.y * uTurn.x);
  vec3 lamp = normalize(vec3((uLamp - vScreen) * vec2(1.0, -1.0), 320.0));
  float close = exp(-dot(uLamp - vScreen, uLamp - vScreen) / (uSize.y * uSize.y * 0.22));
  float light = 1.0 + close * 0.42 * (dot(n, lamp) - 0.62) * uFlat;
  light *= 1.0 - push * 0.16;
  light *= 1.0 - 0.45 * exp(-max(edgeY(vScreen.x, uNext, uSize.y, ${SWAY}) - vScreen.y, 0.0) / 34.0);
  vec3 col = paint.rgb * light;
  float rim = pow(1.0 - n.z, 2.5) * max(dot(n.xy, lamp.xy), 0.0);
  col += paint.a * (uBack * 0.6 + 0.4) * rim * 0.5 * close * uFlat;
  float spark = pow(max(dot(n, normalize(lamp + vec3(0.0, 0.0, 1.0))), 0.0), 34.0);
  col += paint.a * spark * 0.16 * close * uFlat;
  if (uHeat > 0.0) {
    float warm = clamp((paint.r - paint.b) * 1.6, 0.0, 1.0);
    vec2 g = vSpot * 0.62;
    float a = texture(uGrain, g + vec2(uTime * 0.021, uTime * 0.034)).r;
    float b = texture(uGrain, g * 1.7 + vec2(-uTime * 0.03, uTime * 0.043) + a * 0.16).r;
    float flow = smoothstep(0.25, 0.75, b);
    vec3 crust = col * vec3(1.0, 0.7, 0.55);
    vec3 molten = mix(col, paint.a * vec3(1.0, 0.86, 0.42), 0.34);
    col = mix(col, mix(crust, molten, flow), warm * uHeat * 0.75);
  }
  color = vec4(col, paint.a) * smoothstep(-0.8, 0.8, own);
}
`;
