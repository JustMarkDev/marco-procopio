"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import type { Lang } from "@/lib/content";
import type { Copy } from "@/lib/copy";
import type { Track } from "@/lib/lastfm";

import { ago, useTrack } from "./live-track";

export function OnRepeat({
  lang,
  t,
  initial,
}: {
  lang: Lang;
  t: Copy["me"];
  initial: Track | null;
}) {
  const track = useTrack(initial);
  const playedAt = track?.playedAt;
  const [when, setWhen] = useState<string | null>(null);
  useEffect(() => {
    if (!playedAt) return setWhen(null);
    const update = () => setWhen(ago(lang, playedAt));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [lang, playedAt]);

  return (
    <section aria-labelledby="on-repeat" className="flex items-center gap-[4vw]">
      <div className="min-w-0 flex-1">
        {track && (
          <p className="text-[1.3em] leading-none font-bold">
            {track.playing || !when ? t.playing : `${t.lastPlayed}, ${when}`}
          </p>
        )}
        <h1
          id="on-repeat"
          className="mt-3 font-display text-[clamp(3.5rem,10.5vw,11rem)] leading-[0.88] tracking-[-0.02em] text-balance [overflow-wrap:anywhere]"
        >
          {track ? <a href={track.url}>{track.name}</a> : t.title}
        </h1>
        {track && <p className="mt-4 text-[1.5em] leading-none font-bold">{track.artist}</p>}
      </div>
      <Image
        src="/clay/note.webp"
        alt=""
        width={800}
        height={800}
        preload
        className="hidden h-[42svh] w-auto shrink-0 md:block"
      />
    </section>
  );
}
