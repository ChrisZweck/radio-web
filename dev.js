// Local stand-in for Vercel: "npm run dev", then open http://localhost:3000
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import * as nowplaying from './api/nowplaying.js';
import * as stream from './api/stream.js';

const api = { '/api/nowplaying': nowplaying, '/api/stream': stream };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const port = process.env.PORT ?? 3000;

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (api[pathname]) {
    const r = await api[pathname].GET(new Request(`http://localhost${req.url}`));
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
    return;
  }
  const file = pathname === '/' ? '/index.html' : normalize(pathname);
  try {
    const body = await readFile(join(import.meta.dirname, 'public', file));
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, () => console.log(`http://localhost:${port}`));
