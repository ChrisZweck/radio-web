import { bbcStream } from './_feeds.js';

// GET /api/stream: the BBC World Service's current stream address.
export async function GET() {
  const url = await bbcStream().catch(() => null);
  return Response.json({ url }, {
    headers: { 'Cache-Control': url ? 'public, max-age=0, s-maxage=3600' : 'no-store' },
  });
}
