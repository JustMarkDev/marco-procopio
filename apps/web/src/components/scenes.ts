import type { Page } from "@/lib/copy";

import type { Focus, Mask } from "./gl";

export type Frame = { height: number; bottom?: boolean };

export type Scene = {
  src: string;
  brightness: number;
  mask: Mask;
  focus?: Focus;
  mobileFrame: Frame;
  mobileMask: Mask;
  mobileFocus?: Focus;
};

export const scenes: Record<Page, Scene> = {
  index: {
    src: "/art/duomo.webp",
    brightness: -0.04,
    mask: { x0: 0.42, x1: 0.7, top: 0.16 },
    mobileFrame: { height: 1 },
    mobileMask: { y0: 0.62, y1: 0.25, top: 0.08 },
    mobileFocus: { x: 0.74, y: 0.1 },
  },
  work: {
    src: "/art/commodus.webp",
    brightness: -0.04,
    mask: { x0: 0.62, x1: 0.78, top: 0.12 },
    focus: { x: 0, zoom: 1.25 },
    mobileFrame: { height: 0.42 },
    mobileMask: { y0: 1, y1: 0.55, top: 0.15 },
    mobileFocus: { x: 0.65 },
  },
  me: {
    src: "/art/fish.webp",
    brightness: -0.04,
    mask: { y0: 0.6, y1: 0.22, top: 0.14 },
    focus: { y: 0.35 },
    mobileFrame: { height: 0.45 },
    mobileMask: { y0: 0.95, y1: 0.5, top: 0.25 },
    mobileFocus: { x: 0.5, y: 0.35 },
  },
  about: {
    src: "/art/theatre.webp",
    brightness: 0.02,
    mask: { y0: 0.56, y1: 0.78 },
    focus: { y: 0.6 },
    mobileFrame: { height: 0.55, bottom: true },
    mobileMask: { y0: 0.15, y1: 0.5 },
  },
};
