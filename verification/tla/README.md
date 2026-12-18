# Formal verification

TLA-ts models for pure TypeScript logic, checked by `bun run formal`:

```sh
bun run formal
```

The command runs `tla "verification/tla/*.tla.ts" -noTE`. Each `.tla.ts` file is transpiled to TLA+ and model checked. The `tla` dev dependency is patched by `patches/tla@0.0.22.patch` so module resolution works on Windows paths too.

## `shelf.tla.ts`

Models `pickShelf` from `apps/web/src/lib/shelf.ts` over rating lists of up to 3 films (tla-ts arrays go up to length 3), `top` in `0 | 1 | 2 | 3`, ratings `1 | 2 | 3` and three `rated_at` ordering literals. The finite slot catalog (`none` plus 7 entries) covers a hidden slug, the pinned slug, the three John Wick series slugs and two ordinary slugs, including equal-rating tie breaks.

A single guarded `pick` action runs once per slot/top combination, stores the input, the returned shelf and the shelf before series expansion, and the exported zero-argument booleans are checked in every reachable state:

- `hiddenOffShelf`: hidden slugs are never returned.
- `atMostTop`: the shelf never exceeds `top`.
- `fromInput`: every returned entry exists in the input with the same rating and date.
- `noDuplicates`: a unique-slug input produces no duplicate slugs.
- `fillsTop`: the shelf has `min(top, visible count)` entries.
- `pinnedFirst`: when the pinned film is rated and `top > 0`, it is first.
- `orderedOutsideSeries`: non-pinned, non-series entries come highest rating first, most recent rating first on ties.
- `seriesOrdered`: returned series members follow release order.
- `seriesContiguous`: returned series members form one contiguous block.
- `seriesTriggerStays`: every series member that made the pre-series shelf is still returned.
- `seriesAdditionsJustified`: an earlier series member joins only beside a later returned member.
- `noUnjustifiedDisplacement`: no visible film ranked above a returned non-pinned film is left off unless the returned film is a series member kept by the saga rule and justified by a later member.

Invariants that assume one rating per film are gated on unique input slugs, matching the Trakt ratings response. Duplicate slugs are outside that contract.

The model found that the original series expansion could push the film that made the shelf out of the `top` cut (`pick("w3","w2","w1", 1)` returned only `john-wick-2014`, dropping the higher-rated later films). The fix in `apps/web/src/lib/shelf.ts` keeps every series member already on the shelf and only adds earlier rated members while there is room inside `top`; regression tests are in `apps/web/src/lib/shelf.test.ts`. The original implementation violates `seriesTriggerStays`, `seriesAdditionsJustified` and `noUnjustifiedDisplacement`.

`rated_at` is compared as an ISO timestamp string rather than with `localeCompare`: it is locale independent and tla-ts cannot model `localeCompare` on non-literal receivers.

## `shelf_hidden.tla.ts`

Checks that all three hidden slugs (`shrek-2001`, `shrek-2-2004`, `inside-man-2006`) are filtered out by `pickShelf`, since the main model's finite catalog covers only one hidden representative.
