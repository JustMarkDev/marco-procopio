#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <thread>
#include <vector>
#include <zlib.h>

struct V {
  float x, y, z;
};
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float k) { return {a.x * k, a.y * k, a.z * k}; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V a) { return std::sqrt(dot(a, a)); }
static inline V norm(V a) { return a * (1.f / std::max(1e-9f, len(a))); }
static inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
static inline V mixv(V a, V b, float t) { return a + (b - a) * t; }
static inline float stepf(float a, float b, float x) {
  float t = clampf((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
static inline float hyp(float a, float b) { return std::sqrt(a * a + b * b); }

static float smin(float a, float b, float k) {
  float h = std::max(k - std::fabs(a - b), 0.f) / k;
  return std::min(a, b) - h * h * k * 0.25f;
}
static float smax(float a, float b, float k) { return -smin(-a, -b, k); }
static float ellipsoid(V p, V r) {
  float a = len({p.x / r.x, p.y / r.y, p.z / r.z});
  float b = len({p.x / (r.x * r.x), p.y / (r.y * r.y), p.z / (r.z * r.z)});
  return b < 1e-6f ? -std::min({r.x, r.y, r.z}) : a * (a - 1) / b;
}
static float segment(float x, float y, float ax, float ay, float bx, float by) {
  float px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay;
  float h = clampf((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1);
  return hyp(px - dx * h, py - dy * h);
}
static float box2(float x, float y, float w, float h, float r) {
  float qx = std::fabs(x) - w + r, qy = std::fabs(y) - h + r;
  return hyp(std::max(qx, 0.f), std::max(qy, 0.f)) + std::min(std::max(qx, qy), 0.f) - r;
}
static float arc2(float x, float y, float radius, float half) {
  float a = std::atan2(x, y);
  if (std::fabs(a) <= half) return std::fabs(hyp(x, y) - radius);
  float s = a < 0 ? -1.f : 1.f;
  return hyp(x - s * radius * std::sin(half), y - radius * std::cos(half));
}
static float extrude(float d2, float z, float h, float r) {
  float a = d2 + r, b = std::fabs(z) - h + r;
  return std::min(std::max(a, b), 0.f) + hyp(std::max(a, 0.f), std::max(b, 0.f)) - r;
}
static V rotx(V p, float a) {
  float c = std::cos(a), s = std::sin(a);
  return {p.x, c * p.y - s * p.z, s * p.y + c * p.z};
}
static V roty(V p, float a) {
  float c = std::cos(a), s = std::sin(a);
  return {c * p.x + s * p.z, p.y, -s * p.x + c * p.z};
}

static float lin(int v) {
  float c = v / 255.f;
  return c <= 0.04045f ? c / 12.92f : std::pow((c + 0.055f) / 1.055f, 2.4f);
}
static V hex(uint32_t h) { return {lin(h >> 16 & 255), lin(h >> 8 & 255), lin(h & 255)}; }

struct Material {
  V color;
  float rough;
  float coat;
  float glow = 0;
};
struct Hit {
  float d;
  int id;
};
static inline void add(Hit &h, float d, int id) {
  if (d < h.d) h = {d, id};
}


enum { SKIN, CREAM, EYE, INK, MOUTH, TONGUE, NEEDLE, LID, PINK, GREEN, GREENDK, LAND, WATER, RED, COBALT, SUN, GLASS, CARBODY, WORD, CHECK, SEAT, EMBER };

static const V ORANGE = hex(0xFF5405), DEEP = hex(0xC43E00), PAPER = hex(0xF1E8DA), BLACK = hex(0x15110E);

static std::string mood = "ok";
static float act = 1;
static int kind = 0;

struct Field {
  int w = 0, h = 0;
  float scale = 1;
  std::vector<float> d;
  float at(float x, float y) const {
    float u = x / scale + w * 0.5f - 0.5f, v = h * 0.5f - y / scale - 0.5f;
    float cu = clampf(u, 0, w - 1.001f), cv = clampf(v, 0, h - 1.001f);
    int i = (int)cu, j = (int)cv;
    float fu = cu - i, fv = cv - j;
    auto g = [&](int a, int b) { return d[(size_t)b * w + a]; };
    float r = mixf(mixf(g(i, j), g(i + 1, j), fu), mixf(g(i, j + 1), g(i + 1, j + 1), fu), fv);
    return r * scale + hyp(u - cu, v - cv) * scale;
  }
};

struct Look {
  V gaze;
  float lidL, lidR, tiltL, tiltR, pupil;
};

static Look look() {
  if (mood == "pensa") return {{0.42f, 0.5f, 1}, 0.62f, 1.04f, 0.0f, 0.0f, 0.60f};
  if (mood == "parla") return {{0, 0.02f, 1}, 0.86f, 0.86f, 0.0f, 0.0f, 0.66f};
  if (mood == "allarme") return {{0, 0.02f, 1}, 0.80f, 0.80f, 0.42f, 0.42f, 0.44f};
  if (mood == "face") { float k = (float)atof(getenv("LID") ? getenv("LID") : "1"); return {{0, 0, 1}, k, k, 0.0f, 0.0f, -0.2f}; }
  if (mood == "blink") return {{0, 0, 1}, -2.0f, -2.0f, 0.0f, 0.0f, 0.6f};
  if (mood == "dorme") return {{0, -0.3f, 1}, -2.0f, -2.0f, 0.0f, 0.0f, 0.6f};
  return {{0.10f, 0.06f, 1}, 1.0f, 1.0f, 0.0f, 0.0f, 0.66f};
}

static Look L;

static const float EX = 53, EY = 8, EZ = 29, ER = 23.5f;

static float mouth2(float x, float y, float &open) {
  open = 0;
  if (mood == "parla") {
    float yy = y + 33;
    float d = smax(hyp(x / 1.12f, yy * 1.0f) - 17.5f, yy - 3.5f, 5);
    open = 1;
    return d;
  }
  if (mood == "allarme") {
    open = 1;
    return hyp(x * 1.18f, (y + 41) * 0.92f) - 8.2f;
  }
  if (mood == "pensa") return segment(x, y, -4, -41, 13, -37.5f) - 2.5f;
  if (mood == "dorme") return segment(x, y, -6, -39, 6, -39) - 2.4f;
  float a = arc2(x, -(y + 12), 29, 0.80f);
  return a - 2.9f;
}

static float headBase(V p) {
  float h = ellipsoid(p - V{0, -12, -4}, {68, 56, 50});
  h = smin(h, ellipsoid(p - V{0, -42, 10}, {46, 34, 42}), 30);
  V q{std::fabs(p.x), p.y, p.z};
  h = smin(h, len(q - V{EX, EY, EZ - 12}) - 32.f, 14);
  return h;
}

static float dial(float x, float y, float r) { return arc2(x, y, r, 2.36f); }

static Hit gecko(V p) {
  Hit h{1e9f, SKIN};
  float open = 0;
  float body = headBase(p);
  if (p.z > 10 && p.y < -8 && std::fabs(p.x) < 40) {
    float m = mouth2(p.x, p.y, open);
    if (open > 0) body = smax(body, -std::max(m, -(body + 15.f)), 3.2f);
    else body += 2.6f * (1 - stepf(-1.5f, 1.8f, m));
  }
  V n{std::fabs(p.x) - 6.2f, p.y + 19.5f, 0};
  if (p.z > 20) body += 1.7f * (1 - stepf(0.4f, 3.0f, hyp(n.x, n.y * 1.25f)));
  add(h, body, SKIN);
  if (mood == "parla") add(h, ellipsoid(p - V{0, -47, 43}, {11, 6.5f, 10}), TONGUE);
  for (int s = -1; s <= 1; s += 2) {
    V c{s * EX, EY, EZ};
    V e = p - c;
    float eye = len(e) - ER;
    add(h, eye, EYE);
    float lid = s < 0 ? L.lidL : L.lidR, tilt = (s < 0 ? L.tiltL : L.tiltR) * s;
    V l = roty(e, -s * 0.10f);
    V cut = norm(V{std::sin(tilt), std::cos(tilt), 0});
    float height = dot(l, cut) - lid * ER * 0.86f + l.z * 0.10f * (lid > -1 ? 1.f : 0.f);
    float shell = std::max(std::fabs(len(e) - ER - 0.6f) - 2.0f, -height);
    if (l.z > -14 || lid < -1) add(h, smax(shell, -height, 1.4f), LID);
  }
  V c = (p - V{0, 40.5f, -4}) * (1 / 1.2f);
  c = rotx(c, 0.10f);
  float dome = ellipsoid(c - V{0, 3, 0}, {46, 38, 44});
  dome = smax(dome, -(c.y - 1.f), 3);
  float rim = extrude(hyp(c.x / 1.0f, c.z) - 47.5f, c.y - 2.5f, 4.4f, 3.4f);
  V b = c - V{0, 0.4f, 24};
  float bill2 = hyp(b.x * 0.98f, b.z) - 45.f;
  float curve = b.x * b.x * 0.0010f;
  float bill = extrude(bill2, b.y + curve, 3.3f, 2.9f);
  float cap = smin(dome, rim, 2.2f);
  cap = smin(cap, std::max(bill, -(c.z - 8.f)), 3.0f);
  float seam = std::fabs(c.x) - 0.35f;
  if (c.y > 8 && c.z < 34) cap += 0.7f * (1 - stepf(0, 1.3f, seam));
  add(h, cap * 1.2f, CREAM);
  add(h, ellipsoid(c - V{0, 41, 0}, {5.5f, 3.2f, 5.5f}) * 1.2f, NEEDLE);
  V g = c - V{0, 21.5f, 0};
  if (g.z > 10 && std::fabs(g.x) < 22 && std::fabs(g.y) < 20) {
    float nd = std::min(segment(g.x, g.y + 1, 0, 0, 5.0f, 5.6f) - 1.5f, hyp(g.x, g.y + 1) - 2.7f);
    add(h, 1.2f * smax(dial(g.x, g.y + 1, 9.5f) - 2.3f, std::fabs(dome) - 1.7f, 1.2f), INK);
    add(h, 1.2f * smax(nd, std::fabs(dome) - 2.3f, 1.2f), NEEDLE);
  }
  return h;
}

static Field relief;

static float cap3(V p, V a, V b, float r) { V pa=p-a, ba=b-a; float h=clampf(dot(pa,ba)/dot(ba,ba),0,1); return len(pa-ba*h)-r; }

static float box3(V p, V b, float r) { V q{std::fabs(p.x)-b.x+r,std::fabs(p.y)-b.y+r,std::fabs(p.z)-b.z+r}; return len({std::max(q.x,0.f),std::max(q.y,0.f),std::max(q.z,0.f)})+std::min(std::max({q.x,q.y,q.z}),0.f)-r; }

static V rotz(V p, float a) { float c=std::cos(a), s=std::sin(a); return {c*p.x-s*p.y, s*p.x+c*p.y, p.z}; }

static float cyl(V p, float r, float hh, float rr, int axis) { return axis==0?extrude(hyp(p.y,p.z)-r,p.x,hh,rr):axis==1?extrude(hyp(p.x,p.z)-r,p.y,hh,rr):extrude(hyp(p.x,p.y)-r,p.z,hh,rr); }

static float ease(float a, float b) { return stepf(a, b, act); }
static const float WORDS[5][3] = {{-51, -48, 28}, {5, -48, 21}, {55, -48, 23}, {-36, -80, 21}, {25, -80, 34}};
static int wordAt(V p) {
  int best = 0;
  float near = 1e9f;
  for (int i = 0; i < 5; i++) {
    float d = hyp(std::max(std::fabs(p.x - WORDS[i][0]) - WORDS[i][2], 0.f), p.y - WORDS[i][1]);
    if (d < near) near = d, best = i;
  }
  return best;
}
static float sung(int i) { return ease(i / 5.6f, i / 5.6f + 0.17f); }
static Hit note(V q) {
  Hit h{1e9f, PINK};
  V p = (q - V{-8, 32, 4}) * (1 / 0.98f);
  auto head = [&](V c) { return ellipsoid(rotz(p - c, -0.35f), {29, 22, 23}); };
  float d = smin(head({-36, -44, 0}), cap3(p, {-15, -38, 0}, {-15, 46, 0}, 9.6f), 7);
  d = smin(d, smin(head({30, -32, 0}), cap3(p, {51, -26, 0}, {51, 58, 0}, 9.6f), 7), 0.1f);
  V b = rotz(p - V{18, 49, 0}, -0.17f);
  d = smin(d, box3(b, {42, 15, 12}, 9), 6);
  add(h, d * 0.98f, PINK);
  for (int i = 0; i < 5; i++) {
    float lit = sung(i);
    V c{WORDS[i][0], WORDS[i][1], lit * 8};
    float r = 10 + lit * 2.4f, w = WORDS[i][2] - 12;
    add(h, cap3(q, c - V{w, 0, 0}, c + V{w, 0, 0}, r), WORD);
  }
  return h;
}
static Hit drawer(V p) {
  Hit h{1e9f, GREEN};
  float pull = (1 - ease(0, 0.6f)) * -47;
  float jump = ease(0.5f, 1) * 25;
  float body = box3(p - V{0, 0, -14}, {56, 66, 44}, 13);
  body = smax(body, -box3(p - V{0, -30, 18}, {46, 25, 42}, 5), 2.5f);
  add(h, body, GREEN);
  add(h, box3(p - V{0, 32, 31}, {47, 25, 7}, 6), CREAM);
  add(h, cap3(p, {-14, 32, 44}, {14, 32, 44}, 5.2f), INK);
  V q = p - V{0, 0, pull};
  add(h, smax(box3(q - V{0, -33, 36}, {43, 21, 44}, 4), -box3(q - V{0, -24, 36}, {39, 24, 40}, 3), 1.5f), GREENDK);
  add(h, box3(q - V{0, -30, 82}, {47, 25, 7}, 6), CREAM);
  add(h, cap3(q, {-14, -30, 95}, {14, -30, 95}, 5.2f), INK);
  for (int i = 0; i < 6; i++) {
    float z = 12 + i * 11.f;
    bool found = i == 3;
    V c = rotx(q - V{0, -26 + (found ? jump : (i % 2) * 2.f), z}, 0.12f);
    float card = box3(c, {36, 22, 2.6f}, 2.2f), tab = box3(c - V{-22 + (i % 4) * 15.f, 22, 0}, {8, 5, 2.6f}, 2.2f);
    add(h, smin(card, tab, 1), found ? NEEDLE : CREAM);
  }
  return h;
}
static Hit island(V p) {
  Hit h{1e9f, WATER};
  float r = hyp(p.x, p.z);
  add(h, extrude(r - 86, p.y + 16, 12, 7), INK);
  add(h, extrude(r - 80, p.y + 4, 3.2f, 2.4f), WATER);
  if (r < 84 && p.y < 60) {
    float u = clampf(p.x / 1.12f + 63.5f, 0, 126.9f), v = clampf(p.z / 1.12f + 63.5f, 0, 126.9f);
    int i = (int)u, j = (int)v;
    float fu = u - i, fv = v - j;
    auto g = [&](int a, int b) { return relief.d[(size_t)b * 128 + a]; };
    float e = mixf(mixf(g(i, j), g(i + 1, j), fu), mixf(g(i, j + 1), g(i + 1, j + 1), fu), fv);
    float d = (p.y + 4 - e * 34) * 0.3f;
    d = std::max(std::max(d * 0.6f, r - 79), -(p.y + 4));
    add(h, d, LAND);
  }
  float lift = (1 - ease(0, 0.8f)) * 36, sway = (1 - act) * 0.35f;
  V c = rotz(p - V{12, 18 + lift, -8}, sway);
  float pin = smin(len(c - V{0, 44, 0}) - 19.f, cap3(c, {0, 0, 0}, {0, 34, 0}, 2.6f + clampf(c.y, 0, 40) * 0.19f), 6);
  pin = smax(pin, -(len(c - V{0, 44, 19}) - 7.5f), 1);
  add(h, pin, NEEDLE);
  return h;
}
static Hit mask(V p) {
  Hit h{1e9f, RED};
  float t = act, s = 1 - act;
  float outer = ellipsoid(p - V{0, 2, -20}, {58, 70, 52});
  outer = smin(outer, ellipsoid(p - V{0, -52, -6}, {26, 18, 30}), 20);
  V n = p - V{0, -2, 32};
  outer = smin(outer, cap3(n, {0, 16, -2}, {0, -10, 9}, 6.5f), 12);
  V m{std::fabs(p.x), p.y, p.z};
  outer = smin(outer, cap3(m, mixv({13, 45, 25}, {14, 31, 27}, t), mixv({43, 27, 9}, {40, 34, 10}, t), 5.8f), 8);
  outer = smin(outer, len(m - V{31, mixf(-20, -12, t), 16}) - mixf(9.f, 13.f, t), 12);
  float d = smax(outer, -(outer + 7.5f), 2);
  d = smax(d, -(p.z + 18), 3);
  float ex = m.x - 25, ey = p.y - 3, tilt = s * 0.55f;
  float rx = ex * std::cos(tilt) - ey * std::sin(tilt) * -1, ry = ey * std::cos(tilt) + ex * std::sin(tilt);
  float eye = arc2(rx, ry, 15, mixf(0.7f, 0.95f, t)) - 5.4f;
  auto grin = [&](float y) { return std::max(hyp(p.x, y + 13) - 34.f, -(hyp(p.x, y - 9) - 41.f)); };
  float lip = mixf(grin(-72 - p.y), grin(p.y), t);
  if (p.z > 0) d = smax(d, -std::min(eye, lip), 3.4f);
  add(h, d, RED);
  return h;
}
static Hit branch(V p) {
  Hit h{1e9f, COBALT};
  float grow = ease(0, 0.6f), pass = ease(0.45f, 1);
  auto curve = [&](V a, V b, V c, float upto) {
    V prev = a;
    float d = len(p - a) - 10.5f;
    for (int i = 1; i <= 10; i++) {
      float t = i / 10.f * upto;
      V q = mixv(mixv(a, b, t), mixv(b, c, t), t);
      d = std::min(d, cap3(p, prev, q, 10.5f));
      prev = q;
    }
    return d;
  };
  float tube = cap3(p, {-38, 42, 0}, {-38, -42, 0}, 10.5f);
  tube = smin(tube, curve({-38, -40, 0}, {30, -44, 0}, {36, -8, 0}, 1), 5);
  if (grow > 0.01f) tube = smin(tube, curve({36, 8, 0}, {30, 44, 0}, {-34, 42, 0}, grow), 5);
  for (float y : {62.f, -62.f}) {
    V q = p - V{-38, y, 0};
    tube = smin(tube, hyp(hyp(q.x, q.y) - 19.f, q.z) - 10.5f, 4);
    add(h, ellipsoid(q, {13, 13, 10}), CREAM);
  }
  V q = p - V{38, 0, 4};
  add(h, extrude(hyp(q.x, q.y) - (31 + 3 * pass), q.z, 15, 9), CHECK);
  if (pass > 0.02f) {
    float tick = std::min(segment(q.x, q.y, -13, 0, -4, -10), segment(q.x, q.y, -4, -10, 14, 11));
    add(h, hyp(std::max(tick, 0.f), q.z - 13.5f) - 5.4f * pass, CREAM);
  } else
    for (int i = -1; i <= 1; i++) add(h, len(q - V{i * 13.f, 0, 14}) - 4.6f, INK);
  add(h, tube, COBALT);
  return h;
}
static Hit car(V p0) {
  Hit h{1e9f, CARBODY};
  V p = p0 - V{0, -36, 0};
  float body = box3(p - V{0, -8, 0}, {72, 22, 42}, 17);
  body = smin(body, box3(p - V{-46, 8, 0}, {22, 17, 38}, 13), 9);
  body = smax(body, -box3(p - V{-4, 20, 0}, {30, 24, 32}, 12), 4);
  V w{std::fabs(p.x) - 41, p.y + 28, std::fabs(p.z)};
  body = smax(body, -cyl(w - V{0, 0, 41}, 23, 17, 3, 2), 3);
  add(h, body, CARBODY);
  add(h, box3(p - V{-4, -4, 0}, {30, 6, 32}, 5), SEAT);
  add(h, cyl(w - V{0, 0, 35}, 19, 10, 6, 2), INK);
  add(h, cyl(w - V{0, 0, 42}, 10, 5, 3, 2), CREAM);
  V z{p.x, p.y, std::fabs(p.z)};
  add(h, ellipsoid(z - V{70, -1, 26}, {7, 11, 11}), CREAM);
  add(h, ellipsoid(z - V{-69, -1, 27}, {5, 8, 7}), RED);
  add(h, cap3(z, {72, -21, 0}, {68, -21, 32}, 5.8f), CREAM);
  add(h, cap3(z, {-71, -21, 0}, {-67, -21, 32}, 5.8f), CREAM);
  add(h, cap3(p, {70.5f, -4, -10}, {70.5f, -4, 10}, 4.2f), INK);
  const float k = 0.62f;
  V g = roty(p - V{-6, mixf(-14, 50, ease(0, 0.9f)), 0}, -0.7f) * (1 / k);
  float ball = len(g) - 104;
  if (ball > 14) add(h, ball * k, SKIN);
  else {
    Hit q = gecko(g);
    float room = std::min(12 - p.y, box3(p - V{-4, 20, 0}, {30, 26, 32}, 12));
    add(h, std::max(q.d * k, room), q.id);
  }
  return h;
}
static const float BR = 64;
static float shell2(float d2, V p, float up) { return smax(d2, std::fabs(len(p) - BR) - up, 1.4f); }
static Hit brace(V p) {
  Hit h{1e9f, EMBER};
  float wake = ease(0.42f, 0.8f), k = BR / 50;
  add(h, len(p) - BR, EMBER);
  if (p.z < 0) return h;
  float x = std::fabs(p.x) - 15 * k, y = p.y + 3 * k;
  if (wake > 0.05f) {
    float w = 5.6f * k, t = 8.6f * k * wake;
    float eye = ellipsoid({x, y, 0}, {w, t, 40});
    add(h, shell2(eye, p, 2.6f), INK);
  } else {
    float lid = arc2(x, -(y + 1 - 9 * k), 11 * k, 0.72f) - 2.1f * k;
    add(h, shell2(lid, p, 2.4f), INK);
  }
  float smile = arc2(p.x, -(p.y + 9 * k), 11 * k, 0.78f) - 2.1f * k;
  float hush = hyp(p.x, p.y + 19 * k) - 2.9f * k;
  add(h, shell2(mixf(hush, smile, wake), p, 2.4f), INK);
  return h;
}
static Hit field(V p) {
  switch (kind) {
  case 1: return car(p);
  case 2: return note(p);
  case 3: return mask(p);
  case 4: return branch(p);
  case 5: return drawer(p);
  case 6: return island(p);
  case 7: return brace(p);
  }
  return gecko(p);
}

static Material shade(V p, int id) {
  if (kind == 1 && (id == SKIN || id == EYE || id == LID)) p = roty(p - V{-6, -36 + mixf(-14, 50, ease(0, 0.9f)), 0}, -0.7f) * (1 / 0.62f);
  switch (id) {
  case CREAM: return {PAPER, 0.5f, 0.45f};
  case LAND: {
    float e = clampf((p.y + 4) / 34, 0, 1);
    return {mixv(mixv(hex(0x5FA83C), hex(0xE9B23A), stepf(0.12f, 0.45f, e)), hex(0xFBF1DC), stepf(0.55f, 0.85f, e)), 0.6f, 0.3f};
  }
  case WORD: return {mixv(PAPER, hex(0xFF3D7F), sung(wordAt(p))), 0.4f, 0.6f};
  case CHECK: return {mixv(hex(0xF1E8DA), hex(0x17A86B), ease(0.45f, 0.8f)), 0.34f, 0.8f};
  case EMBER: {
    float k = BR / 50, t = p.z < -20 ? 1.f : clampf(hyp(p.x / k + 10, p.y / k - 14) / 70, 0, 1);
    static const uint32_t COLD[5] = {0xD3DDFF, 0x8FA8FF, 0x2E5BFF, 0x0047AB, 0x001F5C}, HOT[5] = {0xFFE7A0, 0xFFC23C, 0xFF5A1F, 0x0047AB, 0x00307A};
    static const float CS[5] = {0, 0.22f, 0.5f, 0.84f, 1}, HS[5] = {0, 0.2f, 0.46f, 0.82f, 1};
    auto ramp = [](const uint32_t *c, const float *at, float v) {
      V o = hex(c[0]);
      for (int i = 1; i < 5; i++) o = mixv(o, hex(c[i]), stepf(at[i - 1], at[i], v));
      return o;
    };
    float temp = ease(0.05f, 1), heat = mixf(0.3f, 1, temp);
    float g = (1 - stepf(0.5f, 0.95f, t / heat)) * stepf(0, 0.6f, temp);
    g = mixf(g, 1, stepf(0.8f, 1, temp));
    V hot = ramp(HOT, HS, std::min(1.f, t / heat));
    return {mixv(ramp(COLD, CS, t), hot, g), 0.3f, 0.9f, g * 0.75f * (1 - stepf(0.3f, 0.75f, t / heat))};
  }
  case SEAT: return {hex(0x2B1410), 0.6f, 0.3f};
  case SKIN: {
    V c = ORANGE;
    float open;
    if (p.z > 10 && p.y < -8 && std::fabs(p.x) < 40) {
      float m = mouth2(p.x, p.y, open);
      if (open == 0) c = mixv(BLACK, c, stepf(-0.9f, 0.5f, m));
      else if (headBase(p) < -3.2f) c = mixv(hex(0x4A1208), c, stepf(-6.f, -3.2f, headBase(p)));
    }
    if (p.z > 20) {
      float n = hyp(std::fabs(p.x) - 6.2f, (p.y + 19.5f) * 1.25f);
      c = mixv(DEEP * 0.45f, c, stepf(0.8f, 2.1f, n));
      const float spots[5][3] = {{37, -26, 3.6f}, {45, -20, 2.4f}, {45, -31.0f, 2.0f}, {0, 15, 3.4f}, {8, 22, 2.3f}};
      for (auto &s : spots) c = mixv(DEEP * 0.8f, c, stepf(s[2] - 0.5f, s[2] + 0.5f, hyp(std::fabs(p.x) - s[0], p.y - s[1])));
    }
    c = mixv(c, mixv(c, hex(0xFFA45C), 0.8f), stepf(-46, -72, p.y - p.x * p.x * 0.006f) * 0.8f);
    return {c, 0.42f, 0.55f};
  }
  case LID: {
    V c = mixv(ORANGE, DEEP, 0.16f);
    if (L.lidL < -1) {
      float x = std::fabs(p.x) - EX, y = p.y - EY;
      c = mixv(BLACK, c, stepf(1.5f, 2.6f, arc2(x, -(y - 9), 17, 0.86f)));
    }
    return {c, 0.42f, 0.55f};
  }
  case EYE: {
    float s = p.x < 0 ? -1.f : 1.f;
    V d = norm(p - V{s * EX, EY, EZ});
    V g = norm(V{L.gaze.x + s * 0.02f, L.gaze.y, L.gaze.z});
    float a = std::acos(clampf(dot(d, g), -1, 1));
    V c = hex(0xFBF7F0);
    c = mixv(BLACK * 0.6f, c, stepf(L.pupil - 0.02f, L.pupil + 0.02f, a));
    V u = norm(g + V{0.24f, 0.30f, 0});
    c = mixv(V{1.35f, 1.35f, 1.35f}, c, stepf(L.pupil * 0.27f - 0.02f, L.pupil * 0.27f + 0.02f, std::acos(clampf(dot(d, u), -1, 1))));
    return {c, 0.12f, 1.f};
  }
  case INK: return {BLACK, 0.35f, 0.6f};
  case MOUTH: return {hex(0x3A0D06), 0.5f, 0.3f};
  case TONGUE: return {hex(0xFF7A62), 0.35f, 0.7f};
  case NEEDLE: return {ORANGE, 0.35f, 0.7f};
  case PINK: return {hex(0xFF3D7F), 0.36f, 0.75f};
  case GREEN: return {hex(0x12935F), 0.42f, 0.6f};
  case GREENDK: return {hex(0x0B6B45), 0.45f, 0.5f};
  case WATER: return {hex(0x4FB4E8), 0.25f, 1.f};
  case RED: return {mixv(hex(0x5A0A0A),hex(0xE3271F),stepf(-19,-13,p.z)), 0.3f, 0.95f};
  case COBALT: return {hex(0x1F45FF), 0.3f, 0.95f};
  case SUN: return {hex(0xFFB414), 0.38f, 0.7f};
  case GLASS: return {hex(0x123A5C), 0.12f, 1.f};
  case CARBODY: return {hex(0xFFB414), 0.28f, 1.f};
  }
  return {PAPER, 0.5f, 0.3f};
}

static float grid(int x, int y, int z) {
  uint32_t n = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u;
  n = (n ^ n >> 13) * 1274126177u;
  return ((n ^ n >> 16) & 0xFFFF) / 65535.f;
}
static float lump(V p) {
  int x = (int)std::floor(p.x), y = (int)std::floor(p.y), z = (int)std::floor(p.z);
  float u = stepf(0, 1, p.x - x), v = stepf(0, 1, p.y - y), w = stepf(0, 1, p.z - z);
  auto side = [&](int k) { return mixf(mixf(grid(x, y, k), grid(x + 1, y, k), u), mixf(grid(x, y + 1, k), grid(x + 1, y + 1, k), u), v); };
  return mixf(side(z), side(z + 1), w);
}
static float skin(V p) { return lump(p * 0.11f) * 1.5f + lump(p * 0.3f) * 0.42f; }
static V dent(V p, V n) {
  const float e = 0.35f;
  float b = skin(p);
  V g{(skin(p + V{e, 0, 0}) - b) / e, (skin(p + V{0, e, 0}) - b) / e, (skin(p + V{0, 0, e}) - b) / e};
  g = g - n * dot(g, n);
  return norm(n - g * 0.9f);
}

struct Rng {
  uint64_t s;
  float next() {
    s ^= s << 13;
    s ^= s >> 7;
    s ^= s << 17;
    return (float)((s >> 40) & 0xFFFFFF) / 16777216.f;
  }
};

static uint64_t mixSeed(uint64_t x, uint64_t y) { uint64_t z = (y << 32 | x) + 0x9E3779B97F4A7C15ull; z = (z ^ z >> 30) * 0xBF58476D1CE4E5B9ull; z = (z ^ z >> 27) * 0x94D049BB133111EBull; return (z ^ z >> 31) | 1; }

static V normalAt(V p) {
  const float e = 0.06f;
  V a{1, -1, -1}, b{-1, -1, 1}, c{-1, 1, -1}, d{1, 1, 1};
  return norm(a * field(p + a * e).d + b * field(p + b * e).d + c * field(p + c * e).d + d * field(p + d * e).d);
}

static bool march(V o, V d, float maxT, float &t, int &id) {
  for (int i = 0; i < 220 && t < maxT; i++) {
    Hit h = field(o + d * t);
    if (h.d < 0.02f + t * 0.00002f) {
      id = h.id;
      return true;
    }
    t += h.d * 0.78f;
    float r2 = dot(o + d * t, o + d * t);
    if (r2 > 260.f * 260.f && dot(o + d * t, d) > 0) return false;
  }
  return false;
}

static V sky(V d, bool mirror) {
  V up = mixv(V{0.30f, 0.27f, 0.25f}, V{0.86f, 0.88f, 0.94f}, stepf(-0.7f, 0.9f, d.y));
  up = up * (0.66f);
  V key = norm({-0.52f, 0.72f, 0.62f}), rim = norm({0.85f, 0.30f, -0.45f}), fill = norm({0.7f, 0.12f, 0.75f});
  float k = dot(d, key);
  up = up + V{1.f, 0.95f, 0.88f} * (stepf(0.86f, 0.94f, k) * (mirror ? 7.5f : 9.6f));
  up = up + V{1.f, 0.90f, 0.80f} * (stepf(0.80f, 0.95f, dot(d, rim)) * 3.2f);
  up = up + V{0.85f, 0.92f, 1.f} * (stepf(0.86f, 0.97f, dot(d, fill)) * (mirror ? 0.9f : 1.2f));
  return up;
}

static V hemisphere(V n, Rng &r) {
  float u = r.next(), v = r.next() * 6.2831853f, s = std::sqrt(u);
  V a = std::fabs(n.x) > 0.8f ? V{0, 1, 0} : V{1, 0, 0};
  V t = norm(cross(a, n)), b = cross(n, t);
  return norm(t * (s * std::cos(v)) + b * (s * std::sin(v)) + n * std::sqrt(std::max(0.f, 1 - u)));
}

static V trace(V o, V d, float t, Rng &rng, int id, V &tint, V &face, bool shine) {
  V sum{0, 0, 0}, through{1, 1, 1};
  for (int bounce = 0; bounce < 4; bounce++) {
    V p = o + d * t;
    V n = normalAt(p);
    Material m = shade(p, id);
    if (bounce == 0) {
      if (id != EYE) n = dent(p, n);
      if (!shine) sum = sum + m.color * m.glow;
      tint = tint + m.color;
      face = face + n;
    }
    float cosine = clampf(-dot(n, d), 0, 1);
    float fresnel = (0.04f + 0.96f * std::pow(1 - cosine, 5.f)) * m.coat;
    bool mirror = bounce ? rng.next() < fresnel : shine;
    if (!bounce) through = through * (shine ? fresnel : 1 - fresnel);
    if (mirror) {
      V refl = d + n * (2 * cosine);
      float gloss = m.rough * m.rough;
      d = norm(refl + hemisphere(n, rng) * gloss);
      if (dot(d, n) <= 0) break;
    } else {
      through = through * m.color;
      d = hemisphere(n, rng);
    }
    o = p + n * 0.12f;
    t = 0;
    if (!march(o, d, 700, t, id)) {
      V s = sky(d, mirror);
      sum = sum + through * s;
      break;
    }
  }
  return sum;
}

static float encode(float v) {
  v = v < 0.75f ? v : 0.75f + 0.25f * (1 - std::exp(-(v - 0.75f) / 0.25f));
  return v <= 0.0031308f ? 12.92f * v : 1.055f * std::pow(v, 1 / 2.4f) - 0.055f;
}

static void put32(std::vector<uint8_t> &o, uint32_t v) {
  for (int i = 3; i >= 0; i--) o.push_back(v >> (8 * i) & 255);
}

static void chunk(FILE *f, const char *type, const std::vector<uint8_t> &data) {
  std::vector<uint8_t> o;
  put32(o, (uint32_t)data.size());
  std::vector<uint8_t> body(type, type + 4);
  body.insert(body.end(), data.begin(), data.end());
  uint32_t crc = (uint32_t)crc32(0, body.data(), (uInt)body.size());
  o.insert(o.end(), body.begin(), body.end());
  put32(o, crc);
  fwrite(o.data(), 1, o.size(), f);
}

static void png(const char *path, int w, int h, const std::vector<uint8_t> &px) {
  std::vector<uint8_t> raw;
  for (int y = 0; y < h; y++) {
    raw.push_back(0);
    raw.insert(raw.end(), px.begin() + (size_t)y * w * 4, px.begin() + (size_t)(y + 1) * w * 4);
  }
  uLongf n = compressBound(raw.size());
  std::vector<uint8_t> z(n);
  compress2(z.data(), &n, raw.data(), raw.size(), 9);
  z.resize(n);
  FILE *f = fopen(path, "wb");
  const uint8_t sig[8] = {137, 80, 78, 71, 13, 10, 26, 10};
  fwrite(sig, 1, 8, f);
  std::vector<uint8_t> head;
  put32(head, w);
  put32(head, h);
  for (uint8_t b : {8, 6, 0, 0, 0}) head.push_back(b);
  chunk(f, "IHDR", head);
  chunk(f, "IDAT", z);
  chunk(f, "IEND", {});
  fclose(f);
}

static Field load(const char *path, float scale) {
  Field f;
  FILE *in = fopen(path, "rb");
  if (!in) {
    fprintf(stderr, "manca %s\n", path);
    exit(1);
  }
  int32_t dims[2];
  if (fread(dims, 4, 2, in) != 2) exit(1);
  f.w = dims[0];
  f.h = dims[1];
  f.scale = scale;
  f.d.resize((size_t)f.w * f.h);
  if (fread(f.d.data(), 4, f.d.size(), in) != f.d.size()) exit(1);
  fclose(in);
  return f;
}

template <class F> static void rows(int h, F f) {
  std::atomic<int> row{0};
  std::vector<std::thread> pool;
  for (int i = 0; i < 8; i++)
    pool.emplace_back([&] {
      for (int y; (y = row++) < h;) f(y);
    });
  for (auto &t : pool) t.join();
}
static void smooth(std::vector<V> &light, const std::vector<V> &tint, const std::vector<V> &face, const std::vector<float> &cover, int w, int h) {
  std::vector<V> next = light;
  rows(h, [&](int y) {
    for (int x = 0; x < w; x++) {
      size_t i = (size_t)y * w + x;
      if (cover[i] <= 0) continue;
      float near[25];
      int n = 0;
      for (int Y = std::max(0, y - 2); Y <= std::min(h - 1, y + 2); Y++)
        for (int X = std::max(0, x - 2); X <= std::min(w - 1, x + 2); X++) {
          size_t j = (size_t)Y * w + X;
          V dt = tint[i] - tint[j];
          if (j != i && cover[j] > 0 && dot(dt, dt) < 0.01f) near[n++] = light[j].x + light[j].y + light[j].z;
        }
      if (n < 6) continue;
      std::sort(near, near + n);
      float me = light[i].x + light[i].y + light[i].z, want = clampf(me, near[n / 8], near[n - 1 - n / 8]);
      next[i] = me > 1e-4f ? light[i] * (want / me) : V{want / 3, want / 3, want / 3};
    }
  });
  light.swap(next);
  const float K[3] = {0.375f, 0.25f, 0.0625f};
  float loose = 0.9f;
  for (int gap : {1, 2, 4, 8}) {
    rows(h, [&](int y) {
      for (int x = 0; x < w; x++) {
        size_t i = (size_t)y * w + x;
        if (cover[i] <= 0) continue;
        V sum{0, 0, 0};
        float total = 0;
        float me = light[i].x + light[i].y + light[i].z, show = std::min(1.f, (tint[i].x + tint[i].y + tint[i].z) * 2.2f - 0.24f);
        show = std::max(show, 0.f);
        for (int b = -2; b <= 2; b++)
          for (int a = -2; a <= 2; a++) {
            int X = x + a * gap, Y = y + b * gap;
            if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
            size_t j = (size_t)Y * w + X;
            if (cover[j] <= 0) continue;
            V dn = face[i] - face[j], dt = tint[i] - tint[j];
            float dl = std::fabs(me - light[j].x - light[j].y - light[j].z) / (0.25f + me);
            float k = K[std::abs(a)] * K[std::abs(b)] * std::exp(-dot(dn, dn) * 26 - dot(dt, dt) * 60 - dl * dl / (loose * loose) * 0.3f * show * show);
            sum = sum + light[j] * k;
            total += k;
          }
        next[i] = sum * (1 / total);
      }
    });
    light.swap(next);
    loose *= 0.7f;
  }
}
static void shoot(const char *path, int half, int spp, float turn, float span, float pitch) {
  int size = half * 2;
  static const float MID[8] = {3, -4, 5, -1, 0, 0, 20, 0};
  V center{0, MID[kind], 0};
  auto spin = [&](V v) { return roty(rotx(v, pitch), turn); };
  V eye = spin({0, 0, 900}), right = spin({1, 0, 0}), up = spin({0, 1, 0});
  size_t all = (size_t)size * size;
  std::vector<V> light(all), tint(all), face(all);
  std::vector<float> cover(all);
  std::atomic<int> row{0};
  auto work = [&] {
    for (int y; (y = row++) < size;)
      for (int x = 0; x < size; x++) {
        Rng rng{mixSeed(x, y)};
        for (int i = 0; i < 8; i++) rng.next();
        V sum{0, 0, 0}, c{0, 0, 0}, n{0, 0, 0};
        int hits = 0, side = std::max(1, (int)std::sqrt((float)spp));
        for (int s = 0; s < side * side; s++) {
          float u = x + (s % side + rng.next()) / side, v = y + (s / side + rng.next()) / side;
          V target = center + right * ((u / size - 0.5f) * span) + up * ((0.5f - v / size) * span);
          V o = eye + center, d = norm(target - o);
          float t = 730;
          int id = 0;
          if (!march(o, d, 1300, t, id)) {
            if (side > 3 && s == side && !hits && x % 7) s += side;
            continue;
          }
          hits++;
          for (bool shine : {false, true}) {
            V got = trace(o, d, t, rng, id, c, n, shine);
            float peak = std::max({got.x, got.y, got.z});
            sum = sum + (peak > 6 ? got * (6 / peak) : got);
          }
        }
        if (!hits) continue;
        size_t i = (size_t)y * size + x;
        float k = 1.f / hits;
        c = c * (k * 0.5f) + V{0.03f, 0.03f, 0.03f};
        sum = sum * k;
        light[i] = {sum.x / c.x, sum.y / c.y, sum.z / c.z};
        tint[i] = c;
        face[i] = n * (k * 0.5f);
        cover[i] = (float)hits / (side * side);
      }
  };
  std::vector<std::thread> pool;
  for (int i = 0; i < 9; i++) pool.emplace_back(work);
  for (auto &t : pool) t.join();
  smooth(light, tint, face, cover, size, size);
  std::vector<uint8_t> px((size_t)half * half * 4);
  for (int y = 0; y < half; y++)
    for (int x = 0; x < half; x++) {
      float sum[4] = {0, 0, 0, 0};
      for (int s = 0; s < 4; s++) {
        size_t i = (size_t)(y * 2 + s / 2) * size + x * 2 + s % 2;
        if (cover[i] <= 0) continue;
        V c = light[i] * tint[i];
        sum[0] += clampf(encode(c.x), 0, 1) * cover[i];
        sum[1] += clampf(encode(c.y), 0, 1) * cover[i];
        sum[2] += clampf(encode(c.z), 0, 1) * cover[i];
        sum[3] += cover[i];
      }
      if (sum[3] <= 0) continue;
      uint8_t *q = &px[((size_t)y * half + x) * 4];
      for (int k = 0; k < 3; k++) q[k] = (uint8_t)std::lround(sum[k] / sum[3] * 255);
      q[3] = (uint8_t)std::lround(std::min(1.f, sum[3] / 4) * 255);
    }
  png(path, half, half, px);
}
static void relieve(const char *path, int size, float turn, float span, float pitch) {
  static const float MID[8] = {3, -4, 5, -1, 0, 0, 20, 0};
  V center{0, MID[kind], 0};
  auto spin = [&](V v) { return roty(rotx(v, pitch), turn); };
  V eye = spin({0, 0, 900}), right = spin({1, 0, 0}), up = spin({0, 1, 0}), out = spin({0, 0, 1});
  size_t all = (size_t)size * size;
  std::vector<V> map(all);
  std::vector<uint8_t> known(all);
  rows(size, [&](int y) {
    for (int x = 0; x < size; x++) {
      V target = center + right * (((x + 0.5f) / size - 0.5f) * span) + up * ((0.5f - (y + 0.5f) / size) * span);
      V o = eye + center, d = norm(target - o);
      float t = 730;
      int id = 0;
      if (!march(o, d, 1300, t, id)) continue;
      V p = o + d * t, n = normalAt(p);
      size_t i = (size_t)y * size + x;
      map[i] = {dot(n, right) * 0.5f + 0.5f, dot(n, up) * 0.5f + 0.5f, clampf(dot(p - center, out) / span + 0.5f, 0, 1)};
      known[i] = 1;
    }
  });
  for (int pass = 0; pass < size; pass++) {
    std::vector<uint8_t> next = known;
    bool grew = false;
    for (int y = 0; y < size; y++)
      for (int x = 0; x < size; x++) {
        size_t i = (size_t)y * size + x;
        if (known[i]) continue;
        V sum{0, 0, 0};
        int n = 0;
        for (int b = -1; b <= 1; b++)
          for (int a = -1; a <= 1; a++) {
            int X = x + a, Y = y + b;
            if (X < 0 || Y < 0 || X >= size || Y >= size || !known[(size_t)Y * size + X]) continue;
            sum = sum + map[(size_t)Y * size + X];
            n++;
          }
        if (!n) continue;
        map[i] = sum * (1.f / n);
        next[i] = 1;
        grew = true;
      }
    known.swap(next);
    if (!grew) break;
  }
  std::vector<uint8_t> px(all * 4, 255);
  for (size_t i = 0; i < all; i++) {
    px[i * 4] = (uint8_t)std::lround(map[i].x * 255);
    px[i * 4 + 1] = (uint8_t)std::lround(map[i].y * 255);
    px[i * 4 + 2] = (uint8_t)std::lround(map[i].z * 255);
  }
  png(path, size, size, px);
}
int main() {
  relief = load("height.sdf", 1);
  const char *names[] = {"gecko", "car", "note", "mask", "branch", "drawer", "island", "brace"};
  char who[32], how[32], path[512];
  int size, spp;
  float turn, span, pitch, gx, gy, a;
  while (scanf("%31s %31s %d %d %f %f %f %f %f %f %511s", who, how, &size, &spp, &a, &turn, &span, &pitch, &gx, &gy, path) == 11) {
    for (int i = 0; i < 8; i++)
      if (!strcmp(who, names[i])) kind = i;
    mood = how;
    act = a;
    L = look();
    L.gaze.x = gx;
    L.gaze.y = gy;
    if (spp) shoot(path, size, spp, turn, span, pitch);
    else relieve(path, size, turn, span, pitch);
  }
}