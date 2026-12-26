"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import type { Lang } from "@/lib/content";
import type { Copy } from "@/lib/copy";
import type { Track } from "@/lib/lastfm";
import type { Song } from "@/lib/music";

import { ago, useTrack } from "./live-track";

export function Player({
  lang,
  t,
  songs,
  initial,
}: {
  lang: Lang;
  t: Copy["me"];
  songs: Song[];
  initial: Track | null;
}) {
  const live = useTrack(initial);
  const audio = useRef<HTMLAudioElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [heard, setHeard] = useState(0);
  const [restart, setRestart] = useState(0);
  const song = songs[index];

  useEffect(() => {
    if (playing)
      audio.current?.play().catch((error: unknown) => {
        if (!(error instanceof DOMException) || error.name !== "AbortError") setPlaying(false);
      });
    else audio.current?.pause();
  }, [playing, index, restart]);

  if (!song) return <h1 className="font-display text-[clamp(3.5rem,10.5vw,11rem)]">{t.title}</h1>;

  const go = (step: number) => {
    setHeard(0);
    const next = (index + step + songs.length) % songs.length;
    if (next === index) setRestart((value) => value + 1);
    else setIndex(next);
  };

  return (
    <section aria-labelledby="song" className="player" data-playing={playing || undefined}>
      <div className="record">
        <Image
          key={song.id}
          src={song.cover}
          alt=""
          fill
          sizes="(max-width: 760px) 70vw, 420px"
          preload
        />
        <Image src="/clay/note.webp" alt="" width={400} height={400} className="note" />
      </div>
      <div className="min-w-0">
        <p className="text-[1.3em] leading-none font-bold">{t.listening}</p>
        <h1
          id="song"
          aria-live="polite"
          className="mt-4 font-display text-[clamp(3rem,7.4vw,8rem)] leading-[0.88] tracking-[-0.02em] text-balance"
        >
          {song.name}
        </h1>
        <p className="mt-4 text-[1.5em] leading-none font-bold">{song.artist}</p>
        <div className="controls">
          <button type="button" aria-label={t.previous} onClick={() => go(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M19 5.5v13L9.5 12zM8 5.5v13H5v-13z" />
            </svg>
          </button>
          <button
            type="button"
            className="play"
            aria-label={playing ? t.pause : t.play}
            onClick={() => setPlaying(!playing)}
          >
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d={playing ? "M6 4.5h4.4v15H6zM13.6 4.5H18v15h-4.4z" : "M7 4l13 8-13 8z"} />
            </svg>
          </button>
          <button type="button" aria-label={t.next} onClick={() => go(1)}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M5 5.5v13l9.5-6.5zM16 5.5v13h3v-13z" />
            </svg>
          </button>
          <a href={song.url} className="font-bold underline decoration-2 underline-offset-4">
            Apple Music
          </a>
        </div>
        <div className="heard" aria-hidden>
          <span style={{ scale: `${heard} 1` }} />
        </div>
        {live && (
          <p className="mt-5 leading-tight font-bold">
            {live.playing || !live.playedAt
              ? t.playing
              : `${t.lastPlayed}, ${ago(lang, live.playedAt)}`}
            {": "}
            <a href={live.url} className="underline decoration-2 underline-offset-4">
              {live.name}, {live.artist}
            </a>
          </p>
        )}
        <audio
          ref={audio}
          src={song.preview}
          preload="none"
          onPause={(event) => !event.currentTarget.ended && setPlaying(false)}
          onTimeUpdate={({ currentTarget: { currentTime, duration } }) =>
            setHeard(duration ? currentTime / duration : 0)
          }
          onEnded={() => go(1)}
        >
          <track kind="captions" />
        </audio>
      </div>
    </section>
  );
}
