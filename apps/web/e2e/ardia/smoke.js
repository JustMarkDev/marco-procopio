// Ardia browser smoke test for the portfolio.
//
// Run through `bun run test:e2e` (e2e/run.sh opens the tab and calls
// `ardia browse script`). The script runs outside the page: every `page.*`
// call is a browse command, so keep DOM work inside `page.evaluate`.
//
// It is language-agnostic on purpose: Ardia uses the real browser's
// Accept-Language, so the site may render English or Italian.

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

// Home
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

const nav = await p.evaluate(() =>
  [...document.querySelectorAll('nav[aria-label="Pages"] a')].map((link) => ({
    href: link.getAttribute("href"),
    label: (link.textContent || "").trim(),
  })),
);
assert(nav.length === 4, `expected 4 page links, got ${nav.length}`);
assert(
  nav.every((link) => link.label.length > 0),
  `expected every page link to have a label, got ${JSON.stringify(nav)}`,
);
assert(
  nav.map((link) => link.href).join(",") === "/,/work,/me,/about",
  `unexpected page links: ${JSON.stringify(nav.map((link) => link.href))}`,
);
ok("page navigation has index, work, me and about");

const homeLinks = await p.evaluate(() =>
  [...document.querySelectorAll("main a[href]")].map((link) => link.getAttribute("href")),
);
assert(
  homeLinks.includes("mailto:procopiomarco@protonmail.com"),
  "the home page is missing the email link",
);
assert(
  homeLinks.includes("https://github.com/JustMarkDev"),
  "the home page is missing the GitHub link",
);
assert(
  homeLinks.includes("https://www.linkedin.com/in/justmark"),
  "the home page is missing the LinkedIn link",
);
assert(
  homeLinks.some((href) => /^\/Marco_Procopio_CV_(EN|IT)\.pdf$/.test(href || "")),
  `the home page is missing the CV download, got ${JSON.stringify(homeLinks)}`,
);
ok("home contact links and CV are present");

// Navigation
await p.click('nav[aria-label="Pages"] a[href="/work"]');
await waitForPath("/work");
ok("clicking work reaches /work");

const workHeading = await p.evaluate(() =>
  (document.querySelector("h1")?.textContent || "").trim(),
);
assert(
  workHeading.includes("Work") || workHeading.includes("Lavori"),
  `expected the work heading, got "${workHeading}"`,
);
const currentPage = await p.evaluate(
  () =>
    document
      .querySelector('nav[aria-label="Pages"] a[aria-current="page"]')
      ?.getAttribute("href") ?? null,
);
assert(currentPage === "/work", `expected /work to be marked current, got ${currentPage}`);
ok("work page renders and its nav link is current");

const rows = await p.evaluate(() =>
  [...document.querySelectorAll("main ul li")].map((item) => {
    // The first span is the decorative rule above the row; the name is the
    // first span with text in it.
    const name = Array.from(item.querySelectorAll("span")).find((span) =>
      (span.textContent || "").trim(),
    );
    const link = item.querySelector("a");
    return {
      name: name ? (name.textContent || "").trim() : "",
      href: link ? link.getAttribute("href") : null,
    };
  }),
);
const rowByName = new Map(rows.map((row) => [row.name, row.href]));

const expectedRows = {
  "Database Contatti": null,
  "Music Companion": "https://music-companion-orcin.vercel.app",
  "sergioprocopio.it": "https://sergioprocopio.it",
  "Satisfactory Optimizer": "https://github.com/JustMarkDev/satisfactory-start-optimizer",
  "T3 Code & Raycast": "https://github.com/pulls?q=is%3Apr+is%3Amerged+author%3AJustMarkDev",
};

assert(rows.length === 5, `expected 5 project rows, got ${rows.length}`);
for (const [name, href] of Object.entries(expectedRows)) {
  assert(rowByName.has(name), `the work page is missing the "${name}" row`);
  assert(
    rowByName.get(name) === href,
    `expected "${name}" to link to ${href}, got ${rowByName.get(name)}`,
  );
}
ok("project rows link to the published projects");
ok("the private Database Contatti row is not a link");

await p.click('nav[aria-label="Pages"] a[href="/about"]');
await waitForPath("/about");
ok("clicking about reaches /about");

const aboutHeading = await p.evaluate(() =>
  (document.querySelector("h1")?.textContent || "").trim(),
);
assert(
  aboutHeading.includes("ciao") || aboutHeading.includes("scrivimi"),
  `expected the about heading, got "${aboutHeading}"`,
);
ok("about page renders");

await p.click('nav[aria-label="Pages"] a[href="/"]');
await waitForPath("/");
ok("clicking index returns to the home page");

say(`# ${checks} assertions passed`);
