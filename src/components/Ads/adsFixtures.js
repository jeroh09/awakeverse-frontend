// src/components/Ads/adsFixtures.js
// Sample adverts for the Ad studio while ADS_FIXTURES_ON (adsConfig.js: development on localhost
// only). Loaded only then, by adsApi.js. Shapes as in the contract of 15 Dec (step 7c). Each Ad follows the contract's Ad object; the brands are the invented ones from our
// tests (SOLVARI, TALVO, MARRO, VERDO). Pictures are small drawn posters (data: URLs).
//   15001 SOLVARI cold brew   picture door · talk          (barista + narrator)
//   15002 MARRO opening night story door   · talk          (Ama, Kojo, Efua, Chef, Narrator)
//   15003 TALVO               picture door · scene_review  (7 scenes, 5 approved; drawing was stopped)
//   15004 VERDO plant care    idea door    · shooting      (4 scenes, 2 shot)
//   15005 SOLVARI summer      picture door · finished
// plus older cards (one whose drawing failed, one from the old Ad setup, studio:false), so Your
// adverts has more than one page of 12. The list pages with a cursor, as the server's does.
// Changes made here (create, patch, delete) last until the page is reloaded.

export const settings = { delay: 250 };

const H = 3600 * 1000;
const at = (hoursAgo) => new Date(Date.now() - hoursAgo * H).toISOString();
const copy = (v) => JSON.parse(JSON.stringify(v));
const later = (v) => new Promise((res) => setTimeout(() => res(copy(v)), settings.delay));
const fail = (status, code, error) => new Promise((_, rej) => setTimeout(() => {
  const e = new Error(`HTTP ${status}`);
  e.response = { status, data: { error, code } };
  rej(e);
}, settings.delay));

// A small flat poster: two colours and a word.
export const poster = (a, b, word, ink = '#F5F5DC') => 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 130"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">`
  + `<stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`
  + `<rect width="90" height="130" fill="url(#g)"/><circle cx="45" cy="52" r="22" fill="${ink}" opacity=".85"/>`
  + `<text x="45" y="112" font-family="Figtree,Arial,sans-serif" font-size="11" font-weight="800" text-anchor="middle" fill="${ink}">${word}</text></svg>`);

const DOOR_CDN = 'https://awakeverse-blog.lon1.cdn.digitaloceanspaces.com/content/ads/doors';
const doorMedia = (d) => ({ video_url: `${DOOR_CDN}/ads-door-${d}.mp4`, poster_url: `${DOOR_CDN}/ads-door-${d}.jpg` });
// Sample files that are never there (.invalid never resolves), so the cards show their fallbacks.
const SAMPLE_FILES = 'https://samples.invalid/ads';

const AVAILABLE = {
  on: true, doors: ['idea', 'story', 'picture'], lengths: [10, 15, 20, 30, 45, 60], default_length: 15,
  ratios: ['9:16', '16:9'], default_ratio: '9:16',
  looks: ['photoreal', 'anime', 'cartoon', 'comic_book', 'stylized_real'], default_look: 'photoreal',
  look_labels: { photoreal: 'Photoreal', anime: 'Anime', cartoon: 'Cartoon', comic_book: 'Comic book', stylized_real: 'Realistic' },
  kinds: ['montage', 'story', 'product_hero', 'place', 'event', 'app'], upload_roles: ['product', 'logo', 'place', 'brand'],
  people_modes: ['none', 'hands', 'behind', 'full'],
  door_media: { idea: doorMedia('idea'), story: doorMedia('story'), picture: doorMedia('picture') },
};
const NO_OUTPUTS = { film_url: null, advert_url: null, cut_6s_url: null, other_shape_url: null, thumbnail_url: null, preview_url: null };
const outputs = (over) => ({ ...NO_OUTPUTS, ...over });
let wordN = 0;
const word = (text, where, from, scenes, note) => ({ key: `w_sample${String(++wordN).padStart(4, '0')}`, text, where, from, scenes, note });

const base = (over) => ({
  id: 0, title: '', door: 'picture', studio: true, stage: 'talk',
  length: 15, ratio: '9:16', look: 'photoreal', film_seconds: 12, end_card_seconds: 3, locked: false, look_locked: false,
  idea: null, script: '', check: [], uploads: [], people: 'none', cast: [], words: [], product: null, scenes: [],
  scenes_stale: false, estimate: null, job: null, people_kept_until: null, film_seconds_made: null, reshoots_left: 6,
  brand: null, branding: 'product_only', places: [],
  finish: { end_card: 'hold', ai_label: 'none', captions: true, show_name: true, brand_color: '#1F3A2E', ink: '#FFFFFF',
    brand: { name: '', offer: '', cta: '', url: '' }, logo_url: null },
  package: { advert: true, cut_6s: true, other_shape: false },
  outputs: outputs({}), finish_stale: false,
  updated_at: at(1),
  ...over,
});
const scene = (n, kind, what, pic, over = {}) => ({
  n, kind, what, seconds: 2.5, line: null,
  picture: { status: 'ready', url: pic, small_url: pic, note: null, versions: 1 },
  approved: false, clip: { status: 'waiting', url: null, reason: null }, ...over,
});
const narrator = (lines, voice = 'Warm woman, 40s, London accent') => ({ key: 'narrator', name: 'Narrator', role: 'narrator',
  seen_as: 'not_seen', look: '', voice, lip_sync: false, kept_24h: false, lines });

const P = {
  solvari: poster('#F6B07A', '#A85A2A', 'SOLVARI'),
  marro: poster('#FF8A5B', '#3A1A50', 'MARRO', '#FFC43D'),
  talvo: poster('#FF9A6B', '#6B4AA0', 'TALVO'),
  verdo: poster('#FFE9A8', '#3E9E6A', 'VERDO', '#1A3A2A'),
  summer: poster('#2EC4B6', '#14576F', 'SOLVARI', '#FFC43D'),
};

let ADS = [
  base({
    id: 15001, title: 'SOLVARI cold brew', door: 'picture', stage: 'talk', updated_at: at(0.2), people: 'hands',
    uploads: [{ id: 'u_8f2c', role: 'product', name: 'solvari_bottle.jpg', url: P.solvari, small_url: P.solvari, status: 'ready', note: null }],
    cast: [{ key: 'barista', name: 'Barista', role: 'character', seen_as: 'hands', look: 'Linen apron, rolled sleeves',
      voice: 'Warm man, 30s, London accent', lip_sync: false, kept_24h: false, lines: [{ scene: 2, text: 'Your usual.' }] },
    narrator([{ scene: 3, text: 'Cold brew, made slow.' }], 'Calm woman, 40s, soft Scottish accent')],
    words: [word('SOLVARI', 'holds', 'photo', [1, 3], 'Big brand word. Holds in every shot.'),
      word('500 ML · SMALL BATCH', 'label_shot', 'photo', [3], 'Small print. Exact in the label shot.'),
      word('20% off this week', 'end_card', 'chat', [], 'Drawn on the end card.')],
    outputs: outputs({ thumbnail_url: P.solvari }),
  }),
  base({
    id: 15002, title: 'MARRO opening night', door: 'story', stage: 'talk', length: 20, look: 'stylized_real',
    film_seconds: 17, updated_at: at(2), people: 'full',
    script: 'MARRO — opening night\n\nDusk. AMA, KOJO and EFUA walk up to the MARRO door, laughing.\nInside, a hand lights the last candle on the long table.\nThe CHEF plates a dish under warm festoon lights.\nThe friends raise their glasses.\nAMA: To Marro!\nKOJO: To us.\nNARRATOR (V.O.): One night only. MARRO.\nNight: the name glows over the empty street.',
    check: [{ key: 'length', ok: true, title: 'Fits 20 s', text: '17 s of film and a 3 s end card. 6 scenes.' },
      { key: 'people', ok: false, title: 'People appear', text: 'Ama, Kojo and Efua are seen. They are kept the same for 24 hours after filming.' }],
    cast: [
      { key: 'ama', name: 'Ama', role: 'character', seen_as: 'full', look: 'Rust wool coat, braids, 30s', voice: 'Bright woman, 30s, Ghanaian English', lip_sync: true, kept_24h: true, lines: [{ scene: 4, text: 'To Marro!' }] },
      { key: 'kojo', name: 'Kojo', role: 'character', seen_as: 'full', look: 'Navy jacket, short beard, 30s', voice: 'Low, easy man, 30s, Ghanaian English', lip_sync: true, kept_24h: true, lines: [{ scene: 4, text: 'To us.' }] },
      { key: 'efua', name: 'Efua', role: 'character', seen_as: 'full', look: 'Camel coat, short natural hair', voice: 'Soft woman, 30s, Ghanaian English', lip_sync: false, kept_24h: true, lines: [] },
      { key: 'chef', name: 'Chef', role: 'character', seen_as: 'hands', look: 'White jacket, tattooed forearms', voice: 'Calm man, 50s', lip_sync: false, kept_24h: false, lines: [] },
      narrator([{ scene: 5, text: 'One night only. MARRO.' }])],
    words: [word('MARRO', 'holds', 'brief', [1, 5], 'Over the door and the sign.'),
      word('Sat 14 Dec', 'label_shot', 'chat', [6], 'Small text. On the menu card.')],
    outputs: outputs({ thumbnail_url: P.marro }),
  }),
  base({
    id: 15003, title: 'TALVO, bought in its own shop', door: 'picture', stage: 'scene_review', length: 20, film_seconds: 17,
    updated_at: at(5), people: 'hands',
    cast: [{ key: 'shop_assistant', name: 'Shop assistant', role: 'character', seen_as: 'hands', look: 'Oatmeal knit sleeves',
      voice: 'Soft woman, 20s, Irish accent', lip_sync: false, kept_24h: false, lines: [{ scene: 5, text: 'Enjoy your mornings.' }] },
    narrator([{ scene: 1, text: 'Mornings start here.' }, { scene: 7, text: 'TALVO. Your mornings, heard.' }])],
    words: [word('TALVO', 'holds', 'photo', [1, 2, 5, 7], 'Door, wall, bag, display.'),
      word('GOOD MORNING', 'screen_shot', 'photo', [7], 'On the speaker’s display.'),
      word('Shop now · talvo.com', 'end_card', 'brief', [], 'Drawn exactly.')],
    scenes: [
      scene(1, 'montage', 'Street at dusk, TALVO above the door', P.talvo, { approved: true, line: { speaker: 'narrator', name: 'Narrator', text: 'Mornings start here.' } }),
      scene(2, 'montage', 'Inside: an open floor, four speakers on stands', P.talvo, { approved: true }),
      scene(3, 'montage', 'A hand touches the speaker’s glowing display', P.talvo, { approved: true }),
      scene(4, 'montage', 'Paying: a phone held to the card reader', P.talvo, { approved: true }),
      scene(5, 'montage', 'The TALVO bag handed across the counter', P.talvo, { approved: true, line: { speaker: 'shop_assistant', name: 'Shop assistant', text: 'Enjoy your mornings.' } }),
      scene(6, 'montage', 'At home: the speaker on a shelf, morning light', P.talvo, { picture: { status: 'ready', url: P.talvo, small_url: P.talvo, note: null, versions: 2 } }),
      scene(7, 'screen', 'Close-up: TALVO, GOOD MORNING on the display', P.talvo, { seconds: 5, line: { speaker: 'narrator', name: 'Narrator', text: 'TALVO. Your mornings, heard.' } }),
    ],
    estimate: { credits: 186, film_seconds: 15, shoot_seconds: 16, calls: 2, shot_seconds: 5, end_card_seconds: 3, speakers: 2, lines: 3, can_shoot: false, blockers: ['2 scenes are not approved yet.'] },
    job: { id: 3, kind: 'draw', status: 'stopped', progress: 0.7, message: 'Drawing was stopped. The pictures already drawn are kept.', error: null },
    outputs: outputs({ thumbnail_url: P.talvo }),
  }),
  base({
    id: 15004, title: 'VERDO plant care', door: 'idea', stage: 'shooting', length: 12, film_seconds: 9, look: 'cartoon',
    locked: true, updated_at: at(0.05), people: 'none',
    idea: { brief: { what: 'A plant care app', audience: 'First-time plant owners', one_thing: 'It tells you when to water', name: 'VERDO', length: 12, ratio: '9:16' },
      lenses: { keys: ['seventies_seed_packet'], custom: '' },
      concepts: [{ title: 'Day one', hook: 'A pot, a seedling, a phone buzzes: “Water me, gently.”', story: 'A first-time owner panics, the app calms them, the plant thrives by Friday.', appears: 'in_story' }],
      chosen: 0 },
    scenes: [
      scene(1, 'montage', 'A seedling in a pot on a sunny sill', P.verdo, { approved: true, clip: { status: 'ready', url: null, reason: null } }),
      scene(2, 'screen', 'The phone buzzes: “Water me, gently.”', P.verdo, { approved: true, clip: { status: 'ready', url: null, reason: null } }),
      scene(3, 'montage', 'A watering can tips, the leaves lift', P.verdo, { approved: true, clip: { status: 'filming', url: null, reason: null } }),
      scene(4, 'montage', 'Friday: the plant, tall and green', P.verdo, { approved: true }),
    ],
    job: { id: 14501, kind: 'shoot', status: 'processing', progress: 0.5, message: 'Filming your scenes', error: null },
    outputs: outputs({ thumbnail_url: P.verdo }),
  }),
  base({
    id: 15005, title: 'SOLVARI summer', door: 'picture', stage: 'finished', locked: true, updated_at: at(26), people: 'hands',
    finish: { end_card: 'hold', ai_label: 'none', captions: true, brand_color: '#14576F', ink: '#FFFFFF',
      brand: { name: 'SOLVARI', offer: 'Summer batch, out now', cta: 'Shop now', url: 'solvari.example' }, logo_url: null },
    film_seconds_made: 12,
    outputs: outputs({ thumbnail_url: P.summer, film_url: `${SAMPLE_FILES}/solvari-summer-film.mp4`,
      advert_url: `${SAMPLE_FILES}/solvari-summer.mp4`, cut_6s_url: `${SAMPLE_FILES}/solvari-summer-6s.mp4`,
      preview_url: `${SAMPLE_FILES}/solvari-summer-preview.mp4` }),
  }),
];

// Older cards, list only (opening one gives a finished advert made from the card).
const OLDER = [
  ['TALVO launch week', 'picture', 'finished', 50, P.talvo], ['MARRO brunch', 'story', 'finished', 74, P.marro],
  ['VERDO spring sale', 'idea', 'finished', 98, P.verdo], ['SOLVARI iced latte', 'picture', 'finished', 140, P.solvari],
  ['TALVO gift guide', 'idea', 'scene_review', 160, P.talvo], ['MARRO new menu', 'story', 'finished', 220, P.marro],
  ['VERDO repotting tips', 'idea', 'finished', 300, P.verdo], ['TALVO in the dark', 'picture', 'finished', 400, P.talvo],
  ['MARRO supper club', 'story', 'finished', 480, P.marro], ['VERDO succulents', 'picture', 'finished', 560, P.verdo],
  ['SOLVARI spring', 'idea', 'finished', 900, P.solvari, false],   // made in the old Ad setup
].map(([title, door, stage, hours, thumb, studio = true], i) => base({
  id: 14000 + i, title, door, stage, locked: stage !== 'scene_review', updated_at: at(hours), studio,
  job: title === 'TALVO gift guide'
    ? { id: 2, kind: 'draw', status: 'failed', progress: 0, message: '', error: 'This stopped part-way. Please try again.' } : null,
  // an old advert keeps its film in film_url (contract section 2)
  outputs: outputs({ thumbnail_url: thumb, film_url: studio ? null : `${SAMPLE_FILES}/old-${14000 + i}.mp4` }),
  ...(studio ? {} : { reshoots_left: 0 }),
}));
ADS = [...ADS, ...OLDER];

const card = (a) => ({
  id: a.id, title: a.title, door: a.door, stage: a.stage, length: a.length, ratio: a.ratio, look: a.look,
  thumbnail_url: a.outputs.thumbnail_url, advert_url: a.outputs.advert_url, preview_url: a.outputs.preview_url,
  job: a.job ? { kind: a.job.kind, status: a.job.status, progress: a.job.progress } : null,
  updated_at: a.updated_at, studio: a.studio,
});
const find = (id) => ADS.find((a) => a.id === Number(id));
let nextId = 15100;

// ── brand kits (contract section 11) ──
const HEX = /^#[0-9A-Fa-f]{6}$/;
const inkOn = (hex) => {   // white or near-black text on the brand colour, as the server picks it
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111111' : '#FFFFFF';
};
const LOGO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="120" viewBox="0 0 400 120">'
  + '<circle cx="60" cy="60" r="40" fill="#1F3A2E"/><text x="120" y="76" font-family="Georgia" font-size="48" font-weight="700" fill="#1F3A2E">SOLVARI</text></svg>');
const kitBase = (over) => ({
  id: 0, name: '', is_default: false, logo: null, brand_color: '#1F3A2E', ink: '#FFFFFF', accent_color: null,
  words: { offer: '', cta: '', url: '' }, finish: { end_card: 'hold', ai_label: 'none', captions: true, show_name: true },
  narrator_voice: '', branding: 'product_only', product_id: null, pictures: [], created_at: at(300), updated_at: at(30), ...over,
});
const sampleKits = () => [
  kitBase({ id: 7, name: 'SOLVARI', is_default: true, brand_color: '#B4532A', ink: '#FFFFFF', accent_color: '#E8D9B5',
    logo: { url: LOGO, w: 400, h: 120, alpha: true, colors: ['#1F3A2E', '#B4532A'] },
    words: { offer: '2 for 1 on Sundays', cta: 'Order now', url: 'solvari.example' },
    narrator_voice: 'Warm, calm woman, 40s, Yorkshire accent', product_id: 'p_1a2b3c4d',
    pictures: [
      { id: 'p_1a2b3c4d', role: 'product', name: 'Amber bottle', url: P.solvari, small_url: P.solvari, prompt: 'An amber glass bottle of cold brew with a cream label.', added_at: at(200) },
      { id: 'p_2b3c4d5e', role: 'place', name: 'Café, inside', url: P.summer, small_url: P.summer, prompt: 'A small café counter in morning light.', added_at: at(150) },
    ] }),
  kitBase({ id: 9, name: 'MARRO', brand_color: '#3A1A50', ink: '#FFFFFF', accent_color: '#FFC43D',
    finish: { end_card: 'slate', ai_label: 'inline', captions: true, show_name: true } }),
];
let KITS = sampleKits();
let nextKit = 20;
let nextPic = 100;
const KIT_MAX = 20;
const PIC_MAX = 24;
const kitOf = (kid) => KITS.find((k) => k.id === Number(kid));
const noKit = () => fail(404, 'not_found', 'That brand kit could not be found.');
const listKits = () => [...KITS].sort((x, y) => (y.is_default - x.is_default) || (x.id - y.id));
const makeDefault = (kit) => { KITS.forEach((k) => { k.is_default = k.id === kit.id; }); };
// Check and apply a PATCH body. → an error promise, or null when applied.
function applyKit(kit, body) {
  const next = copy(kit);
  if ('name' in body) {
    if (!String(body.name || '').trim()) return fail(400, 'bad_name', 'Give the kit a name.');
    next.name = String(body.name).trim().slice(0, 80);
  }
  if ('brand_color' in body) {
    if (!HEX.test(String(body.brand_color))) return fail(400, 'bad_color', 'That colour isn’t one we can use. Use a colour like #1F3A2E.');
    next.brand_color = body.brand_color.toUpperCase(); next.ink = inkOn(next.brand_color);
  }
  if ('accent_color' in body) {
    if (body.accent_color !== null && !HEX.test(String(body.accent_color))) return fail(400, 'bad_color', 'That colour isn’t one we can use. Use a colour like #E8D9B5.');
    next.accent_color = body.accent_color ? body.accent_color.toUpperCase() : null;
  }
  if (body.words) {
    const w = body.words;
    if (['offer', 'cta', 'url'].some((k) => k in w && typeof w[k] !== 'string')) return fail(400, 'bad_words', 'Those words couldn’t be saved.');
    next.words = { ...next.words, ...w };
  }
  if (body.finish) {
    const f = body.finish;
    if ('end_card' in f && !['hold', 'slate', 'lower_third'].includes(f.end_card)) return fail(400, 'bad_finish', 'That end card isn’t one of the choices.');
    if ('ai_label' in f && !['inline', 'mark', 'none'].includes(f.ai_label)) return fail(400, 'bad_finish', 'That label isn’t one of the choices.');
    next.finish = { ...next.finish, ...f };
  }
  if ('narrator_voice' in body) next.narrator_voice = String(body.narrator_voice || '').slice(0, 300);
  if ('branding' in body) {
    if (!['product_only', 'brand_around'].includes(body.branding)) return fail(400, 'bad_branding', 'That isn’t one of the choices.');
    next.branding = body.branding;
  }
  if ('product_id' in body) {
    if (body.product_id !== null && !next.pictures.some((p) => p.id === body.product_id && p.role === 'product')) {
      return fail(400, 'bad_brand_kit', 'That picture isn’t one of this kit’s products.');
    }
    next.product_id = body.product_id;
  }
  next.updated_at = new Date().toISOString();
  Object.assign(kit, next);
  if (body.is_default === true) makeDefault(kit);
  return null;
}
const kitRoutes = {
  kits: () => later({ kits: listKits(), max: KIT_MAX }),
  kitGet: (kid) => (kitOf(kid) ? later({ kit: kitOf(kid) }) : noKit()),
  kitCreate: (body = {}) => {
    if (KITS.length >= KIT_MAX) return fail(409, 'too_many', `You have ${KIT_MAX} brand kits, the most there can be. Delete one to make another.`);
    if (!String(body.name || '').trim()) return fail(400, 'bad_name', 'Give the kit a name.');
    const kit = kitBase({ id: nextKit++, name: '', created_at: new Date().toISOString() });
    if (body.from_ad) {
      const ad = find(body.from_ad);
      if (!ad) return fail(400, 'bad_ad', 'That advert could not be found.');
      kit.brand_color = ad.finish.brand_color; kit.ink = ad.finish.ink;
      kit.words = { offer: ad.finish.brand.offer || '', cta: ad.finish.brand.cta || '', url: ad.finish.brand.url || '' };
      const narr = ad.cast.find((c) => c.role === 'narrator');
      if (narr) kit.narrator_voice = narr.voice || '';
      ['end_card', 'ai_label', 'captions', 'show_name'].forEach((k) => { kit.finish[k] = ad.finish[k]; });
    }
    const { name, from_ad: _skip, is_default: isDefault, ...rest } = body;
    const bad = applyKit(kit, { name, ...rest });
    if (bad) { nextKit -= 1; return bad; }
    KITS.push(kit);
    if (isDefault === true || KITS.length === 1) makeDefault(kit);
    return later({ kit });
  },
  kitPatch: (kid, body = {}) => {
    const kit = kitOf(kid);
    if (!kit) return noKit();
    return applyKit(kit, body) || later({ kit });
  },
  kitDelete: (kid) => {
    const kit = kitOf(kid);
    if (!kit) return noKit();
    KITS = KITS.filter((k) => k.id !== kit.id);
    if (kit.is_default && KITS.length) makeDefault(listKits().sort((x, y) => x.id - y.id)[0]);
    return later(null);
  },
  kitLogo: (kid, file) => {
    const kit = kitOf(kid);
    if (!kit) return noKit();
    if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type || '')) return fail(400, 'bad_image', 'That file isn’t a picture we can use. Use a PNG, JPEG or WebP.');
    if (file.size > 5 * 1024 * 1024) return fail(413, 'too_large', 'That logo is bigger than 5 MB.');
    kit.logo = { url: LOGO, w: 400, h: 120, alpha: file.type === 'image/png', colors: ['#1F3A2E'] };
    return later({ kit });
  },
  kitLogoDelete: (kid) => {
    const kit = kitOf(kid);
    if (!kit) return noKit();
    kit.logo = null;
    return later({ kit });
  },
  kitPicture: (kid, body = {}) => {
    const kit = kitOf(kid);
    if (!kit) return noKit();
    if (kit.pictures.length >= PIC_MAX) return fail(409, 'too_many', `A kit keeps ${PIC_MAX} pictures at most. Remove one to add another.`);
    const ad = find(body.ad_id);
    if (!ad) return fail(400, 'bad_ad', 'That advert could not be found.');
    let pic = null;
    if (body.source === 'product' && ad.product && ad.product.url) pic = { url: ad.product.url, name: 'The product', prompt: 'The advert’s product.' };
    if (body.source === 'scene') {
      const sc = ad.scenes.find((x) => x.n === Number(body.n));
      if (sc && sc.picture && sc.picture.status === 'ready') pic = { url: sc.picture.url, name: sc.what, prompt: sc.what };
    }
    if (body.source === 'upload') {
      const up = ad.uploads.find((u) => u.id === body.n);
      if (up && ['ready', 'painted'].includes(up.status) && up.role !== 'logo') pic = { url: up.url, name: up.name, prompt: up.name };
    }
    if (!pic) return fail(400, 'bad_source', 'That picture can’t be kept: it isn’t ready, or isn’t there.');
    const role = body.role || (body.source === 'scene' ? 'place' : 'product');
    if (!['product', 'place'].includes(role)) return fail(400, 'bad_role', 'A kit keeps products and places.');
    const id = `p_s${nextPic++}`;
    kit.pictures.push({ id, role, name: String(body.name || pic.name).slice(0, 80), url: pic.url, small_url: pic.url, prompt: pic.prompt, added_at: new Date().toISOString() });
    if (role === 'product' && !kit.product_id) kit.product_id = id;
    return later({ kit, picture_id: id });
  },
  kitPictureRename: (kid, pid, name) => {
    const kit = kitOf(kid);
    const pic = kit && kit.pictures.find((p) => p.id === pid);
    if (!pic) return noKit();
    if (!String(name || '').trim()) return fail(400, 'bad_name', 'Give the picture a name.');
    pic.name = String(name).trim().slice(0, 80);
    return later({ kit });
  },
  kitPictureDelete: (kid, pid) => {
    const kit = kitOf(kid);
    if (!kit || !kit.pictures.some((p) => p.id === pid)) return noKit();
    kit.pictures = kit.pictures.filter((p) => p.id !== pid);
    if (kit.product_id === pid) { const next = kit.pictures.find((p) => p.role === 'product'); kit.product_id = next ? next.id : null; }
    return later({ kit });
  },
};

// Tests only: set the kits back to the samples, or to none.
export function resetKits(none = false) { KITS = none ? [] : sampleKits(); }

const routes = {
  available: () => later(AVAILABLE),
  // ?limit=&cursor= → { ads, next_cursor, has_more }; no limit → the whole list (up to 200).
  list: ({ limit, cursor } = {}) => {
    const all = [...ADS].sort((x, y) => Date.parse(y.updated_at) - Date.parse(x.updated_at)).map(card);
    if (!limit) return later({ ads: all.slice(0, 200), next_cursor: null, has_more: false });
    const from = cursor ? Number(String(cursor).replace(/^c/, '')) : 0;
    if (!Number.isInteger(from) || from < 0) return fail(400, 'bad_cursor', 'That page of adverts could not be found.');
    const page = all.slice(from, from + limit);
    const more = from + limit < all.length;
    return later({ ads: page, next_cursor: more ? `c${from + limit}` : null, has_more: more });
  },
  get: (id) => (find(id) ? later({ ad: find(id) }) : fail(404, 'not_found', 'That advert could not be found.')),
  create: (body = {}) => {
    const door = ['idea', 'story', 'picture'].includes(body.door) ? body.door : 'picture';
    const ad = base({
      id: nextId++, door, title: body.title || 'New advert', stage: 'talk', updated_at: new Date().toISOString(),
      length: body.length || AVAILABLE.default_length, ratio: body.ratio || '9:16', look: body.look || 'photoreal',
      script: door === 'story' ? String(body.script || '') : '',
      idea: door === 'idea' ? { brief: {}, lenses: { keys: [], custom: '' }, concepts: [], chosen: null } : null,
    });
    ad.film_seconds = ad.length - ad.end_card_seconds;
    ADS = [ad, ...ADS];
    return later({ ad });
  },
  patch: (id, body = {}) => {
    const ad = find(id);
    if (!ad) return fail(404, 'not_found', 'That advert could not be found.');
    const fixed = ['length', 'ratio', 'look'].filter((k) => k in body);
    if (fixed.length && (ad.locked || ['shooting', 'shot', 'finishing', 'finished'].includes(ad.stage))) {
      return fail(409, 'locked', 'The length, frame and look are fixed once shooting has begun.');
    }
    ['title', 'length', 'ratio', 'look'].forEach((k) => { if (k in body) ad[k] = body[k]; });
    ad.updated_at = new Date().toISOString();
    return later({ ad });
  },
  remove: (id) => {
    if (!find(id)) return fail(404, 'not_found', 'That advert could not be found.');
    ADS = ADS.filter((a) => a.id !== Number(id));
    return later(true);
  },
  cancel: (id) => {
    const ad = find(id);
    if (!ad) return fail(404, 'not_found', 'That advert could not be found.');
    const job = ad.job;
    if (!job || !['queued', 'processing'].includes(job.status)) return fail(409, 'nothing_running', 'Nothing is being made just now.');
    if (job.kind === 'shoot') {
      ad.job = { ...job, status: 'stopped', message: 'Filming was stopped. 5 seconds were filmed and paid for; the rest was given back.' };
      ad.stage = 'scene_review'; ad.locked = false;
      ad.scenes.forEach((sc) => { if (sc.clip.status === 'filming') sc.clip.status = 'waiting'; });
    } else {
      ad.job = { ...job, status: 'stopped', message: 'Stopped. What was already made is kept.' };
    }
    return later({ ad });
  },
  download: (id, version) => {
    const ad = find(id);
    if (!ad) return fail(404, 'not_found', 'That advert could not be found.');
    const field = { advert: 'advert_url', cut_6s: 'cut_6s_url', other_shape: 'other_shape_url', film: 'film_url' }[version];
    if (!field) return fail(400, 'bad_version', 'That version isn’t one of the advert’s.');
    const url = ad.outputs[field];
    if (!url) return fail(404, 'not_ready', 'That version hasn’t been made yet.');
    const filename = `${ad.title.replace(/[^A-Za-z0-9]+/g, '_')}${version === 'advert' ? '' : `_${version}`}.mp4`;
    return later({ url, filename, save_url: `${url}?save=${encodeURIComponent(filename)}` });
  },
  ...kitRoutes,
  notYet: () => fail(409, 'not_ready', 'This part isn’t in the sample adverts yet.'),
};

export function call(name, ...args) {
  const route = routes[name] || routes.notYet;
  return route(...args);
}