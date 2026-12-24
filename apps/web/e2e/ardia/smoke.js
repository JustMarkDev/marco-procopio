const p = globalThis.page;
const say = globalThis.log ?? ((...args) => globalThis.console.log(...args));
const sleep = globalThis.sleep;

if (!p) throw new Error("page is missing: run this through `ardia browse script`");

let checks = 0;

function ok(message) {
  checks += 1;
  say(`ok ${checks} - ${message}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const start = new URL(await p.url());
const origin = start.origin;

function pathOf(url) {
  const parsed = new URL(url, origin);
  return parsed.pathname.replace(/\/+$/, "") || "/";
}

async function waitForPath(path, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const current = await p.url();
    if (pathOf(current) === path) return;
    if (Date.now() > deadline) {
      throw new Error(`expected to reach ${path}, but the page is still at ${current}`);
    }
    await sleep(100);
  }
}

assert(pathOf(start.href) === "/", `the test tab should start on the home page, got ${start.href}`);
ok("home page opened");

const lang = await p.evaluate(() => document.documentElement.getAttribute("lang"));
assert(lang === "en" || lang === "it", `expected the html lang to be en or it, got ${lang}`);
ok(`html lang is ${lang}`);

const title = await p.title();
assert(
  title.includes("Marco Procopio"),
  `expected the title to name Marco Procopio, got "${title}"`,
);
ok("document title names Marco Procopio");

const heading = await p.evaluate(() =>
  (document.querySelector("h1")?.textContent || "").replace(/\s+/g, " ").trim(),
);
assert(
  heading.includes("Marco") && heading.includes("Procopio"),
  `expected the home h1 to name Marco Procopio, got "${heading}"`,
);
ok("home hero names Marco Procopio");

const scenes = await p.evaluate(() =>
  [...document.querySelectorAll("[data-scene]")].map((section) => ({
    name: (section.querySelector("[data-title]")?.textContent || "").replace(/\s+/g, " ").trim(),
    line: (section.querySelector(".line")?.textContent || "").trim(),
    links: [...section.querySelectorAll("a[href]")].map((link) => link.getAttribute("href")),
  })),
);
const expected = [
  ["Marco Procopio", "mailto:procopiomarco@protonmail.com"],
  ["Mekko", "mailto:procopiomarco@protonmail.com?subject=Mekko"],
  ["Cobalt", "https://cobaltforge.dev"],
  ["Music Companion", "https://music-companion-orcin.vercel.app"],
  ["Sergio Procopio", "https://sergioprocopio.it"],
  ["Database Contatti", "https://github.com/JustMarkDev/database-contatti"],
  ["Satisfactory Start Optimizer", "https://github.com/JustMarkDev/satisfactory-start-optimizer"],
  [lang === "it" ? "Parliamone" : "Let’s talk", "https://www.linkedin.com/in/justmark"],
];
assert(
  scenes.map((scene) => scene.name).join() === expected.map(([name]) => name).join(),
  `unexpected scenes: ${JSON.stringify(scenes.map((scene) => scene.name))}`,
);
ok("scenes are in the right order");
expected.forEach(([name, href], i) => {
  assert(scenes[i].line, `${name} has no description`);
  assert(scenes[i].links.includes(href), `${name} should link to ${href}`);
});
ok("every scene has a description and its link");

const cv = scenes[0].links.find((href) => /^\/Marco_Procopio_CV_(EN|IT)\.pdf$/.test(href));
assert(cv, `the first scene is missing the CV, got ${JSON.stringify(scenes[0].links)}`);
const cvStatus = await p.evaluate(async (href) => (await fetch(href)).status, cv);
assert(cvStatus === 200, `the CV responded ${cvStatus}`);
ok("the CV can be downloaded");

const webgl = await p.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  return Boolean(gl?.getExtension("EXT_color_buffer_float"));
});
if (webgl) {
  const deadline = Date.now() + 20_000;
  const isLive = () => p.evaluate(() => "live" in document.querySelector("main").dataset);
  while (!(await isLive())) {
    assert(Date.now() < deadline, "the WebGL stage did not start");
    await sleep(150);
  }
  ok("the WebGL stage starts");
}

await p.evaluate(() =>
  scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }),
);
await sleep(700);
await p.click('a[href="/me"]');
await waitForPath("/me");
const meHeading = await p.evaluate(() => (document.querySelector("h1")?.textContent || "").trim());
assert(meHeading, "the /me page has no heading");
ok("the last scene leads to /me");

const shelf = await p.evaluate(() => ({
  play: Boolean(document.querySelector(".controls .play")),
  song: (document.querySelector("audio")?.src || "").startsWith("https://"),
  films: [...document.querySelectorAll(".films li")].map((film) => film.textContent.trim()),
}));
if (shelf.play) {
  assert(shelf.song, "the player has no song");
  ok("the music player has a song");
}
if (shelf.films.length) {
  assert(shelf.films[0] === "Interstellar", `unexpected first film: ${shelf.films[0]}`);
  ok("the favourite films are in order");
}

await p.click('main a[href="/"]');
await waitForPath("/");
ok("/me leads back to the projects");

for (const old of ["/work", "/about"]) {
  await p.goto(`${origin}${old}`);
  await waitForPath("/");
}
ok("the old pages lead to the home page");

for (const [width, height] of [
  [320, 568],
  [360, 640],
  [412, 780],
]) {
  await p.setViewportSize({ width, height });
  await p.goto(`${origin}/`);
  await sleep(900);
  for (const zoom of [1, 1.15, 1.3]) {
    const broken = await p.evaluate(async (zoom) => {
      if (zoom > 1) {
        const texts = document.querySelectorAll(".line, .body, .actions a, .title-word");
        const sizes = [...texts].map((text) => {
          const fit = text.closest(".title")?.style.getPropertyValue("--fit") || 1;
          return Number.parseFloat(getComputedStyle(text).fontSize) / Number(fit);
        });
        const before = Number(document.body.dataset.zoom ?? 1);
        document.body.dataset.zoom = zoom;
        texts.forEach((text, i) => {
          text.style.fontSize = `calc(${(sizes[i] * zoom) / before}px * var(--fit, 1))`;
        });
        await new Promise((done) => setTimeout(done, 250));
      }
      const live = "live" in document.querySelector("main").dataset;
      return [...document.querySelectorAll("[data-layer]")].flatMap((layer) => {
        const range = document.createRange();
        const title = layer.querySelector("[data-title]");
        range.selectNodeContents(title);
        const letters = range.getBoundingClientRect();
        const words = layer.querySelector(".words").getBoundingClientRect();
        const toy = layer.querySelector("[data-toy]")?.getBoundingClientRect();
        const right = Math.max(
          ...[...layer.querySelectorAll(".words *")].map((e) => e.getBoundingClientRect().right),
        );
        const name = title.textContent;
        return [
          (live || zoom === 1) && letters.right > innerWidth && `${name}: title cut`,
          right > innerWidth && `${name}: text cut on the right`,
          words.bottom > innerHeight && `${name}: text cut at the bottom`,
          toy && toy.top < title.getBoundingClientRect().bottom - 1 && `${name}: toy over title`,
          toy && toy.bottom > words.top + 1 && `${name}: toy over text`,
        ].filter(Boolean);
      });
    }, zoom);
    assert(!broken.length, `${width}x${height}, text x${zoom}: ${broken.join(", ")}`);
  }
}
ok("nothing is cut or overlaps on phones, even with larger text");

say(`# ${checks} assertions passed`);
