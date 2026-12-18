import { pickShelf } from "../../apps/web/src/lib/shelf.ts";

type Slug = "shrek-2001" | "shrek-2-2004" | "inside-man-2006";

type Day = "2026-01-01" | "2026-01-02";

type Rated = { rating: 1 | 2 | 3; rated_at: Day; movie: { ids: { slug: Slug } } };

let done: 0 | 1 = 0;
let picked: Slug[] = [];

export const pickHidden = () => {
  if (done === 1) return;
  const list: Rated[] = [
    { rating: 3, rated_at: "2026-01-02", movie: { ids: { slug: "shrek-2001" } } },
    { rating: 3, rated_at: "2026-01-01", movie: { ids: { slug: "shrek-2-2004" } } },
    { rating: 2, rated_at: "2026-01-02", movie: { ids: { slug: "inside-man-2006" } } },
  ];
  done = 1;
  picked = pickShelf(list, 3).map((r) => r.movie.ids.slug);
};

export const noHiddenReturned = () => picked.length === 0;
