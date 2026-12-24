"use client";

import { useEffect, useState } from "react";

import type { Lang } from "@/lib/content";
import type { Track } from "@/lib/lastfm";

const POLL_MS = 30_000;

export function useTrack(initial: Track | null): Track | null {
  const [track, setTrack] = useState(initial);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const load = () =>
      fetch("/api/now-playing")
        .then((res) => {
          if (!res.ok) throw new Error(`Responded ${res.status}`);
          return res.json() as Promise<Track | null>;
        })
        .then(setTrack, () => {});
    const start = () => {
      clearInterval(timer);
      if (document.visibilityState !== "visible") return;
      void load();
      timer = setInterval(load, POLL_MS);
    };
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", start);
    };
  }, []);

  return track;
}

export function ago(lang: Lang, ms: number) {
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const minutes = Math.round((ms - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  return rtf.format(Math.round(hours / 24), "day");
}
