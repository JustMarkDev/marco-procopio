import { createPropTest, gen, property } from "@anomaly/tear/pbt";
import { expect, test } from "vite-plus/test";

import { ITALIAN } from "./language";

const propTest = createPropTest(() => test, "vp test run");
const italian = new RegExp(`^(?:${ITALIAN.value})$`);

const language = gen.constantFrom("it", "IT", "en", "EN", "fr", "de", "es", "zh");
const region = gen.option(gen.constantFrom("IT", "CH", "US", "GB", "FR", "CN"));
const weight = gen.option(gen.constantFrom("1", "0.9", "0.8", "0.5"));
const tag = gen
  .tuple(language, region, weight)
  .map(([lang, r, q]) => lang + (r ? `-${r}` : "") + (q ? `;q=${q}` : ""));
const header = gen.array(tag, { minLength: 0, maxLength: 6 }).map((tags) => tags.join(", "));

const firstItOrEn = (h: string) =>
  h
    .split(",")
    .map((t) => t.trim().split(";")[0]!.split("-")[0]!.toLowerCase())
    .find((p) => p === "it" || p === "en");

propTest(
  "Accept-Language routing follows the first it/en tag",
  { maxRuns: 200 },
  property(header, (h, cx) => {
    const first = firstItOrEn(h);
    cx.collect(first ?? "none");
    expect(italian.test(h), "first-it-en-tag").toBe(first === "it");
  }),
);
