# marco-procopio

Personal portfolio of Marco Procopio, built with Next.js 16, Tailwind CSS v4, WebGL 2 and Effect: one scene per project, in clay. Each page is served in English or Italian from the same URL, based on the browser's language.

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
- `src/lib/scenes.ts`: order, colours and titles of the scenes.
- `src/lib/content.ts`: links and profiles.
- `src/lib/lastfm.ts`, `music.ts`, `favorites.ts`: live track, songs in the player and favourite films.
- `src/components/stage/`: the WebGL stage. `engine.ts` runs it, `shaders.ts` draws it, `actor.ts` moves the toys, `pile.ts` is the physics of the last scene.
- `public/clay/`: the toys, pre-rendered from several angles, with their depth maps (`*-relief`).
- `public/`: CVs.

`LASTFM_API_KEY` and `TRAKT_CLIENT_ID` are optional: without them the track and the films are hidden. The schema is in `apps/web/.env.schema`.
