import { Effect, Schema } from "effect";

import { ENV } from "@/env";
import { profiles } from "@/lib/content";
import { fetchJson, orElse } from "@/lib/http";

export type Track = {
  name: string;
  artist: string;
  url: string;
  playing: boolean;
  playedAt?: number;
};

const LastfmTrack = Schema.Struct({
  name: Schema.String,
  url: Schema.String,
  artist: Schema.Struct({ "#text": Schema.String }),
  "@attr": Schema.optional(Schema.Struct({ nowplaying: Schema.String })),
  date: Schema.optional(Schema.Struct({ uts: Schema.NumberFromString })),
});

const RecentTracks = Schema.Struct({
  recenttracks: Schema.Struct({
    track: Schema.Union([Schema.Array(LastfmTrack), LastfmTrack]),
  }),
});

export const getNowPlaying = () =>
  !ENV.LASTFM_API_KEY || !profiles.lastfm
    ? Promise.resolve(null)
    : fetchJson(
        `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=${profiles.lastfm}&api_key=${ENV.LASTFM_API_KEY}&format=json&limit=1`,
        RecentTracks,
      ).pipe(
        Effect.map(({ recenttracks }) => {
          const list = recenttracks.track;
          const t = "name" in list ? list : list[0];
          if (!t) return null;
          return {
            name: t.name,
            artist: t.artist["#text"],
            url: t.url,
            playing: t["@attr"]?.nowplaying === "true",
            playedAt: t.date && t.date.uts * 1000,
          };
        }),
        Effect.timeout("8 seconds"),
        orElse("Last.fm", null),
        Effect.runPromise,
      );
