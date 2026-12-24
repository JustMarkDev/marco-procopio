import { Effect, Schema } from "effect";

import { topTracks } from "@/lib/content";
import { fetchJson, orElse } from "@/lib/http";

export type Song = {
  id: number;
  name: string;
  artist: string;
  cover: string;
  preview: string;
  url: string;
};

const Lookup = Schema.Struct({
  results: Schema.Array(
    Schema.Struct({
      trackId: Schema.Number,
      trackName: Schema.String,
      artistName: Schema.String,
      artworkUrl100: Schema.String,
      previewUrl: Schema.optional(Schema.String),
      trackViewUrl: Schema.String,
    }),
  ),
});

export const getSongs = (): Promise<Song[]> =>
  fetchJson(`https://itunes.apple.com/lookup?id=${topTracks.join()}&country=IT`, Lookup).pipe(
    Effect.map(({ results }) =>
      topTracks.flatMap((id) => {
        const found = results.find(({ trackId }) => trackId === id);
        if (!found?.previewUrl) return [];
        return {
          id,
          name: found.trackName,
          artist: found.artistName,
          cover: found.artworkUrl100.replace("100x100", "800x800"),
          preview: found.previewUrl,
          url: found.trackViewUrl,
        };
      }),
    ),
    orElse("Apple Music", []),
    Effect.runPromise,
  );
