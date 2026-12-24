# marco-procopio

Personal portfolio of Marco Procopio, built with Next.js 16, Tailwind CSS v4, Motion, WebGL and Effect. Each page is served in English or Italian from the same URL, based on the browser's language.

```bash
bun install
bun run dev        # http://localhost:3001
bun run check
bun run test
bun run build
bun run --cwd apps/web test:e2e
```

## Where things are

In `apps/web`:

- `src/lib/copy.ts`: page copy in both languages.
- `src/lib/content.ts`: links, profiles and work.
- `src/lib/lastfm.ts`, `favorites.ts`: live track and favourite films.
- `src/components/art-stage.tsx`, `gl.ts`, `scenes.ts`: the WebGL backgrounds.
- `public/`: photos, screenshots and CVs.

`LASTFM_API_KEY` and `TRAKT_CLIENT_ID` are optional: without them the track and the films are hidden. The schema is in `apps/web/.env.schema`.
