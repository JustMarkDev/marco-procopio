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
  ["Cobalt", "https://github.com/JustMarkDev/cobalt"],
  ["Music Companion", "https://music-companion-orcin.vercel.app"],
  ["Sergio Procopio", "https://sergioprocopio.it"],
  ["Database Contatti", "https://github.com/JustMarkDev/database-contatti"],
  ["Satisfactory Start Optimizer", "https://github.com/JustMarkDev/satisfactory-start-optimizer"],
  [lang === "it" ? "Mi prendi?" : "Pick me", "https://www.linkedin.com/in/justmark"],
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

await p.click('main a[href="/"]');
await waitForPath("/");
ok("/me leads back to the projects");

for (const old of ["/work", "/about"]) {
  await p.goto(`${origin}${old}`);
  await waitForPath("/");
}
ok("the old pages lead to the home page");

say(`# ${checks} assertions passed`);
