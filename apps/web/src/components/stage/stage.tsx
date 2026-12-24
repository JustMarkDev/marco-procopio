"use client";

import { useEffect, useRef } from "react";

export function Stage() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const root = canvas?.parentElement;
    if (!canvas || !root) return;
    let stop = () => {};
    let turn = 0;
    const start = async () => {
      const mine = ++turn;
      const { startStage } = await import("./engine");
      if (mine !== turn) return;
      const end = await startStage(root, canvas).catch((error: unknown) => {
        console.error(error);
        return () => {};
      });
      if (mine === turn) stop = end;
      else end();
    };
    const halt = () => {
      turn++;
      stop();
      stop = () => {};
    };
    const lost = (event: Event) => {
      event.preventDefault();
      halt();
    };
    const again = () => void start();
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", again);
    void start();
    return () => {
      halt();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", again);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="stage-canvas" />;
}
