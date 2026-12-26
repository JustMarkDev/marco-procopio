import type { SceneKey } from "@/lib/scenes";

import { createTexture, type GL } from "./gl";

export const YAWS = [-0.7, -0.5, -0.32, -0.16, 0, 0.16, 0.32, 0.5, 0.7];
export const PITCHES = [0.21, 0, -0.21];
export const TOY_STEP = 0.16;
export const ACT_FRAMES = 14;
export const PILE_GRID = [4, 2] as const;

const REST_GRID = { gecko: [9, 3], toy: [6, 3] } as const;
export const ACT_GRID = [5, 3] as const;
export const restGrid = (key: SceneKey) => REST_GRID[key === "gecko" ? "gecko" : "toy"];

export type Sheets = Record<string, WebGLTexture | undefined>;

const frame = () => new Promise<number>(requestAnimationFrame);

const wait = (signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, 1000);
    signal.addEventListener("abort", done, { once: true });
  });

async function loadSheet(gl: GL, name: string, rows: number, signal: AbortSignal) {
  const response = await fetch(`/clay/${name}.webp`, { signal });
  if (!response.ok) throw new Error(`${name} responded ${response.status}`);
  const sheet = await createImageBitmap(await response.blob(), {
    premultiplyAlpha: "premultiply",
    colorSpaceConversion: "none",
  });
  const texture = createTexture(gl);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, sheet.width, sheet.height);
  const tall = sheet.height / rows;
  for (let row = 0; row < rows; row++) {
    const strip =
      rows === 1 ? sheet : await createImageBitmap(sheet, 0, row * tall, sheet.width, tall);
    await frame();
    if (signal.aborted) break;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row * tall, gl.RGBA, gl.UNSIGNED_BYTE, strip);
    strip.close();
  }
  sheet.close();
  return texture;
}

export function loadSheets(gl: GL, key: SceneKey | "pile", small: boolean, wake: () => void) {
  const sheets: Sheets = {};
  const stop = new AbortController();
  const load = async (slot: string, name: string, rows: number) => {
    while (!stop.signal.aborted) {
      try {
        const texture = await loadSheet(gl, name, rows, stop.signal);
        if (stop.signal.aborted) gl.deleteTexture(texture);
        else sheets[slot] = texture;
        wake();
        return;
      } catch (error) {
        if (stop.signal.aborted) return;
        console.error(error);
        await wait(stop.signal);
      }
    }
  };
  const run = async () => {
    if (key === "pile")
      return Promise.all([load("rest", "pile", 1), load("relief", "pile-relief", 1)]);
    const { [1]: rows } = restGrid(key);
    await Promise.all([
      load("rest", `${key}-rest${small ? "-s" : ""}`, rows),
      load("relief", `${key}-relief`, 1),
    ]);
    if (key === "gecko") {
      await load("blink", "gecko-blink", 1);
      await load("laugh", "gecko-laugh", rows);
    } else
      await Promise.all([load("act", `${key}-act`, 1), load("actRelief", `${key}-act-relief`, 1)]);
  };
  run().catch((error) => stop.signal.aborted || console.error(error));
  return {
    sheets,
    drop: () => {
      stop.abort();
      for (const [slot, texture] of Object.entries(sheets)) {
        gl.deleteTexture(texture!);
        delete sheets[slot];
      }
    },
  };
}
