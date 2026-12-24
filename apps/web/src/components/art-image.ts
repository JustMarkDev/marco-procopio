import { preload } from "react-dom";

import type { Page } from "@/lib/copy";

import { imageProps } from "./gl";
import { scenes } from "./scenes";

export const ART_BOX = { width: 1920, height: 1200 };
export const ART_SIZES = "(hover: hover) and (pointer: fine) 100vw, 400px";

export function preloadArt(page: Page) {
  const { src, srcSet, sizes } = imageProps(scenes[page].src, ART_BOX, ART_SIZES);
  preload(src, { as: "image", imageSrcSet: srcSet, imageSizes: sizes, fetchPriority: "high" });
}
