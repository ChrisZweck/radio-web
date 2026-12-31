// "npm test": checks every station's stream and feed, like RADIO_SELFTEST in the Mac app.
import { stations } from './public/stations.js';
import { feeds, bbcStream } from './api/_feeds.js';

// SomaFM refuses clients that don't look like a player or browser.
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
let failed = false;
const orphans = Object.keys(feeds).filter(id => !stations.some(s => s.id === id));
if (orphans.length) { failed = true; console.log('Feeds without a station:', orphans); }

async function stream(url) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 12000);
  try {
    const r = await fetch(url, { signal: abort.signal, headers: { 'User-Agent': SAFARI } });
    const { value } = await r.body.getReader().read();
    if (!r.ok || !value?.length) throw new Error(`HTTP ${r.status}`);
    return `ok ${r.headers.get('content-type')}`;
  } catch (e) { failed = true; return `FAILED ${e.message}`; }
  finally { clearTimeout(timer); abort.abort(); }
}
async function feed(id) {
  try {
    const f = await feeds[id]();
    return `${f.current?.title ?? '(nothing)'} | ${f.current?.subtitle ?? ''} | art=${!!f.current?.artwork} | ${f.listTitle} ${f.list.length}`;
  } catch (e) { failed = true; return `FAILED ${e.message}`; }
}
// SomaFM drops bursts of connections, so its streams are checked one at a time.
let queue = Promise.resolve();
const checkStream = s => s.id.startsWith('soma-') ? (queue = queue.then(() => stream(s.stream))) : stream(s.stream);
for (const line of await Promise.all(stations.map(async s => {
  const [audio, info] = await Promise.all([checkStream(s), feed(s.id)]);
  return `${s.name}: stream ${audio} | feed ${info}`;
}))) console.log(line);
console.log('BBC World Service lookup:', await bbcStream().catch(e => e.message));
process.exit(failed ? 1 : 0);
