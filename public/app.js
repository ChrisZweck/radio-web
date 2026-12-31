import { stations, categories } from './stations.js';

const $ = id => document.getElementById(id);
const audio = $('audio');
const ICONS = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>',
};
const byId = id => stations.find(s => s.id === id);
const NOTHING = { current: null, start: null, end: null, listTitle: '', list: [] };

let station = byId(localStorage.getItem('lastStation')) ?? null; // selected station
let state = 'stopped';     // stopped | loading | playing | failed
let shown = null;          // station open in the detail view
let info = NOTHING;        // what's on infoFor
let infoFor = null;
let retries = 0, retryTimer, stallTimer;

const isActive = () => state === 'playing' || state === 'loading';

// Playback

function play(next = station) {
  if (!next || (next === station && isActive())) return;
  station = next;
  localStorage.setItem('lastStation', next.id);
  retries = 0;
  start();
  refresh();
}

// Always reloads the stream, so playback resumes at live rather than from a paused buffer.
// audio.play() has to be called directly from the tap or iOS refuses it, so nothing here waits.
function start() {
  clearTimeout(retryTimer);
  setState('loading');
  audio.src = station.stream;
  audio.play().catch(error => {
    // AbortError: replaced by a newer station. Stream failures arrive as "error" events.
    if (error.name === 'NotAllowedError') { clearTimeout(stallTimer); setState('stopped'); }
  });
  watchForStall();
}

function stop() {
  clearTimeout(retryTimer);
  clearTimeout(stallTimer);
  setState('stopped');
  audio.pause();
}

const toggle = () => (isActive() ? stop() : play());

function reconnect() {
  if (!isActive()) return;
  clearTimeout(retryTimer);
  clearTimeout(stallTimer);
  if (retries >= 5) return setState('failed');
  setState('loading');
  retryTimer = setTimeout(start, Math.min(1000 * 2 ** retries++, 10000));
}

function watchForStall() {
  clearTimeout(stallTimer);
  stallTimer = setTimeout(reconnect, 20000);
}

audio.addEventListener('playing', () => {
  if (!isActive()) return;
  clearTimeout(stallTimer);
  setState('playing');
});
audio.addEventListener('timeupdate', () => {
  if (state === 'playing' && audio.currentTime > 5) retries = 0;
});
audio.addEventListener('waiting', () => { if (state === 'playing') { setState('loading'); watchForStall(); } });
audio.addEventListener('error', reconnect);
audio.addEventListener('ended', reconnect);
// Paused by the system: a phone call, unplugged headphones, another app's audio.
audio.addEventListener('pause', () => { if (state === 'playing' && audio.paused && !audio.ended && !audio.error) stop(); });
addEventListener('online', () => { if (state === 'loading' || state === 'failed') { state = 'loading'; retries = 0; start(); } });

function setState(next) {
  state = next;
  render();
}

// Sleep timer: the first tap starts 30 minutes, and the options then change it or turn it off.
// iOS slows page timers down while the phone is locked, so this compares clock times,
// and also checks whenever the audio reports progress.

const SLEEP_DEFAULT = 30;
const SLEEP_CHOICES = [15, 30, 45, 60, 90];
let sleepAt = null, sleepMinutes = null;

function setSleep(minutes) {
  sleepMinutes = minutes;
  sleepAt = minutes ? Date.now() + minutes * 60000 : null;
  render();
}
function checkSleep() {
  if (!sleepAt) return;
  if (Date.now() < sleepAt) return renderSleep();
  sleepAt = sleepMinutes = null;
  $('sleep-options').hidden = true;
  if (isActive()) stop(); else render();
}
setInterval(checkSleep, 1000);
audio.addEventListener('timeupdate', checkSleep);

for (const minutes of [...SLEEP_CHOICES, null]) {
  const button = document.createElement('button');
  button.textContent = minutes ? `${minutes}m` : 'Off';
  button.setAttribute('aria-label', minutes ? `${minutes} minutes` : 'Turn off sleep timer');
  button.dataset.minutes = minutes ?? '';
  button.onclick = () => { $('sleep-options').hidden = true; setSleep(minutes); };
  $('sleep-options').append(button);
}
$('sleep').onclick = () => {
  if (!sleepAt) { $('sleep-options').hidden = false; return setSleep(SLEEP_DEFAULT); }
  $('sleep-options').hidden = !$('sleep-options').hidden;
  renderSleep();
};

function renderSleep() {
  const left = sleepAt && Math.max(0, Math.ceil((sleepAt - Date.now()) / 1000));
  setText($('sleep-label'), left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Sleep');
  $('sleep').classList.toggle('on', !!sleepAt);
  $('sleep').hidden = !sleepAt && !(shown === station && isActive());
  if ($('sleep').hidden) $('sleep-options').hidden = true;
  $('sleep').setAttribute('aria-label', left ? `Sleep timer, ${Math.ceil(left / 60)} minutes left` : 'Start 30 minute sleep timer');
  $('sleep').setAttribute('aria-expanded', !$('sleep-options').hidden);
  for (const b of $('sleep-options').children) b.setAttribute('aria-pressed', !!sleepMinutes && b.dataset.minutes === `${sleepMinutes}`);
}

// Lock screen and Control Centre

const session = navigator.mediaSession;
function handle(action, handler) {
  try { session?.setActionHandler(action, handler); } catch { /* not supported here */ }
}
handle('play', () => play());
handle('pause', stop);
handle('stop', stop);
const step = by => () => play(stations[(stations.indexOf(station) + by + stations.length) % stations.length]);
handle('previoustrack', step(-1));
handle('nexttrack', step(1));

let sessionKey;
function updateSession() {
  if (!session || !station) return;
  session.playbackState = isActive() ? 'playing' : 'paused';
  const current = infoFor === station ? info.current : null;
  const metadata = {
    title: current?.title || station.name,
    artist: current ? current.subtitle || station.name : station.tagline,
    album: station.name,
    artwork: [{ src: current?.artwork || new URL('/icon-512.png', location).href }],
  };
  const key = JSON.stringify(metadata);
  if (key === sessionKey) return;
  sessionKey = key;
  session.metadata = new MediaMetadata(metadata);
}

// What's on: refreshed every 20 seconds for the open station, or the one playing.

async function refresh() {
  const target = shown ?? (isActive() ? station : null);
  if (!target) return;
  if (infoFor !== target) { infoFor = target; info = NOTHING; render(); }
  try {
    const response = await fetch(`/api/nowplaying?station=${target.id}`);
    if (!response.ok) return;
    const latest = await response.json();
    if (infoFor === target) { info = latest; render(); }
  } catch { /* keep what's showing and try again next time */ }
}
setInterval(refresh, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

// Views

const clock = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const paint = (node, s) => { node.style.setProperty('--a', s.colors[0]); node.style.setProperty('--b', s.colors[1]); };
const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };

/** Artwork over the station's colours, which show if there's no image or it fails to load. */
function setArt(node, url, s) {
  paint(node, s);
  if (node.dataset.url === (url ?? '')) return;
  node.dataset.url = url ?? '';
  node.replaceChildren();
  if (url) {
    const img = el('img', { alt: '', src: url });
    img.onerror = () => img.remove();
    node.append(img);
  }
}

const tiles = new Map();
for (const [key, name] of Object.entries(categories)) {
  const row = el('div', { className: 'tiles' });
  for (const s of stations.filter(s => s.category === key)) {
    const tile = el('button', { className: 'tile' }, el('b', { textContent: s.name }), el('small', { textContent: s.tagline }),
      el('span', { className: 'wave' }, el('i'), el('i'), el('i')));
    paint(tile, s);
    tile.onclick = () => { play(s); open(s); };
    tiles.set(s, tile);
    row.append(tile);
  }
  $('grid').append(el('h2', { textContent: name }), row);
}

function open(s) {
  history.pushState({ inApp: true }, '', `#${s.id}`);
  route();
}
function route() {
  shown = byId(location.hash.slice(1)) ?? null;
  $('detail').hidden = !shown;
  $('home').inert = $('mini').inert = !!shown;
  document.body.style.overflow = shown ? 'hidden' : '';
  if (shown) document.querySelector('.scroll').scrollTop = 0;
  render();
  refresh();
}
addEventListener('popstate', route);
$('back').onclick = () => {
  if (history.state?.inApp) return history.back();
  history.replaceState(null, '', '/');
  route();
};
$('mini-open').onclick = () => open(station);
$('mini-toggle').onclick = toggle;
$('toggle').onclick = () => (shown === station ? toggle() : play(shown));

function setButton(button, active, label) {
  const key = `${active}`;
  if (button.dataset.key === key) return;
  button.dataset.key = key;
  button.innerHTML = active ? ICONS.pause : ICONS.play;
  const text = active ? 'Pause' : 'Play';
  if (label) button.append(text); else button.setAttribute('aria-label', text);
}

function render() {
  for (const [s, tile] of tiles) tile.classList.toggle('on', s === station && isActive());

  $('mini').hidden = !station;
  if (station) {
    const current = infoFor === station ? info.current : null;
    setArt($('mini-art'), current?.artwork, station);
    setText($('mini-title'), current?.title || station.name);
    setText($('mini-subtitle'), current ? [station.name, current.subtitle].filter((x, i, a) => x && a.indexOf(x) === i).join(' · ') : station.tagline);
    setButton($('mini-toggle'), isActive());
  }
  if (shown) renderDetail();
  updateSession();
}

function renderDetail() {
  const { current, start, end, listTitle, list } = infoFor === shown ? info : NOTHING;
  const mine = shown === station;
  paint($('detail'), shown);
  const art = $('backdrop-art');
  art.hidden = !current?.artwork;
  if (current?.artwork && art.getAttribute('src') !== current.artwork) art.src = current.artwork;
  setText($('name'), shown.name);
  $('live').hidden = !(mine && state === 'playing');
  setArt($('art'), current?.artwork, shown);
  setText($('title'), current?.title || shown.tagline);
  setText($('subtitle'), current?.subtitle ?? '');
  setText($('synopsis'), current?.detail ?? '');
  $('progress').hidden = !(start && end > start);
  if (start && end > start) {
    $('bar').style.width = `${Math.min(Math.max((Date.now() - start) / (end - start), 0), 1) * 100}%`;
    setText($('times'), `${clock(start)} – ${clock(end)}`);
  }
  setButton($('toggle'), mine && isActive(), true);
  renderSleep();
  setText($('status'), !mine ? '' : state === 'loading' ? 'Connecting…' : state === 'failed' ? "The stream couldn't be played. Tap Play to try again." : '');

  $('more').hidden = !list.length;
  setText($('list-title'), listTitle);
  const key = JSON.stringify([shown.id, list]);
  if ($('list').dataset.key === key) return;
  $('list').dataset.key = key;
  $('list').replaceChildren(...list.slice(0, 6).map(t => {
    const thumb = el('span', { className: 'art' });
    setArt(thumb, t.artwork, shown);
    const text = el('span', { className: 'text' });
    if (t.time) text.append(el('time', { textContent: clock(t.time) }));
    text.append(el('b', { textContent: t.title }));
    if (t.subtitle) text.append(el('small', { textContent: t.subtitle }));
    return el('li', {}, thumb, text);
  }));
}

// Look up streams whose address can move now, so it's ready before the first tap.
for (const s of stations.filter(s => s.lookup)) {
  fetch('/api/stream').then(r => r.json()).then(({ url }) => { if (url) s.stream = url; }).catch(() => {});
}

route();
