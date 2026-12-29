(() => {
  const { scenes: list, end, watch, close } = window.TESTI;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none)").matches;
  const small = Math.min(innerWidth, innerHeight) < 760;
  const main = document.getElementById("scenes");
  const at = (name) => `assets/plastilina/${name}.webp`;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const anchors = (links) =>
    links
      .map(([text, href, kind]) => `<a href="${href}"${kind ? ` class="${kind}"` : ""}>${text}</a>`)
      .join("");

  main.innerHTML = list
    .map((entry, i) => {
      const [back, ink, type] = entry.look;
      const tag = i ? "h2" : "h1";
      const media = entry.film
        ? `<video data-src="${entry.film}" poster="${entry.poster}" muted loop playsinline preload="none"${calm ? " controls" : ""} aria-label="${entry.name}"></video>`
        : entry.still
          ? `<img data-src="${entry.still}" alt="${entry.name}" />`
          : "";
      return `<section class="scene" data-key="${entry.key}" style="--back:${back};--ink:${ink};--type:${type};--size:${entry.size}"><div class="fixed">
        <${tag} class="title" aria-label="${entry.name}"></${tag}>
        ${media ? `<div class="film" id="film-${entry.key}">${media}</div>` : ""}
        <button class="toy" type="button" aria-label="${entry.toy}"><canvas></canvas></button>
        <div class="words"><div class="left"><p class="pitch">${entry.pitch}</p></div>
        <div class="right"><p>${entry.proof}</p><div class="links">${media ? `<button type="button" class="watch" aria-expanded="false" aria-controls="film-${entry.key}">${watch}</button>` : ""}${anchors(entry.links)}</div></div></div>
      </div></section>`;
    })
    .join("");
  document.getElementById("end").innerHTML =
    `<h2>${end.title}</h2><div><p class="pitch">${end.pitch}</p><p>${end.body}</p><div class="links">${anchors(end.links)}</div></div>`;

  const fit = () => {
    const tall = innerWidth <= 760;
    for (const title of document.querySelectorAll(".title")) {
      const name = title.getAttribute("aria-label");
      const lines = tall ? name.split(" ") : [name];
      title.innerHTML = lines.map((line) => `<span aria-hidden="true">${line}</span>`).join("");
      const room = title.clientWidth;
      const cap = innerHeight * (tall ? 0.17 : 0.35);
      for (const span of title.children) {
        span.style.fontSize = "100px";
        span.style.fontSize = `${Math.min(cap, (100 * room) / span.offsetWidth)}px`;
      }
    }
  };

  const YAW = [-0.9, -0.7, -0.5, -0.32, -0.16, 0, 0.16, 0.32, 0.5, 0.7, 0.9];
  const PITCH = [0.42, 0.21, 0, -0.21, -0.42];
  const nearest = (table, value) =>
    table.reduce(
      (best, item, i) => (Math.abs(item - value) < Math.abs(table[best] - value) ? i : best),
      0,
    );
  const image = (src) => {
    const item = new Image();
    item.src = src;
    return item;
  };
  const ready = (item) => item && item.complete && item.naturalWidth > 0;
  const size = small ? "-s" : "";
  const scenes = [...main.children].map((section, i) => ({
    section,
    entry: list[i],
    button: section.querySelector(".toy"),
    canvas: section.querySelector("canvas"),
    watch: section.querySelector(".watch"),
    media: section.querySelector(".film > *"),
    act: calm ? 1 : 0,
    goal: calm ? 1 : 0,
    met: false,
    drag: 0,
    shown: "",
    sheets: null,
  }));
  const gecko = scenes[0];
  let mood = "ok";

  const load = (scene) => {
    if (scene.sheets) return;
    const { key } = scene.entry;
    scene.sheets =
      key === "gecko"
        ? { ok: image(at(`gecko-ok${size}`)), blink: null, parla: null }
        : { still: image(at(`${key}-fermo${size}`)), move: image(at(`${key}-moto`)) };
    for (const sheet of Object.values(scene.sheets)) if (sheet) sheet.onload = wake;
    if (key === "gecko")
      scene.sheets.ok.onload = () => {
        wake();
        for (const name of ["blink", "parla"]) scene.sheets[name] = image(at(`gecko-${name}`));
      };
  };

  const gaze = { x: 0, y: 0, tx: 0, ty: 0 };
  let held = null;
  const pick = (scene, travel) => {
    const { sheets, entry } = scene;
    if (entry.key === "gecko") {
      const sheet = ready(sheets[mood]) ? sheets[mood] : sheets.ok;
      const side = sheet.naturalWidth / YAW.length;
      return [
        sheet,
        side,
        nearest(YAW, clamp(gaze.x + scene.drag, -0.9, 0.9)),
        nearest(PITCH, gaze.y),
      ];
    }
    const lean = touch ? -travel * 1.5 : gaze.x * 0.72;
    const col = Math.round(clamp((lean + scene.drag) / 0.16, -4, 4)) + 4;
    const step = Math.round(scene.act * 6);
    const moving = step > 0 && step < 6 && ready(sheets.move);
    const sheet = moving ? sheets.move : sheets.still;
    return [sheet, sheet.naturalWidth / 9, col, moving ? step - 1 : scene.act > 0.5 ? 0 : 1];
  };
  const paint = () => {
    for (const scene of scenes) {
      const box = scene.section.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight || !scene.sheets) continue;
      const [sheet, side, col, row] = pick(scene, box.top / box.height + 0.18);
      if (!ready(sheet)) continue;
      const wide = Math.round(scene.button.clientWidth * Math.min(devicePixelRatio, 2));
      const stamp = `${sheet.src}/${col}/${row}/${wide}`;
      if (scene.shown === stamp) continue;
      scene.shown = stamp;
      scene.canvas.width = scene.canvas.height = wide;
      const ctx = scene.canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(sheet, col * side, row * side, side, side, 0, 0, wide, wide);
    }
  };

  let running = false;
  let before = 0;
  const tick = (now) => {
    const gap = Math.min(50, now - before);
    before = now;
    const ease = calm ? 1 : 1 - Math.exp(-gap / 90);
    gaze.x += (gaze.tx - gaze.x) * ease;
    gaze.y += (gaze.ty - gaze.y) * ease;
    let busy = Math.abs(gaze.tx - gaze.x) + Math.abs(gaze.ty - gaze.y) > 0.01;
    for (const scene of scenes) {
      if (scene.act !== scene.goal && ready(scene.sheets?.still)) {
        const step = calm ? 1 : gap / 620;
        scene.act =
          scene.goal > scene.act
            ? Math.min(scene.goal, scene.act + step)
            : Math.max(scene.goal, scene.act - step);
        busy = true;
      }
      if (scene.drag && held?.scene !== scene) {
        scene.drag = Math.abs(scene.drag) < 0.02 ? 0 : scene.drag * (1 - ease);
        busy = true;
      }
    }
    paint();
    running = busy;
    if (busy) requestAnimationFrame(tick);
  };
  function wake() {
    if (running) return;
    running = true;
    before = performance.now();
    requestAnimationFrame(tick);
  }

  const face = (next, time) => {
    if (mood === "parla" && next === "blink") return;
    mood = next;
    wake();
    clearTimeout(face.back);
    face.back = setTimeout(() => {
      mood = "ok";
      wake();
    }, time);
  };
  const blink = () => {
    if (gecko.section.getBoundingClientRect().bottom > 0) face("blink", 130);
    setTimeout(blink, 2600 + Math.random() * 3200);
  };
  if (!calm) setTimeout(blink, 2400);

  const squash = (scene) => {
    scene.button.classList.remove("squash");
    scene.button.getBoundingClientRect();
    scene.button.classList.add("squash");
  };
  const poke = (scene) => {
    squash(scene);
    if (scene === gecko) face("parla", 1100);
    else scene.goal = scene.goal ? 0 : 1;
    wake();
  };

  const show = (scene, open) => {
    scene.section.classList.toggle("open", open);
    scene.watch.setAttribute("aria-expanded", open);
    scene.watch.textContent = open ? close : watch;
    const { media } = scene;
    if (open && media.dataset.src) {
      media.src = media.dataset.src;
      delete media.dataset.src;
      if (media.play)
        media.addEventListener("loadedmetadata", () => (media.currentTime = scene.entry.start), {
          once: true,
        });
    }
    if (!media.play) return;
    if (open && !calm) media.play().catch(() => {});
    if (!open) media.pause();
  };

  for (const scene of scenes) {
    const { button, section } = scene;
    let moved = 0;
    button.addEventListener("pointerdown", (event) => {
      held = { scene, x: event.clientX };
      moved = 0;
      if (event.pointerType === "mouse") button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", (event) => {
      if (held?.scene !== scene) return;
      const move = event.clientX - held.x;
      held.x = event.clientX;
      moved += Math.abs(move);
      scene.drag = clamp(scene.drag + move / 220, -1.4, 1.4);
      wake();
    });
    button.addEventListener("click", (event) => {
      if (event.detail && moved > 12) return;
      if (section.classList.contains("open")) show(scene, false);
      else poke(scene);
    });
    scene.watch?.addEventListener("click", () => {
      show(scene, !section.classList.contains("open"));
    });
  }
  for (const type of ["pointerup", "pointercancel"])
    addEventListener(type, () => {
      held = null;
      wake();
    });
  addEventListener("pointermove", (event) => {
    if (held) return;
    gaze.tx = clamp((event.clientX / innerWidth - 0.5) * 2.1, -0.9, 0.9);
    gaze.ty = clamp((0.62 - event.clientY / innerHeight) * 1.05, -0.42, 0.42);
    wake();
  });

  const places = () => [...scenes.map((scene) => scene.section), document.getElementById("pit")];
  const stop = (section) => section.offsetTop + (section.id ? 0 : section.offsetHeight * 0.18);
  const go = (section) =>
    scrollTo({
      top: section === main.firstElementChild ? 0 : stop(section),
      behavior: calm ? "instant" : "smooth",
    });
  const current = () => {
    const middle = scrollY + innerHeight / 2;
    return places().findLastIndex((section) => section.offsetTop <= middle);
  };
  addEventListener("keydown", (event) => {
    if (event.target.closest("video") || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape")
      for (const scene of scenes) if (scene.section.matches(".open")) show(scene, false);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const next = step && places()[current() + step];
    if (next) go(next);
  });
  addEventListener("focusin", (event) => {
    const section = event.target.closest(".scene");
    if (section && event.target.matches(":focus-visible") && places()[current()] !== section)
      scrollTo({ top: stop(section), behavior: "instant" });
  });
  addEventListener(
    "scroll",
    () => {
      if (touch) {
        gaze.tx = Math.sin(scrollY / 130) * 0.6;
        gaze.ty = clamp(-scrollY / innerHeight, -0.3, 0);
      }
      wake();
    },
    { passive: true },
  );
  addEventListener("resize", () => {
    fit();
    for (const scene of scenes) scene.shown = "";
    wake();
  });
  fit();
  void document.fonts.load('100px "Bagel Fat One"').then(fit);

  const byNode = (node) => scenes.find((scene) => scene.section === node);
  const near = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries)
        if (isIntersecting) {
          load(byNode(target));
          near.unobserve(target);
        }
    },
    { rootMargin: "150% 0px" },
  );
  const seen = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, intersectionRatio, target } of entries) {
        const scene = byNode(target);
        if (intersectionRatio > 0.28 && !scene.met) {
          scene.met = true;
          scene.goal = 1;
          wake();
        }
        if (!isIntersecting && target.matches(".open")) show(scene, false);
      }
    },
    { threshold: [0, 0.3] },
  );
  for (const { section } of scenes) {
    near.observe(section);
    seen.observe(section);
  }

  const pit = document.getElementById("pit");
  const pile = document.getElementById("pile");
  const start = () => {
    const { Engine, Bodies, Composite, Body, Query } = Matter;
    const engine = Engine.create();
    const width = pit.clientWidth;
    const height = pit.clientHeight;
    const dpr = Math.min(devicePixelRatio, 1.5);
    pile.width = width * dpr;
    pile.height = height * dpr;
    const ctx = pile.getContext("2d");
    const unit = Math.min(width / (width < 760 ? 2.7 : 4.1), height / 2.3, 400);
    const toys = list.map(({ key }, i) => {
      const body = Bodies.circle(
        width * (0.14 + 0.72 * ((i * 0.618) % 1)),
        calm ? height - unit : -unit * (0.6 + i * 0.7),
        unit * 0.41,
        { restitution: 0.35, friction: 0.4, frictionAir: 0.008, angle: (i % 5) * 0.16 - 0.32 },
      );
      body.clay = image(at(`${key}-pila`));
      body.scene = scenes[i].section;
      return body;
    });
    const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true });
    Composite.add(engine.world, [
      ...toys,
      wall(width / 2, height + 40, width * 2, 80),
      wall(-40, 0, 80, height * 14),
      wall(width + 40, 0, 80, height * 14),
    ]);
    let grip = null;
    const point = (event) => {
      const box = pile.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    pile.addEventListener("pointerdown", (event) => {
      const from = point(event);
      const body = Query.point(toys, from)[0];
      if (!body) return;
      event.preventDefault();
      pile.setPointerCapture(event.pointerId);
      grip = { body, at: from, from };
    });
    pile.addEventListener("pointermove", (event) => {
      if (grip) grip.at = point(event);
    });
    pile.addEventListener("pointerup", () => {
      if (grip && Math.hypot(grip.at.x - grip.from.x, grip.at.y - grip.from.y) < 6)
        go(grip.body.scene);
      grip = null;
    });
    pile.addEventListener("pointercancel", () => (grip = null));
    let visible = true;
    new IntersectionObserver(([state]) => {
      const was = visible;
      visible = state.isIntersecting;
      if (visible && !was) requestAnimationFrame(loop);
    }).observe(pit);
    let last = performance.now();
    let owed = 0;
    const loop = (now = last) => {
      if (!visible) return;
      owed = Math.min(50, owed + now - last);
      last = now;
      for (; owed >= 16; owed -= 16) {
        if (grip)
          Body.setVelocity(grip.body, {
            x: (grip.at.x - grip.body.position.x) * 0.22,
            y: (grip.at.y - grip.body.position.y) * 0.22,
          });
        Engine.update(engine, 16);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (const body of toys) {
        if (!ready(body.clay)) continue;
        ctx.save();
        ctx.translate(body.position.x, body.position.y);
        ctx.rotate(body.angle);
        ctx.drawImage(body.clay, -unit / 2, -unit / 2, unit, unit);
        ctx.restore();
      }
      requestAnimationFrame(loop);
    };
    loop();
  };
  new IntersectionObserver(
    ([state], self) => {
      if (!state.isIntersecting) return;
      self.disconnect();
      start();
    },
    { threshold: 0.25 },
  ).observe(pit);
})();
