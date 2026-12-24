import { Effect, Schema } from "effect";

import { ENV } from "@/env.server";
import { profiles } from "@/lib/content";
import { fetchJson, orElse } from "@/lib/http";
import { pickShelf } from "@/lib/shelf";

export type Favorite = {
  title: string;
  href: string;
  image?: string;
  meta: string;
};

const TOP = 10;

const TraktRatings = Schema.Array(
  Schema.Struct({
    rating: Schema.Number,
    rated_at: Schema.String,
    movie: Schema.Struct({
      title: Schema.String,
      ids: Schema.Struct({ slug: Schema.String }),
      images: Schema.optional(
        Schema.Struct({ poster: Schema.optional(Schema.Array(Schema.String)) }),
      ),
    }),
  }),
);

const trakt = () =>
  !ENV.TRAKT_CLIENT_ID || !profiles.trakt
    ? Effect.succeed([])
    : fetchJson(
        `https://api.trakt.tv/users/${profiles.trakt}/ratings/movies?extended=images`,
        TraktRatings,
        {
          headers: {
            "Content-Type": "application/json",
            "trakt-api-version": "2",
            "trakt-api-key": ENV.TRAKT_CLIENT_ID,
            "User-Agent": "marco-procopio-portfolio",
          },
        },
      ).pipe(
        Effect.map((ratings) =>
          pickShelf(ratings, TOP).map(({ rating, movie }): Favorite => {
            const poster = movie.images?.poster?.[0];
            return {
              title: movie.title,
              href: `https://trakt.tv/movies/${movie.ids.slug}`,
              image: poster && (poster.startsWith("http") ? poster : `https://${poster}`),
              meta: `${rating}/10`,
            };
          }),
        ),
        orElse("Trakt", []),
      );

export const getFilms = (): Promise<Favorite[]> => Effect.runPromise(trakt());
