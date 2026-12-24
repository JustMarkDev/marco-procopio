# Formal verification

These models use [tla-ts](https://tla-ts.com) to check `pickShelf` in `apps/web/src/lib/shelf.ts`. The pinned version is patched in `patches/`.

```sh
bun run formal
```

- `shelf.tla.ts`: the shelf never exceeds its size, has no duplicates, puts the pinned film first, sorts by rating and keeps each series together in release order.
- `shelf_hidden.tla.ts`: hidden films never appear.

The models cover lists of up to three films with unique slugs. `rated_at` is compared as an ISO string because tla-ts can't model `localeCompare`.
