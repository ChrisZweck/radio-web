import { feeds } from './_feeds.js';

// GET /api/nowplaying?station=<id>
export async function GET(request) {
  const id = new URL(request.url, 'http://localhost').searchParams.get('station');
  if (!Object.hasOwn(feeds, id)) return Response.json({ error: 'Unknown station' }, { status: 404 });
  try {
    return Response.json(await feeds[id](), {
      headers: { 'Cache-Control': 'public, max-age=0, s-maxage=10, stale-while-revalidate=20' },
    });
  } catch (error) {
    console.error(id, error);
    return Response.json({ error: 'Feed unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
