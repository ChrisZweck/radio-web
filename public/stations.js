// The station list. Each id also needs a feed in api/_feeds.js ("npm test" checks they match).
const soma = (id, name, tagline, a, b) => ({
  id: `soma-${id}`, name, tagline: `SomaFM · ${tagline}`, category: 'relax', colors: [a, b],
  stream: `https://ice2.somafm.com/${id}-128-aac`,
});

export const categories = { talk: 'News & Talk', music: 'Music', relax: 'Jazz, Classical & Chill' };

export const stations = [
  // News & talk
  { id: 'rnz-national', name: 'RNZ National', tagline: 'New Zealand news, current affairs and conversation', category: 'talk', colors: ['#DA2128', '#7A0F14'],
    stream: 'https://rnz.streamguys1.com/national/national/playlist.m3u8' },
  { id: 'rnz-pacific', name: 'RNZ Pacific', tagline: 'News and stories from across the Pacific', category: 'talk', colors: ['#00A3AD', '#00494E'],
    stream: 'https://rnz.streamguys1.com/pacific/pacific/playlist.m3u8' },
  { id: 'abc-rn', name: 'ABC Radio National', tagline: 'Ideas, science, arts and in-depth talk from Australia', category: 'talk', colors: ['#E8542E', '#8A2A12'],
    stream: 'https://streaming.abc-cdn.net.au/audio/hls/rnnsw.m3u8' },
  { id: 'abc-newsradio', name: 'ABC NewsRadio', tagline: 'Live, continuous news from Australia', category: 'talk', colors: ['#1F4E79', '#0B1F33'],
    stream: 'https://streaming.abc-cdn.net.au/audio/hls/newsradio.m3u8' },
  { id: 'bbc-radio4', name: 'BBC Radio 4', tagline: 'News, drama, comedy and documentaries', category: 'talk', colors: ['#1A5CF0', '#0036A8'],
    stream: 'https://as-hls-ww-live.akamaized.net/pool_55057080/live/ww/bbc_radio_fourfm/bbc_radio_fourfm.isml/bbc_radio_fourfm-audio%3d320000.norewind.m3u8' },
  { id: 'bbc-world-service', name: 'BBC World Service', tagline: 'International news around the clock', category: 'talk', colors: ['#C8102E', '#5C0715'],
    // This address can move, so the app also asks /api/stream for the current one.
    lookup: true,
    stream: 'https://a.files.bbci.co.uk/ms6/live/3441A116-B12E-4D2F-ACA8-C1984642FA4B/audio/simulcast/hls/nonuk/pc_hd_abr_v2/aks/bbc_world_service.m3u8' },
  { id: 'wnyc', name: 'WNYC', tagline: 'News, culture and conversation from New York', category: 'talk', colors: ['#5B4B9A', '#241C47'],
    stream: 'https://fm939.wnyc.org/wnycfm' },
  { id: 'npr', name: 'NPR', tagline: "News and talk from America's public radio network", category: 'talk', colors: ['#2D6CB5', '#122B4A'],
    stream: 'https://npr-ice.streamguys1.com/live.mp3' },

  // Music
  { id: 'abc-doublej', name: 'Double J', tagline: 'Music from your past, present and future', category: 'music', colors: ['#3A3A3A', '#000000'],
    stream: 'https://streaming.abc-cdn.net.au/audio/hls/doublejnsw.m3u8' },
  { id: 'abc-triplej', name: 'triple j', tagline: "New music first, from Australia's youth broadcaster", category: 'music', colors: ['#E4002B', '#7D0018'],
    stream: 'https://streaming.abc-cdn.net.au/audio/hls/triplejnsw.m3u8' },
  { id: 'bbc-6music', name: 'BBC Radio 6 Music', tagline: "The BBC's alternative music station", category: 'music', colors: ['#1E8C6E', '#0B4436'],
    stream: 'https://as-hls-ww-live.akamaized.net/pool_81827798/live/ww/bbc_6music/bbc_6music.isml/bbc_6music-audio%3d320000.norewind.m3u8' },
  { id: 'kexp', name: 'KEXP', tagline: 'Listener-powered radio from Seattle', category: 'music', colors: ['#F6A21E', '#8C5300'],
    stream: 'https://kexp.streamguys1.com/kexp160.aac' },
  { id: 'kcrw', name: 'KCRW', tagline: 'New music, news and culture from Los Angeles', category: 'music', colors: ['#0092C8', '#003F57'],
    stream: 'https://streams.kcrw.com/kcrw_mp3' },
  { id: 'fip', name: 'FIP', tagline: 'Eclectic music from Radio France, hardly any talk', category: 'music', colors: ['#E5007D', '#6B003A'],
    stream: 'https://stream.radiofrance.fr/fip/fip.m3u8' },
  { id: 'radio-paradise', name: 'Radio Paradise', tagline: 'Hand-picked eclectic mix, no ads', category: 'music', colors: ['#2E6DA4', '#123552'],
    stream: 'https://stream.radioparadise.com/aac-320' },
  { id: 'nts-1', name: 'NTS 1', tagline: 'Underground radio from London and beyond', category: 'music', colors: ['#2B2B2B', '#000000'],
    stream: 'https://stream-relay-geo.ntslive.net/stream' },
  { id: 'nts-2', name: 'NTS 2', tagline: "NTS's second live channel", category: 'music', colors: ['#4A4A4A', '#111111'],
    stream: 'https://stream-relay-geo.ntslive.net/stream2' },

  // Jazz, classical and chill
  { id: 'abc-jazz', name: 'ABC Jazz', tagline: 'Jazz around the clock', category: 'relax', colors: ['#6C3FB5', '#2E1557'],
    stream: 'https://streaming.abc-cdn.net.au/audio/hls/abcjazz.m3u8' },
  { id: 'abc-classic', name: 'ABC Classic', tagline: 'Classical music to lift your day', category: 'relax', colors: ['#B08D57', '#4D3A1E'],
    stream: 'https://streaming.abc-cdn.net.au/audio/hls/classicnsw.m3u8' },
  soma('groovesalad', 'Groove Salad', 'ambient and downtempo beats', '#4E9A3A', '#1D3D15'),
  soma('dronezone', 'Drone Zone', 'atmospheric textures, minimal beats', '#35506B', '#101A24'),
  soma('deepspaceone', 'Deep Space One', 'deep ambient electronica', '#23305E', '#080C1F'),
  soma('lush', 'Lush', 'sensuous vocals, mellow electronica', '#B35A7A', '#4A1F30'),
  soma('indiepop', 'Indie Pop Rocks!', 'new and classic indie pop', '#E0703A', '#6E2E10'),
  soma('secretagent', 'Secret Agent', 'spy-movie lounge soundtrack', '#3E3E3E', '#121212'),
];
