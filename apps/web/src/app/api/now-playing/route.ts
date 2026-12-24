import { getNowPlaying } from "@/lib/lastfm";

export async function GET() {
  return Response.json(await getNowPlaying(), {
    headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=40" },
  });
}
