import { endLook, scenes, type Look, type SceneKey } from "@/lib/scenes";

import {
  clamp,
  createBody,
  feet,
  geckoShots,
  lens,
  packShots,
  stepBody,
  toyShots,
  type Body,
  type Shot,
} from "./actor";
import { ACT_GRID, loadSheets, PILE_GRID, restGrid, type Sheets } from "./assets";
import { clipAbove, clipBelow, seedOf, type Edge } from "./edge";
import { createProgram, createTarget, drawTo, dropTarget, type GL } from "./gl";
import { createPress, fitTitle, type Letters } from "./letters";
import { bodyAt, createPile, isStill, stepPile, type Grip, type Pile } from "./pile";
import {
  BLOBS,
  grainSource,
  sceneSource,
  SWAY,
  touchSource,
  toySource,
  toyVertex,
} from "./shaders";

type Rgb = [number, number, number];
type Room = {
  key: SceneKey | "end";
  section: HTMLElement;
  layer: HTMLElement;
  title: HTMLElement;
  toy: HTMLElement | null;
  look: Look;
  back: Rgb;
  type: Rgb;
  seed: number;
  top: number;
  spot: { x: number; y: number; side: number };
  body: Body;
  letters: Letters | null;
  stock: ReturnType<typeof loadSheets> | null;
  grow: number;
  here: boolean;
  hopped: boolean;
  shown: number;
  clip: string;
};

const MAX_PIXELS = 4_600_000;
const HEAL_MS = 5200;
const OPEN: Edge = { t: 1, seed: 0 };
const SHUT: Edge = { t: 0, seed: 0 };

const rgb = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16) / 255,
  Number.parseInt(hex.slice(3, 5), 16) / 255,
  Number.parseInt(hex.slice(5, 7), 16) / 255,
];

export async function startStage(root: HTMLElement, canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "high-performance",
  });
  const floats = ["EXT_color_buffer_float", "EXT_color_buffer_half_float"];
  if (!context || !floats.some((name) => context.getExtension(name))) return () => {};
  const gl: GL = context;

  const stop = new AbortController();
  const { signal } = stop;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = Math.min(innerWidth, innerHeight) < 760;
  const sway = calm ? 0 : SWAY;
  const theme = document.querySelector('meta[name="theme-color"]');

  const [grainProgram, touch, scene, toy, press] = await Promise.all([
    createProgram(gl, grainSource),
    createProgram(gl, touchSource),
    createProgram(gl, sceneSource),
    createProgram(gl, toySource, toyVertex),
    createPress(gl),
    document.fonts.ready,
  ]);
  gl.bindVertexArray(gl.createVertexArray());
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const grain = createTarget(gl, 512, 512, { exact: false, wrap: gl.REPEAT });
  grainProgram.use();
  drawTo(gl, grain);

  const rooms = [...root.querySelectorAll<HTMLElement>("[data-scene]")].map((section, i): Room => {
    const known = scenes.find(({ key }) => key === section.dataset.scene);
    const look = known?.look ?? endLook;
    return {
      key: known?.key ?? "end",
      section,
      layer: section.querySelector<HTMLElement>("[data-layer]")!,
      title: section.querySelector<HTMLElement>("[data-title]")!,
      toy: section.querySelector<HTMLElement>("[data-toy]"),
      look,
      back: rgb(look.back),
      type: rgb(look.type),
      seed: seedOf(i),
      top: 0,
      spot: { x: 0, y: 0, side: 0 },
      body: createBody(),
      letters: null,
      stock: null,
      grow: -1,
      here: false,
      hopped: false,
      shown: 0,
      clip: "",
    };
  });
  const first = rooms[0]!;
  const end = rooms[rooms.length - 1]!;

  let width = 0;
  let height = 0;
  let view = 0;
  let scale = 1;
  let quality = 1;
  let field = [createTarget(gl, 2, 2), createTarget(gl, 2, 2)] as const;
  let pile: Pile | null = null;
  let grip: Grip | null = null;

  const heap = (settled: boolean) => {
    const words = end.layer.querySelector("[data-words]")!.getBoundingClientRect();
    return createPile(scenes.length, width, view, view - words.bottom - 12, settled);
  };

  const fitCanvas = () => {
    scale = Math.min(devicePixelRatio, 2, Math.sqrt(MAX_PIXELS / (width * height))) * quality;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  };

  const measure = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    view = innerHeight;
    fitCanvas();
    for (const target of field) dropTarget(gl, target);
    const wide = Math.round(width >= height ? 420 : 240);
    const tall = Math.round((wide * height) / width);
    field = [createTarget(gl, wide, tall), createTarget(gl, wide, tall)];
    for (const room of rooms) {
      room.top = room.section.offsetTop;
      room.letters?.drop();
      room.letters = null;
      fitTitle(room.title);
      if (!room.toy) continue;
      const box = room.toy.getBoundingClientRect();
      room.spot = {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        side: Math.min(box.width, box.height * 1.1),
      };
    }
    if (pile) pile = heap(true);
  };

  const pointer = { x: 0.3, y: 0.2, tx: 0.3, ty: 0.2 };
  const gaze = { x: 0, y: 0, tx: 0, ty: 0 };
  let strokes: { fx: number; fy: number; tx: number; ty: number; press: number; radius: number }[] =
    [];
  let healing = 0;
  let held: { room: Room; x: number } | null = null;
  let mood: "rest" | "blink" | "laugh" = "rest";
  let moodEnds = 0;
  let nextBlink = performance.now() + 2200;
  let live = false;

  let running = false;
  let before = 0;
  let lastScroll = scrollY;
  let slow = 0;
  let frames = 0;
  let current = 0;
  let painted = "";
  let refit = false;

  const wake = () => {
    if (running || signal.aborted) return;
    running = true;
    before = performance.now();
    requestAnimationFrame(tick);
  };

  const supply = (index: number) => {
    rooms.forEach((room, i) => {
      const far = Math.abs(i - index);
      if (far <= 1) {
        room.stock ??= loadSheets(gl, room.key === "end" ? "pile" : room.key, small, wake);
        room.letters ??= press(room.title, Math.min(scale, small ? 2 : 1.5));
      } else if (far > 2) {
        room.stock?.drop();
        room.stock = null;
        room.letters?.drop();
        room.letters = null;
      }
    });
  };

  const ready = (room: Room) => Boolean(room.stock?.sheets.rest && room.stock.sheets.relief);

  const enter = (room: Room) => {
    room.here = true;
    if (room === end) {
      pile = heap(calm);
      return;
    }
    if (calm) {
      room.body.act = room.body.goal = 1;
      return;
    }
    if (!live) {
      room.body.act = room.body.goal = 1;
      room.body.bounce = -1.6;
      return;
    }
    if (!small) room.body.lift = -1.15;
    room.body.fall = 0;
  };

  const leave = (room: Room) => {
    room.here = room.hopped = false;
    room.grow = -1;
    room.body = createBody();
    if (room === end) pile = grip = null;
  };

  const stepTouch = (dt: number, now: number) => {
    if (!strokes.length && now > healing) return;
    gl.disable(gl.BLEND);
    touch.use();
    const list = strokes.length ? strokes : [null];
    list.forEach((stroke, i) => {
      const [from, to] = field;
      touch.set("uCells", to.width, to.height);
      touch.set("uSize", width, height);
      if (i) touch.set("uFade", 1, 1, 0);
      else touch.set("uFade", Math.exp(-dt / 1.5), Math.exp(-dt / 0.3), dt * 0.05);
      touch.set("uPress", stroke?.press ?? 0);
      if (stroke) {
        touch.set("uFrom", stroke.fx, stroke.fy);
        touch.set("uTo", stroke.tx, stroke.ty);
        touch.set("uPush", (stroke.tx - stroke.fx) * 0.45, (stroke.ty - stroke.fy) * 0.45);
        touch.set("uRadius", stroke.radius);
      }
      touch.texture("uBefore", 0, from.texture);
      drawTo(gl, to);
      field = [to, from];
    });
    strokes = [];
  };

  const drawScene = (room: Room, own: Edge, next: Edge, now: number) => {
    const { spot, body, letters } = room;
    scene.use();
    scene.set("uPixels", canvas.width, canvas.height);
    scene.set("uSize", width, height);
    scene.set("uLamp", pointer.x * width, pointer.y * height);
    scene.set("uOwn", own.t, own.seed);
    scene.set("uNext", next.t, next.seed);
    scene.set("uBack", ...room.back);
    scene.set("uType", ...room.type);
    scene.set("uTime", now / 1000);
    scene.set("uGrow", calm ? 9 : Math.max(0, room.grow));
    scene.set("uPuff", letters?.puff ?? 1);
    scene.set("uTitle", ...(letters?.box ?? ([0, 0, 0, 0] as const)));
    scene.texture("uLetters", 0, letters?.texture ?? grain.texture);
    scene.texture("uTouch", 1, field[0].texture);
    scene.texture("uGrain", 2, grain.texture);
    const blobs = Array.from({ length: BLOBS * 4 }, () => 0);
    if (room === end)
      pile?.bodies.forEach((one, i) => {
        const above = clamp(1 - (view - one.y - pile!.radius) / (pile!.radius * 2), 0, 1);
        blobs.splice(i * 4, 4, one.x, view - 4, pile!.radius * 1.1, 0.5 * above * above);
      });
    else if (room.here && ready(room)) {
      const [down, wide, dark] = feet[room.key as SceneKey];
      const near = clamp(1 + body.lift * 1.6, 0, 1);
      const reach = wide * spot.side * (1 + (1 - near) * 0.5) * (1 - body.squash * 0.5);
      blobs.splice(0, 4, spot.x, spot.y + down * spot.side, reach, dark * near);
    }
    scene.list("uBlobs", blobs);
    const fire = room.key === "brace" && room.here ? body.act * body.act : 0;
    const flicker = 0.9 + 0.06 * Math.sin(now / 210) + 0.04 * Math.sin(now / 83);
    scene.set(
      "uGlow",
      spot.x,
      spot.y + body.lift * spot.side,
      Math.max(1, spot.side * 0.44),
      calm ? fire : fire * flicker,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const startToys = (room: Room, own: Edge, next: Edge, sheets: Sheets, now: number) => {
    toy.use();
    toy.set("uSize", width, height);
    toy.set("uLamp", pointer.x * width, pointer.y * height);
    toy.set("uOwn", own.t, own.seed);
    toy.set("uNext", next.t, next.seed);
    toy.set("uBack", ...room.back);
    toy.set("uTime", now / 1000);
    const rest = room.key === "gecko" && sheets[mood] ? sheets[mood] : sheets.rest;
    toy.texture("uRest", 0, rest!);
    toy.texture("uRestRelief", 1, sheets.relief!);
    toy.texture("uAct", 2, sheets.act ?? rest!);
    toy.texture("uActRelief", 3, sheets.actRelief ?? sheets.relief!);
    toy.texture("uGrain", 4, grain.texture);
  };

  const drawToy = (shots: Shot[], x: number, y: number, side: number, angle: number) => {
    const { weights, turns, cells } = packShots(shots);
    toy.list("uWeights", weights);
    toy.turns("uTurns", turns);
    toy.list("uCells", cells);
    toy.set("uAt", x, y);
    toy.set("uSide", side);
    toy.set("uTurn", Math.cos(angle), Math.sin(angle));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const drawRoom = (room: Room, own: Edge, next: Edge, now: number) => {
    drawScene(room, own, next, now);
    const sheets = room.stock?.sheets;
    if (!room.here || !sheets?.rest || !sheets.relief) return;
    startToys(room, own, next, sheets, now);
    if (room === end) {
      if (!pile) return;
      toy.set("uGrid", ...PILE_GRID, ...PILE_GRID);
      toy.set("uPress", 0, 0, 0);
      toy.set("uShear", 0);
      toy.set("uHeat", 0);
      toy.set("uFlat", 1);
      pile.bodies.forEach((one, i) => {
        const q = clamp(one.squash, -0.2, 0.2);
        toy.set("uSquash", 1 - q * 0.5, 1 + q);
        const turn = clamp(gaze.x * 0.25, -0.2, 0.2);
        const [from, span] = lens[scenes[i]!.key];
        toy.set("uLens", span / 900);
        const cell: Shot["cell"] = [i % PILE_GRID[0], Math.floor(i / PILE_GRID[0])];
        drawToy(
          [{ cell, turn, from, to: from + gaze.y * 0.3, weight: 1, act: false }],
          one.x,
          one.y,
          pile!.radius * 2.42,
          one.angle,
        );
      });
      return;
    }
    const { body, spot } = room;
    const key = room.key as SceneKey;
    const [pitch, span] = lens[key];
    toy.set("uLens", span / 900);
    toy.set("uGrid", ...restGrid(key), ...ACT_GRID);
    toy.set("uPress", ...body.pressAt, body.press);
    toy.set("uShear", body.shear);
    toy.set("uSquash", 1 - body.squash * 0.6, 1 + body.squash);
    toy.set("uHeat", key === "brace" ? body.act : 0);
    toy.set("uFlat", calm ? 0 : 1);
    const shots =
      key === "gecko"
        ? geckoShots(body.yaw, gaze.y)
        : toyShots(
            body.yaw,
            pitch,
            clamp(gaze.y * 0.45, -0.13, 0.13),
            body.act,
            Boolean(sheets.act && sheets.actRelief),
            key === "brace",
          );
    drawToy(shots, spot.x, spot.y + body.lift * spot.side, spot.side, 0);
  };

  const paint = (room: Room, clip: string) => {
    if (room.clip === clip) return;
    room.clip = clip;
    room.layer.style.clipPath = clip;
  };

  function tick(now: number) {
    if (signal.aborted) return;
    const raw = (now - before) / 1000;
    const dt = clamp(raw, 0.001, 0.034);
    before = now;
    let busy = false;
    if (refit) {
      refit = false;
      fitCanvas();
    }

    const at = scrollY;
    const base = Math.max(
      0,
      rooms.findLastIndex((room) => room.top <= at + 0.5),
    );
    const above = rooms[base + 1];
    const t = above ? clamp(1 - (above.top - at) / view, 0, 1) : 0;
    const rush = (at - lastScroll) / view;
    lastScroll = at;
    const shown = t > 0.5 ? base + 1 : base;
    if (shown !== current || !live) {
      current = shown;
      supply(current);
    }
    const front = rooms[shown]!.look.back;
    if (live && painted !== front) {
      painted = front;
      theme?.setAttribute("content", front);
      document.documentElement.style.background = front;
    }

    const ease = calm ? 1 : 1 - Math.exp(-dt / 0.09);
    gaze.x += (gaze.tx - gaze.x) * ease;
    gaze.y += (gaze.ty - gaze.y) * ease;
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    if (
      Math.abs(gaze.tx - gaze.x) +
        Math.abs(gaze.ty - gaze.y) +
        Math.abs(pointer.tx - pointer.x) +
        Math.abs(pointer.ty - pointer.y) >
      0.002
    )
      busy = true;

    if (now > moodEnds && mood !== "rest") mood = "rest";
    if (base === 0 && !calm) {
      if (mood !== "rest") busy = true;
      if (now > nextBlink) {
        if (mood === "rest") {
          mood = "blink";
          moodEnds = now + 120;
        }
        nextBlink = now + 2400 + Math.random() * 3200;
        busy = true;
      }
    }

    const edges = rooms.map((room, i): Edge => {
      if (i <= base) return OPEN;
      return i === base + 1 && t > 0 ? { t, seed: room.seed } : SHUT;
    });
    rooms.forEach((room, i) => {
      const edge = edges[i]!;
      if (live) {
        const next = edges[base + 1] ?? SHUT;
        if (i < base) paint(room, "inset(100%)");
        else if (i === base) paint(room, clipAbove(next, width, height, sway));
        else paint(room, clipBelow(edge, width, height, sway));
      }
      if (edge.t === 0) {
        if (room.here) leave(room);
        return;
      }
      if (i < base) return;
      if (!room.here && ready(room) && (edge.t > 0.45 || calm)) enter(room);
      if (room.letters && edge.t > 0.88 && live) {
        if (room.grow < 0) room.grow = 0;
        if (room.grow < 4) {
          room.grow += dt;
          busy = !calm || busy;
        }
      }
      room.layer.toggleAttribute("data-on", edge.t > 0.55);
      if (room === end || !room.here) return;
      if (small && !calm && !room.hopped && edge.t > 0.9) {
        room.hopped = true;
        if (room.body.goal === 0) room.body.fall = -0.9;
      }
      if (!calm) room.body.bounce += clamp(rush, -0.08, 0.08) * 6;
      const look =
        room.key === "gecko" ? clamp(gaze.x, -0.7, 0.7) : clamp(gaze.x * 0.72, -0.6, 0.6);
      if (stepBody(room.body, look, held?.room === room, dt)) busy = true;
      if (room.key === "brace" && room.body.act > 0 && !calm) busy = true;
    });

    if (pile && !calm) {
      stepPile(pile, dt, grip);
      if (grip || !isStill(pile)) busy = true;
    }

    if (!calm) stepTouch(dt, now);
    if (now < healing) busy = true;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.BLEND);
    drawRoom(rooms[base]!, OPEN, above ? edges[base + 1]! : SHUT, now);
    if (above && t > 0) drawRoom(above, edges[base + 1]!, SHUT, now);

    const lead = rooms[shown]!;
    if (!live && lead.letters && ready(lead)) {
      live = true;
      root.dataset.live = "";
      busy = true;
    }

    if (raw < 0.2) {
      frames++;
      if (raw > 0.0215) slow++;
    }
    if (frames >= 90) {
      if (slow > 50 && scale > 1.1) {
        quality *= 0.8;
        refit = true;
        busy = true;
      }
      frames = slow = 0;
    }

    running = busy;
    if (busy) requestAnimationFrame(tick);
  }

  const smooth = (room: Room) => {
    const tall = room.section.offsetHeight;
    const rest =
      room === first || room === end ? 0 : Math.min(tall * 0.14, Math.max(0, tall - view));
    scrollTo({ top: room.top + rest, behavior: calm ? "instant" : "smooth" });
  };

  const stroke = (x: number, y: number, last: { x: number; y: number } | null, firm: boolean) => {
    if (!last || calm) return;
    strokes.push({
      fx: last.x,
      fy: last.y,
      tx: x,
      ty: y,
      press: firm ? 0.95 : 0.55,
      radius: firm ? 40 : 32,
    });
    if (strokes.length > 6) strokes.shift();
    healing = performance.now() + HEAL_MS;
  };
  const point = (x: number, y: number) => {
    if (calm) return;
    pointer.tx = x / width;
    pointer.ty = y / height;
    gaze.tx = clamp((x / width - 0.5) * 1.9, -0.7, 0.7);
    gaze.ty = clamp((0.6 - y / view) * 0.8, -0.26, 0.26);
  };

  let last: { x: number; y: number } | null = null;
  addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch") return;
      const spot = { x: event.clientX, y: event.clientY };
      if (!held && !grip) {
        stroke(spot.x, spot.y, last, event.buttons > 0);
        point(spot.x, spot.y);
      }
      last = spot;
      wake();
    },
    { signal },
  );
  document.documentElement.addEventListener("pointerleave", () => (last = null), { signal });
  let finger: { x: number; y: number; across: boolean } | null = null;
  const onTouch = (event: TouchEvent) => {
    const one = event.touches[0];
    if (!one) return void (finger = null);
    const spot = { x: one.clientX, y: one.clientY };
    const start = finger ?? { ...spot, across: false };
    const across =
      start.across || Math.abs(spot.x - start.x) > Math.max(6, Math.abs(spot.y - start.y));
    if (across && !held && !grip) stroke(spot.x, spot.y, start, true);
    point(spot.x, spot.y);
    finger = across ? { ...spot, across } : start;
    wake();
  };
  for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const)
    addEventListener(type, onTouch, { passive: true, signal });

  for (const room of rooms) {
    const { toy: button } = room;
    if (!button) continue;
    let moved = 0;
    button.addEventListener(
      "pointerdown",
      (event) => {
        held = { room, x: event.clientX };
        moved = 0;
        const { spot, body } = room;
        body.pressAt = [
          (event.clientX - spot.x) / spot.side,
          -(event.clientY - spot.y) / spot.side,
        ];
        body.pressGoal = calm ? 0 : 1;
        if (event.pointerType === "mouse") button.setPointerCapture(event.pointerId);
        wake();
      },
      { signal },
    );
    button.addEventListener(
      "pointermove",
      (event) => {
        if (held?.room !== room) return;
        const move = event.clientX - held.x;
        held.x = event.clientX;
        moved += Math.abs(move);
        room.body.drag = clamp(room.body.drag + move / 240, -1.2, 1.2);
        if (!calm) room.body.sway += move * 0.012;
        if (moved > 12) room.body.pressGoal = 0;
        wake();
      },
      { signal },
    );
    button.addEventListener(
      "click",
      (event) => {
        if (event.detail && moved > 12) return;
        const { body } = room;
        if (!calm) body.bounce -= 3.4;
        if (room === first) {
          mood = "laugh";
          moodEnds = performance.now() + 1100;
          if (calm) setTimeout(wake, 1120);
        } else {
          body.goal = body.goal ? 0 : 1;
          if (calm) body.act = body.goal;
        }
        wake();
      },
      { signal },
    );
  }

  const pit = end.layer;
  let from = { x: 0, y: 0 };
  const inPit = (event: PointerEvent) =>
    pile && !(event.target as Element).closest("a")
      ? bodyAt(pile, event.clientX, event.clientY)
      : null;
  pit.addEventListener(
    "pointerdown",
    (event) => {
      const body = inPit(event);
      if (!body) return;
      pit.setPointerCapture(event.pointerId);
      from = { x: event.clientX, y: event.clientY };
      grip = { body, ...from };
      wake();
    },
    { signal },
  );
  pit.addEventListener(
    "pointermove",
    (event) => {
      if (grip) grip = { ...grip, x: event.clientX, y: event.clientY };
      else pit.style.cursor = inPit(event) ? "grab" : "";
      wake();
    },
    { signal },
  );
  pit.addEventListener(
    "pointerup",
    (event) => {
      if (!grip || !pile) return;
      const index = pile.bodies.indexOf(grip.body);
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < 8) smooth(rooms[index]!);
      grip = null;
      wake();
    },
    { signal },
  );
  for (const type of ["pointerup", "pointercancel"] as const)
    addEventListener(
      type,
      () => {
        if (held) held.room.body.pressGoal = 0;
        held = null;
        if (type === "pointercancel") grip = null;
        wake();
      },
      { signal },
    );

  addEventListener(
    "keydown",
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      const next = step && rooms[current + step];
      if (next) smooth(next);
    },
    { signal },
  );
  addEventListener(
    "focusin",
    ({ target }) => {
      if (!(target instanceof Element) || !target.matches(":focus-visible")) return;
      const room = rooms.find(({ section }) => section.contains(target));
      if (room && room !== rooms[current])
        scrollTo({ top: room === first ? 0 : room.top + 1, behavior: "instant" });
    },
    { signal },
  );
  addEventListener("scroll", wake, { passive: true, signal });
  document.addEventListener("visibilitychange", wake, { signal });
  let settle: ReturnType<typeof setTimeout>;
  const observer = new ResizeObserver(() => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      measure();
      supply(current);
      wake();
    }, 60);
  });
  measure();
  observer.observe(canvas);
  for (const { toy: button } of rooms) if (button) observer.observe(button);
  const blinks = setInterval(() => current === 0 && !calm && wake(), 700);
  supply(0);
  wake();

  return () => {
    stop.abort();
    observer.disconnect();
    clearTimeout(settle);
    clearInterval(blinks);
    for (const room of rooms) {
      room.stock?.drop();
      room.layer.style.clipPath = "";
    }
    delete root.dataset.live;
    document.documentElement.style.background = "";
    theme?.setAttribute("content", first.look.back);
  };
}
