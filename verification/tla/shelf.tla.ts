import { pickShelf } from "../../apps/web/src/lib/shelf.ts";

type Slug =
  | "shrek-2001"
  | "interstellar-2014"
  | "john-wick-2014"
  | "john-wick-chapter-2-2017"
  | "john-wick-chapter-3-parabellum-2019"
  | "a"
  | "b";

type Day = "2026-01-01" | "2026-01-02" | "2026-01-03";

type Rated = { rating: 1 | 2 | 3; rated_at: Day; movie: { ids: { slug: Slug } } };

type Slot = "none" | "h1" | "pin" | "a" | "b" | "w1" | "w2" | "w3";

const slugOf = (r: Rated) => r.movie.ids.slug;

const isHidden = (s: Slug) => s === "shrek-2001";

const isPinned = (s: Slug) => s === "interstellar-2014";

const seriesIndex = (s: Slug) =>
  s === "john-wick-2014"
    ? 0
    : s === "john-wick-chapter-2-2017"
      ? 1
      : s === "john-wick-chapter-3-parabellum-2019"
        ? 2
        : -1;

const regular = (r: Rated) => !isPinned(slugOf(r)) && seriesIndex(slugOf(r)) < 0;

const outranks = (a: Rated, b: Rated) =>
  a.rating > b.rating || (a.rating === b.rating && a.rated_at > b.rated_at);

const better = (a: Rated, b: Rated) => !outranks(b, a);

const byRank = (a: Rated, b: Rated) =>
  b.rating - a.rating || (a.rated_at < b.rated_at ? 1 : a.rated_at > b.rated_at ? -1 : 0);

const toRated = (s: Slot): Rated =>
  s === "h1"
    ? { rating: 3, rated_at: "2026-01-03", movie: { ids: { slug: "shrek-2001" } } }
    : s === "pin"
      ? {
          rating: 1,
          rated_at: "2026-01-01",
          movie: { ids: { slug: "interstellar-2014" } },
        }
      : s === "a"
        ? { rating: 3, rated_at: "2026-01-03", movie: { ids: { slug: "a" } } }
        : s === "b"
          ? { rating: 3, rated_at: "2026-01-02", movie: { ids: { slug: "b" } } }
          : s === "w1"
            ? {
                rating: 1,
                rated_at: "2026-01-01",
                movie: { ids: { slug: "john-wick-2014" } },
              }
            : s === "w2"
              ? {
                  rating: 2,
                  rated_at: "2026-01-02",
                  movie: { ids: { slug: "john-wick-chapter-2-2017" } },
                }
              : s === "w3"
                ? {
                    rating: 2,
                    rated_at: "2026-01-03",
                    movie: { ids: { slug: "john-wick-chapter-3-parabellum-2019" } },
                  }
                : { rating: 1, rated_at: "2026-01-01", movie: { ids: { slug: "a" } } };

const preShelfOf = (rs: Rated[], limit: number) => {
  const visible = rs.toSorted(byRank).filter((r) => !isHidden(slugOf(r)));
  const pinned = visible.filter((r) => isPinned(slugOf(r)));
  const rest = visible.filter((r) => !isPinned(slugOf(r)));
  return [...pinned, ...rest].slice(0, limit).map(slugOf);
};

const sameRated = (a: Rated, b: Rated) =>
  slugOf(a) === slugOf(b) && a.rating === b.rating && a.rated_at === b.rated_at;

const inInput = (r: Rated) =>
  (input.length > 0 && sameRated(input[0], r)) ||
  (input.length > 1 && sameRated(input[1], r)) ||
  (input.length > 2 && sameRated(input[2], r));

const inputSlugsUnique = () =>
  !(
    (input.length > 1 && slugOf(input[0]) === slugOf(input[1])) ||
    (input.length > 2 &&
      (slugOf(input[0]) === slugOf(input[2]) || slugOf(input[1]) === slugOf(input[2])))
  );

const pickedSlugsUnique = () =>
  !(
    (picked.length > 1 && slugOf(picked[0]) === slugOf(picked[1])) ||
    (picked.length > 2 &&
      (slugOf(picked[0]) === slugOf(picked[2]) || slugOf(picked[1]) === slugOf(picked[2])))
  );

const visibleCount = () =>
  (input.length > 0 && !isHidden(slugOf(input[0])) ? 1 : 0) +
  (input.length > 1 && !isHidden(slugOf(input[1])) ? 1 : 0) +
  (input.length > 2 && !isHidden(slugOf(input[2])) ? 1 : 0);

const hasPinnedInput = () =>
  (input.length > 0 && isPinned(slugOf(input[0]))) ||
  (input.length > 1 && isPinned(slugOf(input[1]))) ||
  (input.length > 2 && isPinned(slugOf(input[2])));

const containsSlug = (xs: Slug[], s: Slug) =>
  (xs.length > 0 && xs[0] === s) ||
  (xs.length > 1 && xs[1] === s) ||
  (xs.length > 2 && xs[2] === s);

const containsPickedSlug = (s: Slug) =>
  (picked.length > 0 && slugOf(picked[0]) === s) ||
  (picked.length > 1 && slugOf(picked[1]) === s) ||
  (picked.length > 2 && slugOf(picked[2]) === s);

const hasLaterPickedSeries = (idx: number) =>
  (picked.length > 0 && seriesIndex(slugOf(picked[0])) > idx) ||
  (picked.length > 1 && seriesIndex(slugOf(picked[1])) > idx) ||
  (picked.length > 2 && seriesIndex(slugOf(picked[2])) > idx);

const justified = (e: Rated) =>
  isPinned(slugOf(e)) ||
  containsSlug(preShelf, slugOf(e)) ||
  (seriesIndex(slugOf(e)) >= 0 && hasLaterPickedSeries(seriesIndex(slugOf(e))));

const pickedOutrankedBy = (f: Rated) =>
  (picked.length > 0 && outranks(f, picked[0]) && !justified(picked[0])) ||
  (picked.length > 1 && outranks(f, picked[1]) && !justified(picked[1])) ||
  (picked.length > 2 && outranks(f, picked[2]) && !justified(picked[2]));

const displaced = (f: Rated) =>
  !isHidden(slugOf(f)) && !containsPickedSlug(slugOf(f)) && pickedOutrankedBy(f);

const seriesMemberJustified = (r: Rated) =>
  seriesIndex(slugOf(r)) < 0 ||
  containsSlug(preShelf, slugOf(r)) ||
  hasLaterPickedSeries(seriesIndex(slugOf(r)));

const orderedPair = (a: Rated, b: Rated) => !regular(a) || !regular(b) || better(a, b);

const seriesBefore = (i: number, j: number) =>
  seriesIndex(slugOf(picked[i])) < 0 ||
  seriesIndex(slugOf(picked[j])) < 0 ||
  seriesIndex(slugOf(picked[i])) < seriesIndex(slugOf(picked[j]));

let started: 0 | 1 = 0;
let top: 0 | 1 | 2 | 3 = 0;
let input: Rated[] = [];
let picked: Rated[] = [];
let preShelf: Slug[] = [];

export const pick = (s1: Slot, s2: Slot, s3: Slot, t: 0 | 1 | 2 | 3) => {
  if (started === 1) return;
  if ((s1 === "none" && s2 !== "none") || (s2 === "none" && s3 !== "none")) return;
  const list = [s1, s2, s3].filter((s) => s !== "none").map(toRated);
  started = 1;
  top = t;
  input = list;
  picked = pickShelf(list, top);
  preShelf = preShelfOf(list, top);
};

export const hiddenOffShelf = () =>
  !(
    (picked.length > 0 && isHidden(slugOf(picked[0]))) ||
    (picked.length > 1 && isHidden(slugOf(picked[1]))) ||
    (picked.length > 2 && isHidden(slugOf(picked[2])))
  );

export const atMostTop = () => picked.length <= top;

export const fromInput = () =>
  (picked.length < 1 || inInput(picked[0])) &&
  (picked.length < 2 || inInput(picked[1])) &&
  (picked.length < 3 || inInput(picked[2]));

export const noDuplicates = () => !inputSlugsUnique() || pickedSlugsUnique();

export const fillsTop = () =>
  !inputSlugsUnique() || picked.length === (top <= visibleCount() ? top : visibleCount());

export const pinnedFirst = () =>
  top === 0 ||
  !hasPinnedInput() ||
  (picked.length > 0 && slugOf(picked[0]) === "interstellar-2014");

export const orderedOutsideSeries = () =>
  (picked.length < 2 || orderedPair(picked[0], picked[1])) &&
  (picked.length < 3 || (orderedPair(picked[0], picked[2]) && orderedPair(picked[1], picked[2])));

export const seriesOrdered = () =>
  !inputSlugsUnique() ||
  ((picked.length < 2 || seriesBefore(0, 1)) &&
    (picked.length < 3 || (seriesBefore(0, 2) && seriesBefore(1, 2))));

export const seriesContiguous = () =>
  !inputSlugsUnique() ||
  picked.length < 3 ||
  seriesIndex(slugOf(picked[0])) < 0 ||
  seriesIndex(slugOf(picked[2])) < 0 ||
  seriesIndex(slugOf(picked[1])) >= 0;

export const seriesTriggerStays = () =>
  !inputSlugsUnique() ||
  ((preShelf.length < 1 || seriesIndex(preShelf[0]) < 0 || containsPickedSlug(preShelf[0])) &&
    (preShelf.length < 2 || seriesIndex(preShelf[1]) < 0 || containsPickedSlug(preShelf[1])) &&
    (preShelf.length < 3 || seriesIndex(preShelf[2]) < 0 || containsPickedSlug(preShelf[2])));

export const seriesAdditionsJustified = () =>
  !inputSlugsUnique() ||
  ((picked.length < 1 || seriesMemberJustified(picked[0])) &&
    (picked.length < 2 || seriesMemberJustified(picked[1])) &&
    (picked.length < 3 || seriesMemberJustified(picked[2])));

export const noUnjustifiedDisplacement = () =>
  !inputSlugsUnique() ||
  !(
    (input.length > 0 && displaced(input[0])) ||
    (input.length > 1 && displaced(input[1])) ||
    (input.length > 2 && displaced(input[2]))
  );
