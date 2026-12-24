import { createProgram, createTarget, createTexture, drawTo, dropTarget, type GL } from "./gl";
import { blurSource, pillowSource } from "./shaders";

export type Letters = {
  texture: WebGLTexture;
  box: [x: number, y: number, width: number, height: number];
  puff: number;
  drop: () => void;
};

type Glyph = { text: string; x: number; y: number };

export function fitTitle(title: HTMLElement) {
  title.style.removeProperty("--fit");
  const range = document.createRange();
  range.selectNodeContents(title);
  const fit = title.clientWidth / range.getBoundingClientRect().width;
  if (fit < 0.999) title.style.setProperty("--fit", String(fit));
}

function readGlyphs(title: HTMLElement) {
  const glyphs: (Glyph & { size: number; font: string })[] = [];
  const range = document.createRange();
  const probe = document.createElement("canvas").getContext("2d")!;
  for (const word of title.querySelectorAll<HTMLElement>("[data-word]")) {
    const node = word.firstChild!;
    const style = getComputedStyle(word);
    const fontAt = (size: number) => `${style.fontWeight} ${size}px ${style.fontFamily}`;
    const told = Number.parseFloat(style.fontSize);
    const spacing = Number.parseFloat(style.letterSpacing) || 0;
    probe.font = fontAt(told);
    range.selectNodeContents(word);
    const real = range.getBoundingClientRect().width;
    const ratio =
      real / (probe.measureText(word.textContent).width + spacing * word.textContent.length);
    const size = Math.abs(ratio - 1) > 0.03 ? told * ratio : told;
    const font = fontAt(size);
    probe.font = font;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = probe.measureText("M");
    const box = word.getBoundingClientRect();
    const y = (box.top + box.bottom) / 2 + (up - down) / 2;
    word.textContent.split("").forEach((text, i) => {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      glyphs.push({ text, x: range.getBoundingClientRect().left, y, size, font });
    });
  }
  return glyphs;
}

export async function createPress(gl: GL) {
  const [blur, pillow] = await Promise.all([
    createProgram(gl, blurSource),
    createProgram(gl, pillowSource),
  ]);

  return (title: HTMLElement, scale: number): Letters | null => {
    const glyphs = readGlyphs(title);
    const size = Math.max(...glyphs.map((glyph) => glyph.size));
    if (!glyphs.length || !size) return null;
    const pad = size * 0.4;
    const left = Math.min(...glyphs.map((glyph) => glyph.x)) - pad;
    const right = Math.max(...glyphs.map((glyph) => glyph.x + glyph.size * 0.9)) + pad;
    const top = Math.min(...glyphs.map((glyph) => glyph.y - glyph.size * 0.95)) - pad;
    const bottom = Math.max(...glyphs.map((glyph) => glyph.y + glyph.size * 0.3)) + pad;
    const box: Letters["box"] = [left, top, right - left, bottom - top];
    const width = Math.ceil(box[2] * scale);
    const height = Math.ceil(box[3] * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ink = canvas.getContext("2d", { alpha: false })!;
    ink.fillStyle = "#000";
    ink.fillRect(0, 0, width, height);
    ink.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    ink.globalCompositeOperation = "lighten";
    glyphs.forEach((glyph, i) => {
      ink.font = glyph.font;
      ink.fillStyle = `rgb(255 ${Math.round((i / glyphs.length) * 255)} 0)`;
      ink.fillText(glyph.text, glyph.x, glyph.y);
    });
    const mask = createTexture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);

    const across = createTarget(gl, width >> 1, height >> 1);
    const both = createTarget(gl, width >> 1, height >> 1);
    const out = createTarget(gl, width, height);
    gl.disable(gl.BLEND);
    blur.use();
    blur.set("uCells", across.width, across.height);
    blur.set("uWidths", size * 0.022, size * 0.045, size * 0.085);
    blur.set("uStep", 1 / box[2], 0);
    blur.set("uFirst", 1);
    blur.texture("uSource", 0, mask);
    drawTo(gl, across);
    blur.set("uStep", 0, 1 / box[3]);
    blur.set("uFirst", 0);
    blur.texture("uSource", 0, across.texture);
    drawTo(gl, both);
    pillow.use();
    pillow.set("uCells", width, height);
    pillow.texture("uMask", 0, mask);
    pillow.texture("uBlur", 1, both.texture);
    drawTo(gl, out);
    gl.deleteTexture(mask);
    dropTarget(gl, across);
    dropTarget(gl, both);
    return { texture: out.texture, box, puff: size * 0.15, drop: () => dropTarget(gl, out) };
  };
}
