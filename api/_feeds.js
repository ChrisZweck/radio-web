// Fetches "now playing" information from each broadcaster's public feed.
// Ported from Radio/Model/Feeds.swift. Every feed returns
// { current, start, end, listTitle, list }, with times in epoch milliseconds.
// (Files starting with "_" aren't exposed as endpoints by Vercel.)

export const feeds = {
  'rnz-national': rnzNational,
  'rnz-pacific': async () => nothing(), // RNZ doesn't openly publish this one's schedule
  'abc-rn': () => abcProgram('rn'),
  'abc-newsradio': () => abcProgram('news'),
  'bbc-radio4': () => bbcSchedule('bbc_radio_fourfm'),
  'bbc-world-service': () => bbcSchedule('bbc_world_service'),
  'wnyc': wnyc,
  'npr': async () => nothing(), // NPR doesn't openly publish this stream's schedule
  'abc-doublej': () => abcPlays('doublej'),
  'abc-triplej': () => abcPlays('triplej'),
  'bbc-6music': () => bbcMusic('bbc_6music'),
  'kexp': kexp,
  'kcrw': kcrw,
  'fip': fip,
  'radio-paradise': radioParadise,
  'nts-1': () => nts('1'),
  'nts-2': () => nts('2'),
  'abc-jazz': () => abcPlays('jazz'),
  'abc-classic': () => abcPlays('classic'),
};
for (const id of ['groovesalad', 'dronezone', 'deepspaceone', 'lush', 'indiepop', 'secretagent']) {
  feeds[`soma-${id}`] = () => soma(id);
}

/** The BBC World Service's current stream address, or null. */
export async function bbcStream() {
  const json = await getJSON('https://open.live.bbc.co.uk/mediaselector/6/select/version/2.0/mediaset/pc/vpid/bbc_world_service/format/json');
  const media = [...(json.media ?? [])].sort((a, b) => (+b.bitrate || 0) - (+a.bitrate || 0));
  return media.flatMap(m => m.connection ?? [])
    .find(c => c.transferFormat === 'hls' && c.protocol === 'https' && c.href)?.href ?? null;
}

// Broadcasters

async function abcPlays(station) {
  const json = await getJSON(`https://music.abcradio.net.au/api/v1/plays/search.json?station=${station}&order=desc&limit=8`);
  const tracks = (json.items ?? []).filter(i => i.recording?.title).map(item => {
    const r = item.recording;
    const names = type => (r.artists ?? []).filter(a => a.type === type).map(a => a.name).filter(Boolean).join(', ');
    const composer = names('primaryComposer'), performers = names('primary');
    const releases = r.releases ?? [];
    return track({
      title: r.title,
      subtitle: composer || performers,
      detail: composer ? performers : releases[0]?.title,
      artwork: abcArtwork([...releases.flatMap(x => x.artwork ?? []), ...(r.artwork ?? [])]),
      time: date(item.played_time),
    });
  });
  return recent(tracks);
}

function abcArtwork(artworks) {
  const sizes = artworks.flatMap(a => a.sizes ?? []).sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (sizes.find(s => s.width >= 500) ?? sizes.at(-1))?.url;
}

async function abcProgram(service) {
  const { now } = await getJSON(`https://program.abcradio.net.au/api/v1/programitems/${service}/live.json?include=now`);
  if (!now) return nothing();
  const live = now.live?.[0];
  const presenters = (now.presenters ?? []).map(p => p.display_name).filter(Boolean);
  const programTitle = now.program?.title ?? '';
  const title = now.title ?? programTitle;
  return {
    ...nothing(),
    current: track({
      title,
      subtitle: presenters.length ? `With ${presenters.join(', ')}` : programTitle === title ? '' : programTitle,
      detail: now.short_synopsis ?? now.mini_synopsis,
    }),
    start: date(live?.start), end: date(live?.end),
  };
}

async function bbcSchedule(service) {
  const json = await getJSON(`https://rms.api.bbc.co.uk/v2/broadcasts/poll/${service}?limit=8`);
  const programmes = (json.data ?? []).map(b => ({
    ...track({
      title: b.titles?.primary, subtitle: b.titles?.secondary,
      detail: b.synopses?.medium ?? b.synopses?.short,
      artwork: bbcImage(b), time: date(b.start),
    }),
    end: date(b.end),
  })).filter(p => p.time && p.end > Date.now());
  const now = programmes.find(p => p.time <= Date.now()) ?? programmes[0];
  if (!now) return nothing();
  return { current: now, start: now.time, end: now.end, listTitle: 'Coming up', list: programmes.filter(p => p.time > now.time) };
}

/** BBC music stations: the programme, with the song currently playing on top when there is one. */
async function bbcMusic(service) {
  const [result, json] = await Promise.all([
    bbcSchedule(service),
    getJSON(`https://rms.api.bbc.co.uk/v2/services/${service}/segments/latest?limit=8`),
  ]);
  const programme = result.current?.title;
  const songs = (json.data ?? []).filter(s => s.titles?.primary).map(s => ({
    isNow: s.offset?.now_playing === true,
    song: track({
      title: s.titles.secondary, subtitle: s.titles.primary,
      detail: programme && `On ${programme}`, artwork: bbcImage(s),
    }),
  }));
  const playing = songs.find(s => s.isNow);
  if (playing) Object.assign(result, { current: playing.song, start: null, end: null });
  return { ...result, listTitle: 'Recently played', list: songs.filter(s => !s.isNow).map(s => s.song) };
}

const bbcImage = item => item.image_url?.replace('{recipe}', '640x640');

let rnzPage = { html: '', expires: 0 };

/** RNZ National's published schedule for today. It changes rarely, so it's fetched at most every 10 minutes. */
async function rnzNational() {
  if (Date.now() > rnzPage.expires) {
    // Set first, so a failure also waits before asking again.
    rnzPage = { html: rnzPage.html, expires: Date.now() + 10 * 60000 };
    rnzPage.html = await (await get('https://www.rnz.co.nz/national/schedules')).text();
  }
  return parseRNZ(rnzPage.html, Date.now());
}

export function parseRNZ(html, now) {
  const day = html.match(/content="schedule:1:(\d{4})(\d\d)(\d\d)"/);
  if (!day) return nothing();
  const text = s => decodeEntities(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  const items = [...html.matchAll(/<li class="o-digest o-digest--schedule[^>]*>([\s\S]*?)<\/li>/g)].flatMap(([, item]) => {
    const heading = item.match(/<em class="o-digest__time">([\s\S]*?)<\/em>([\s\S]*?)<\/h4>/);
    if (!heading) return [];
    const at = text(heading[1]);
    const [, h, m, half] = at.match(/(\d+):(\d\d)\s*(AM|PM)/i) ?? [];
    const minutes = /noon/i.test(at) ? 720 : /midnight/i.test(at) ? 0 : h ? (h % 12 + (/pm/i.test(half) ? 12 : 0)) * 60 + +m : null;
    if (minutes == null) return [];
    return track({
      title: text(heading[2]), detail: text(item.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? ''),
      time: aucklandTime(+day[1], +day[2], +day[3], minutes),
    });
  });
  const index = items.findLastIndex(p => p.time <= now);
  const midnight = aucklandTime(+day[1], +day[2], +day[3] + 1, 0);
  if (index < 0 || now >= midnight) return nothing();
  return {
    current: { ...items[index], subtitle: 'RNZ National' }, start: items[index].time, end: items[index + 1]?.time ?? midnight,
    listTitle: 'Coming up', list: items.slice(index + 1),
  };
}

/** A New Zealand wall-clock time as epoch milliseconds, allowing for daylight saving. */
function aucklandTime(year, month, day, minutes) {
  const utc = Date.UTC(year, month - 1, day, 0, minutes);
  const offset = at => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Pacific/Auckland', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    }).formatToParts(at).map(x => [x.type, +x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at;
  };
  return utc - offset(utc - offset(utc));
}

async function kexp() {
  const { results: plays = [] } = await getJSON('https://api.kexp.org/v2/plays/?limit=10');
  const tracks = plays.filter(p => p.play_type === 'trackplay' && p.song).map(p => track({
    title: p.song, subtitle: p.artist, detail: p.album, artwork: p.image_uri, time: date(p.airdate),
  }));
  // An "airbreak" on top means the DJ is talking.
  if (plays[0]?.play_type === 'airbreak') {
    return { ...nothing(), current: track({ title: 'DJ on air', subtitle: 'KEXP' }), listTitle: 'Recently played', list: tracks };
  }
  return recent(tracks);
}

async function wnyc() {
  const { current_show: show } = await getJSON('https://api.wnyc.org/api/v1/whats_on/wnyc-fm939/');
  if (!show?.title) return nothing();
  return {
    ...nothing(),
    current: track({
      title: decodeEntities(show.title),
      detail: decodeEntities((show.description ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim(),
      artwork: show.fullImage?.url,
    }),
    start: date(show.iso_start), end: date(show.iso_end),
  };
}

/** KCRW only lists songs during its music shows, so an old list means a news or talk programme is on. */
async function kcrw() {
  const plays = await getJSON('https://tracklist-api.kcrw.com/Simulcast/all/1?page_size=10');
  const latest = plays[0];
  if (!latest || Date.now() - date(latest.datetime) > 15 * 60000) return nothing();
  const tracks = plays.filter(p => p.title && p.artist !== '[BREAK]').map(p => track({
    title: p.title, subtitle: p.artist, detail: p.album, artwork: p.albumImageLarge, time: date(p.datetime),
  }));
  // A "[BREAK]" on top means the host is talking.
  if (latest.artist === '[BREAK]') {
    return {
      ...nothing(),
      current: track({ title: latest.program_title, subtitle: latest.host && `With ${latest.host}` }),
      listTitle: 'Recently played', list: tracks,
    };
  }
  return recent(tracks);
}

async function fip() {
  const { steps, levels } = await getJSON('https://api.radiofrance.fr/livemeta/pull/7');
  const { items, position } = levels?.[0] ?? {};
  if (!steps || !items || position == null) return nothing();
  const toTrack = id => {
    const s = steps[id];
    return s?.title ? track({
      title: titleCase(s.title), subtitle: titleCase(s.authors),
      detail: [s.titreAlbum, s.anneeEditionMusique].filter(Boolean).join(' · '),
      artwork: s.visual, time: s.start ? s.start * 1000 : null,
    }) : null;
  };
  const step = steps[items[position]];
  return {
    current: toTrack(items[position]),
    start: step?.start ? step.start * 1000 : null, end: step?.end ? step.end * 1000 : null,
    listTitle: 'Recently played', list: items.slice(0, position).reverse().map(toTrack).filter(Boolean),
  };
}

async function radioParadise() {
  const json = await getJSON('https://api.radioparadise.com/api/now_playing?chan=0');
  if (!json.title) return nothing();
  return {
    ...nothing(),
    current: track({
      title: json.title, subtitle: json.artist,
      detail: [json.album, json.year].filter(Boolean).join(' · '), artwork: json.cover,
    }),
  };
}

async function nts(channel) {
  const json = await getJSON('https://www.nts.live/api/v2/live');
  const result = json.results?.find(r => r.channel_name === channel);
  if (!result?.now) return nothing();
  const show = b => track({
    title: titleCase(decodeEntities(b.broadcast_title ?? '')),
    subtitle: b.embeds?.details?.location_long,
    detail: decodeEntities(b.embeds?.details?.description ?? ''),
    artwork: b.embeds?.details?.media?.picture_large,
    time: date(b.start_timestamp),
  });
  const upcoming = Array.from({ length: 17 }, (_, i) => result[i ? `next${i + 1}` : 'next']).filter(Boolean);
  return {
    current: show(result.now), start: date(result.now.start_timestamp), end: date(result.now.end_timestamp),
    listTitle: 'Coming up', list: upcoming.map(show),
  };
}

let somaImages;

async function soma(id) {
  // SomaFM tracks rarely have album art, so use the channel's own artwork.
  const [json, images] = await Promise.all([
    getJSON(`https://somafm.com/songs/${id}.json`),
    somaImages ?? getJSON('https://somafm.com/channels.json')
      .then(c => (somaImages = Object.fromEntries((c.channels ?? []).map(x => [x.id, x.xlimage]))))
      .catch(() => ({})),
  ]);
  return recent((json.songs ?? []).slice(0, 8).map(s => track({
    title: s.title, subtitle: s.artist, detail: s.album,
    artwork: s.albumArt || images[id], time: s.date ? s.date * 1000 : null,
  })));
}

// Helpers

const nothing = () => ({ current: null, start: null, end: null, listTitle: '', list: [] });
const recent = tracks => ({ ...nothing(), current: tracks[0] ?? null, listTitle: 'Recently played', list: tracks.slice(1) });

function track({ title, subtitle, detail, artwork, time }) {
  return {
    title: title || '', subtitle: subtitle || '', detail: detail || '',
    // The page is https, so artwork has to be too.
    artwork: artwork ? artwork.replace(/^http:/, 'https:') : null,
    time: time ?? null,
  };
}

async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (RadioWeb)' }, signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error(`${new URL(url).host} returned ${response.status}`);
  return response;
}
const getJSON = async url => (await get(url)).json();

const date = value => (typeof value === 'string' && Date.parse(value)) || null;

const decodeEntities = s => s.replace(/&quot;/g, '"').replace(/&#0?39;|&rsquo;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** FIP and NTS often send titles in capitals; show them in title case instead. */
function titleCase(s = '') {
  s ??= '';
  const letters = s.match(/\p{L}/gu)?.join('') ?? '';
  if (letters.length <= 3 || letters !== letters.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[^\p{L}'’])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
}
