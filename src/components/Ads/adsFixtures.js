// src/components/Ads/adsFixtures.js
// Sample adverts for the Ad studio while ADS_FIXTURES_ON (adsConfig.js: development on localhost
// only). Loaded only then, by adsApi.js. Shapes as in the contract of 15 Dec (step 7c). Each Ad follows the contract's Ad object; the brands are the invented ones from our
// tests (SOLVARI, TALVO, MARRO, VERDO). Pictures are small drawn posters (data: URLs).
//   15001 SOLVARI cold brew   picture door · talk          (barista + narrator)
//   15002 MARRO opening night story door   · talk          (Ama, Kojo, Efua, Chef, Narrator)
//   15003 TALVO               picture door · scene_review  (7 scenes, 5 approved; drawing was stopped)
//   15004 VERDO plant care    idea door    · shooting      (4 scenes, 2 shot)
//   15005 SOLVARI summer      picture door · finished      (4 scenes filmed; the 24 h for people have passed)
// plus older cards (one whose drawing failed, one from the old Ad setup, studio:false), so Your
// adverts has more than one page of 12. The list pages with a cursor, as the server's does.
// Changes made here (create, patch, delete) last until the page is reloaded.

import { callsOf } from './adsStages';

// delay: every answer; streamMs: between the chat's lines; checkMs: how long a picture is "checked".
// drawMs, filmMs, finishMs: a picture, a clip, a finish. credits: what the user has.
// keptHours: how long people are kept after a clip with people (24 on the server).
export const settings = { delay: 250, streamMs: 35, checkMs: 1600, drawMs: 900, filmMs: 1400, finishMs: 2500, credits: 1240, keptHours: 24 };

const H = 3600 * 1000;
const at = (hoursAgo) => new Date(Date.now() - hoursAgo * H).toISOString();
const copy = (v) => JSON.parse(JSON.stringify(v));
const later = (v) => new Promise((res) => setTimeout(() => res(copy(v)), settings.delay));
const fail = (status, code, error, extra = {}) => new Promise((_, rej) => setTimeout(() => {
  const e = new Error(`HTTP ${status}`);
  e.response = { status, data: { error, code, ...extra } };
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
  idea: null, script: '', check: [], uploads: [], attachments: [], people: 'none', cast: [], words: [], product: null, scenes: [],
  cut_style: 'fast', cut_style_chosen: false,
  scenes_stale: false, scenes_changed: [], cast_pictures: [], script_by_user: false, estimate: null, job: null, people_kept_until: null, film_seconds_made: null, reshoots_left: 6,
  brand: null, branding: 'product_only', places: [],
  finish: { end_card: 'hold', ai_label: 'none', captions: true, show_name: true, brand_color: '#1F3A2E', ink: '#FFFFFF',
    brand: { name: '', offer: '', cta: '', url: '' }, logo_url: null },
  package: { advert: true, cut_6s: true, other_shape: false },
  outputs: outputs({}), finish_stale: false,
  updated_at: at(1),
  ...over,
});
const scene = (n, kind, what, pic, over = {}) => ({
  n, kind, what, action: what, seconds: 2.5, join: 'cut', seconds_fixed: false, line: null, end: '', end_picture: null, ends_on: null,
  picture: { status: 'ready', url: pic, small_url: pic, note: null, versions: 1 },
  approved: false, clip: { status: 'waiting', url: null, reason: null }, ...over,
});
const filmedClip = (id, n, over = {}) => ({ approved: true, clip: { status: 'ready', url: `${SAMPLE_FILES}/clip-${id}-${n}.mp4`, reason: null }, ...over });
const narrator = (lines, voice = 'Warm woman, 40s, London accent') => ({ key: 'narrator', name: 'Narrator', role: 'narrator',
  seen_as: 'not_seen', look: '', voice, lip_sync: false, kept_24h: false, lines });

const P = {
  solvari: poster('#F6B07A', '#A85A2A', 'SOLVARI'),
  marro: poster('#FF8A5B', '#3A1A50', 'MARRO', '#FFC43D'),
  talvo: poster('#FF9A6B', '#6B4AA0', 'TALVO'),
  verdo: poster('#FFE9A8', '#3E9E6A', 'VERDO', '#1A3A2A'),
  summer: poster('#2EC4B6', '#14576F', 'SOLVARI', '#FFC43D'),
};

const sampleAds = () => [
  base({
    id: 15001, title: 'SOLVARI cold brew', door: 'picture', stage: 'talk', updated_at: at(0.2), people: 'hands',
    brand: { kit_id: 7, name: 'SOLVARI', copied_at: at(0.3) },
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
      { key: 'lines', ok: true, title: 'Lines fit their scenes', text: '2 speakers on screen and the narrator. Nobody talks over anybody.' },
      { key: 'people', ok: false, title: 'People appear', text: 'Ama, Kojo and Efua are seen. They are kept the same for 24 hours after filming.' },
      { key: 'small_text', ok: false, title: 'Small text', text: '“Sat 14 Dec” is small, so it goes on the menu card and the end card.' }],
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
    updated_at: at(5), people: 'hands', cut_style: 'story', cut_style_chosen: true,
    uploads: [{ id: 'u_talvo1', role: 'product', name: 'talvo_speaker.jpg', url: P.talvo, small_url: P.talvo, status: 'ready', note: null, words: ['TALVO'], painted: false },
      { id: 'u_talvo2', role: 'logo', name: 'talvo_logo.png', url: P.talvo, small_url: P.talvo, status: 'ready', note: null, words: ['TALVO'], painted: false }],
    cast: [{ key: 'shop_assistant', name: 'Shop assistant', role: 'character', seen_as: 'hands', look: 'Oatmeal knit sleeves',
      voice: 'Soft woman, 20s, Irish accent', lip_sync: false, kept_24h: false, lines: [{ scene: 5, text: 'Enjoy your mornings.' }] },
    narrator([{ scene: 1, text: 'Mornings start here.' }, { scene: 7, text: 'TALVO. Your mornings, heard.' }])],
    words: [word('TALVO', 'holds', 'photo', [1, 2, 5, 7], 'Door, wall, bag, display.'),
      word('GOOD MORNING', 'screen_shot', 'photo', [7], 'On the speaker’s display.'),
      word('Shop now · talvo.com', 'end_card', 'brief', [], 'Drawn exactly.')],
    scenes: [
      scene(1, 'montage', 'Street at dusk, TALVO above the door', scenePic(1, 1), { seconds: 3, approved: true, line: { speaker: 'narrator', name: 'Narrator', text: 'Mornings start here.' },
        end: 'The door swings open and warm light spills onto the street', ends_on: 'own', end_picture: endPic(1, 1) }),
      scene(2, 'montage', 'Inside: an open floor, four speakers on stands', scenePic(2, 1), { seconds: 2, approved: true, end: 'The camera drifts to the speaker on the left', ends_on: 'next' }),
      scene(3, 'montage', 'A hand touches the speaker’s glowing display', scenePic(3, 1), { seconds: 1.5, join: 'flow', approved: true }),
      scene(4, 'montage', 'Paying: a phone held to the card reader', scenePic(4, 1), { seconds: 2, approved: true,
        end: 'The reader flashes green', ends_on: 'own', end_picture: { status: 'waiting', url: null, small_url: null, note: null, versions: 0 } }),
      scene(5, 'montage', 'The TALVO bag handed across the counter', scenePic(5, 1), { seconds: 2.5, approved: true, line: { speaker: 'shop_assistant', name: 'Shop assistant', text: 'Enjoy your mornings.' } }),
      scene(6, 'montage', 'At home: the speaker on a shelf, morning light', scenePic(6, 1), { seconds: 3, seconds_fixed: true, picture: { status: 'ready', url: scenePic(6, 2), small_url: scenePic(6, 2), note: null, versions: 2, history: [scenePic(6, 1)] } }),
      scene(7, 'screen', 'Close-up: TALVO, GOOD MORNING on the display', scenePic(7, 1), { seconds: 5,
        picture: { status: 'ready', url: scenePic(7, 1), small_url: scenePic(7, 1), end_url: poster('#141B2E', '#6E8BFF', 'GOOD MORNING'), note: null, versions: 1 }, line: { speaker: 'narrator', name: 'Narrator', text: 'TALVO. Your mornings, heard.' } }),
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
    job: { id: 14501, kind: 'shoot', status: 'processing', progress: 0.5, message: 'Filming scene 3 (3 of 4)', phase: 'filming', error: null },
    outputs: outputs({ thumbnail_url: P.verdo }),
  }),
  base({
    id: 15006, title: 'Untitled advert', door: 'idea', stage: 'talk', updated_at: at(0.1),
    idea: sampleIdea(),
  }),
  base({
    id: 15005, title: 'SOLVARI summer', door: 'picture', stage: 'finished', locked: true, updated_at: at(26), people: 'full',
    brand: { kit_id: 7, name: 'SOLVARI', copied_at: at(30) },
    people_kept_until: at(2), reshoots_left: 5,
    scenes: [
      scene(1, 'montage', 'A beach café at noon, SOLVARI on the awning', P.summer, filmedClip(15005, 1, { seconds: 3 })),
      scene(2, 'montage', 'Ice tumbles into a tall glass', P.summer, filmedClip(15005, 2, { seconds: 2.5 })),
      scene(3, 'montage', 'Two friends clink glasses by the sea', P.summer, filmedClip(15005, 3, { seconds: 2.5,
        line: { speaker: 'friend', name: 'Friend', text: 'Summer in a glass.' } })),
      scene(4, 'label', 'Close-up: the SOLVARI label, beads of water', P.summer, filmedClip(15005, 4, { seconds: 4,
        line: { speaker: 'narrator', name: 'Narrator', text: 'SOLVARI. Summer batch.' } })),
    ],
    finish: { end_card: 'hold', ai_label: 'none', captions: true, brand_color: '#14576F', ink: '#FFFFFF',
      brand: { name: 'SOLVARI', offer: 'Summer batch, out now', cta: 'Shop now', url: 'solvari.example' }, logo_url: null },
    film_seconds_made: 12,
    outputs: outputs({ thumbnail_url: P.summer, film_url: `${SAMPLE_FILES}/solvari-summer-film.mp4`,
      advert_url: `${SAMPLE_FILES}/solvari-summer.mp4`, cut_6s_url: `${SAMPLE_FILES}/solvari-summer-6s.mp4`,
      preview_url: `${SAMPLE_FILES}/solvari-summer-preview.mp4` }),
  }),
];

// Older cards, list only (opening one gives a finished advert made from the card).
const sampleOlder = () => [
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
// (ADS is filled near the end of this file, once every helper the samples use is defined.)

const card = (a) => ({
  id: a.id, title: a.title, door: a.door, stage: a.stage, length: a.length, ratio: a.ratio, look: a.look,
  thumbnail_url: a.outputs.thumbnail_url, advert_url: a.outputs.advert_url, preview_url: a.outputs.preview_url,
  job: a.job ? { kind: a.job.kind, status: a.job.status, progress: a.job.progress, message: a.job.message || '', phase: a.job.phase || null } : null,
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
// A picture kept from an advert is always ready (contract section 11).
const KEPT = { from: 'ad', status: 'ready', note: null, words: [], painted: false };
const sampleKits = () => [
  kitBase({ id: 7, name: 'SOLVARI', is_default: true, brand_color: '#B4532A', ink: '#FFFFFF', accent_color: '#E8D9B5',
    logo: { url: LOGO, w: 400, h: 120, alpha: true, colors: ['#1F3A2E', '#B4532A'] },
    words: { offer: '2 for 1 on Sundays', cta: 'Order now', url: 'solvari.example' },
    narrator_voice: 'Warm, calm woman, 40s, Yorkshire accent', product_id: 'p_1a2b3c4d',
    pictures: [
      { id: 'p_1a2b3c4d', role: 'product', name: 'Amber bottle', url: P.solvari, small_url: P.solvari, prompt: 'An amber glass bottle of cold brew with a cream label.', added_at: at(200), ...KEPT },
      { id: 'p_2b3c4d5e', role: 'place', name: 'Café, inside', url: P.summer, small_url: P.summer, prompt: 'A small café counter in morning light.', added_at: at(150), ...KEPT },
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
    const pic = next.pictures.find((p) => p.id === body.product_id && p.role === 'product');
    if (body.product_id !== null && !pic) {
      return fail(400, 'bad_brand_kit', 'That picture isn’t one of this kit’s products.');
    }
    if (pic && pic.status && !['ready', 'painted'].includes(pic.status)) {
      return fail(409, 'not_ready', 'Only a checked photo can be the product. Wait for the check, or check it again.');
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
    kit.pictures.push({ id, role, name: String(body.name || pic.name).slice(0, 80), url: pic.url, small_url: pic.url, prompt: pic.prompt, added_at: new Date().toISOString(), ...KEPT });
    if (role === 'product' && !kit.product_id) kit.product_id = id;
    return later({ kit, picture_id: id });
  },
  kitUpload: (kid, file, role, name) => {
    const kit = kitOf(kid);
    if (!kit) return noKit();
    if (kit.pictures.length >= PIC_MAX) return fail(409, 'too_many', `A kit keeps ${PIC_MAX} pictures at most. Remove one to add another.`);
    if (!['product', 'place'].includes(role)) return fail(400, 'bad_role', 'A kit keeps products and places.');
    if (!file || !UPLOAD_TYPES.includes(file.type)) return fail(400, 'bad_image', 'That file isn’t a picture we can use. Use a PNG, JPEG or WebP.');
    if (file.size > 10 * 1024 * 1024) return fail(413, 'too_large', 'That picture is bigger than 10 MB.');
    const id = `p_u${nextPic++}`;
    const img = poster(role === 'place' ? '#2EC4B6' : '#FFC43D', '#14576F', role.toUpperCase());
    const pic = { id, role, name: String(name || file.name).slice(0, 80), url: img, small_url: img, prompt: '', added_at: new Date().toISOString(),
      from: 'upload', status: 'checking', note: null, words: [], painted: false };
    kit.pictures.push(pic);
    checkKitPicture(kit, pic);
    return later({ kit, picture_id: id });
  },
  kitPictureCheck: (kid, pid) => {
    const kit = kitOf(kid);
    const pic = kit && kit.pictures.find((p) => p.id === pid);
    if (!pic) return noKit();
    if (!['failed', 'refused'].includes(pic.status)) return fail(409, 'not_ready', 'Only a photo that couldn’t be used can be checked again.');
    pic.status = 'checking'; pic.note = null;
    checkKitPicture(kit, pic);
    return later({ kit });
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

// A kit's own photo is checked as an advert's upload is (finishCheck): refused, failed once, painted, or ready.
function checkKitPicture(kit, pic) {
  setTimeout(() => {
    if (pic.status !== 'checking') return;
    const name = String(pic.name).toLowerCase();
    if (name.includes('refuse')) {
      pic.status = 'refused'; pic.note = 'This photo shows real people we couldn’t repaint, so it can’t be used. Try one without people.';
    } else if (name.includes('blur') && !pic.tried) {
      pic.status = 'failed'; pic.note = 'We couldn’t check this picture just now. Press Check again.'; pic.tried = true;
    } else if (name.includes('people')) {
      pic.status = 'painted'; pic.painted = true;
      pic.note = 'People in this picture were repainted in a painterly style, so the video model can use it. Everything else is as you uploaded it.';
    } else {
      pic.status = 'ready'; pic.note = null; pic.words = pic.role === 'product' ? ['SAMPLE'] : [];
    }
    if (pic.role === 'product' && ['ready', 'painted'].includes(pic.status) && !kit.product_id) kit.product_id = pic.id;
  }, settings.checkMs);
}

// Copy a kit into an advert (contract section 11): the end card's name, words, colour and
// choices, the logo, the narrator's voice (when the script gives none), THE product picture, the
// places and the branding. → what was copied, in words.
function copyKit(ad, kit) {
  const ok = (p) => !p.status || ['ready', 'painted'].includes(p.status);
  const got = [];
  ad.brand = { kit_id: kit.id, name: kit.name, copied_at: new Date().toISOString() };
  ad.finish = { ...ad.finish, ...(kit.finish || {}), brand_color: kit.brand_color, ink: kit.ink || inkOn(kit.brand_color),
    brand: { name: kit.name, offer: (kit.words && kit.words.offer) || '', cta: (kit.words && kit.words.cta) || '', url: (kit.words && kit.words.url) || '' },
    logo_url: kit.logo ? kit.logo.url : null };
  got.push('the end card’s words and colours');
  if (kit.logo) got.push('the logo');
  const narr = (ad.cast || []).find((c) => c.role === 'narrator');
  if (kit.narrator_voice && narr && !narr.voice) { narr.voice = kit.narrator_voice; got.push('the narrator’s voice'); }
  const product = (kit.pictures || []).find((p) => p.id === kit.product_id && ok(p));
  const before = ad.product && ad.product.url;
  if (product) { ad.product = { url: product.url }; got.push('the product picture'); }
  ad.places = (kit.pictures || []).filter((p) => p.role === 'place' && ok(p)).map((p, i) => ({ n: i + 1, name: p.name, url: p.url, small_url: p.small_url || p.url }));
  if (ad.places.length) got.push(ad.places.length === 1 ? 'a place' : `${ad.places.length} places`);
  ad.branding = kit.branding || 'product_only';
  const told = [`Copied ${kit.name}: ${got.length > 1 ? `${got.slice(0, -1).join(', ')} and ${got[got.length - 1]}` : got[0]}.`];
  const drawn = (ad.scenes || []).some((sc) => sc.picture && sc.picture.status === 'ready');
  if (product && before && before !== product.url && drawn) told.push('Scenes already drawn keep the old product until they are drawn again.');
  return told;
}
const brandRoutes = {
  setBrand: (id, kitId) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    if (filmingBegun(ad)) return fail(409, 'locked', 'The brand kit is fixed once filming has begun.');
    if (kitId === null) {
      ad.brand = null;
      return later({ ad, told: ['This advert no longer follows a brand kit. Its end card words, colours and logo stay as they are, as its own.'] });
    }
    const kit = kitOf(kitId);
    if (!kit) return noKit();
    const told = copyKit(ad, kit);
    ad.updated_at = new Date().toISOString();
    return later({ ad, told });
  },
};

// Tests only: set the kits back to the samples, or to none.
export function resetKits(none = false) { KITS = none ? [] : sampleKits(); }
// Tests only: every sample advert and chat as it was at the start.
export function resetSamples() { ADS = [...sampleAds(), ...sampleOlder()]; CHATS = sampleChats(); }

// ── the talk screens: chat, script, planning, uploads (contract sections 2, 3, 5, 7) ──
const SOLVARI_PLAN = [
  'TITLE: SOLVARI cold brew', 'FORMAT: 15 s, vertical', 'CHARACTERS:',
  'BARISTA (30s) — linen apron, rolled sleeves; voice: warm man, 30s, London accent',
  'NARRATOR — voice: calm woman, 40s, soft Scottish accent', '',
  'VISUAL: A quiet café counter on a slow Sunday morning, sun on the wood.', '',
  'VISUAL: The barista’s hands slide the SOLVARI bottle across the counter.', 'BARISTA: Your usual.', '',
  'VISUAL: Close-up: the SOLVARI label, 500 ML · SMALL BATCH.', 'NARRATOR (V.O.): Cold brew, made slow.',
].join('\n');
const MARRO_SCENES = [
  'TITLE: MARRO — opening night', 'FORMAT: 20 s, vertical', '',
  'VISUAL: Dusk. Ama, Kojo and Efua walk up to the MARRO door, laughing.', '',
  'VISUAL: Inside, a hand lights the last candle on the long table.', '',
  'VISUAL: The chef plates a dish under warm festoon lights.', '',
  'VISUAL: The friends raise their glasses.', 'AMA: To Marro!', 'KOJO: To us.', '',
  'VISUAL: Close-up: the menu card, “Sat 14 Dec”.', 'NARRATOR (V.O.): One night only. MARRO.', '',
  'VISUAL: Night. The name glows over the empty street.',
].join('\n');
let cardN = 900;
const cardOf = (kind, where, what, cost, over = {}) => ({
  id: `c_sample${++cardN}`, kind, where, what, cost, scene: null, status: 'offered', ...over,
});
const CUT_SAYS = {
  fast: 'Cut it fast (short, even shots joined by hard cuts)',
  story: 'Cut it story (each shot as long as its moment needs, about 2–8 s)',
  flowing: 'Cut it flowing (few, long shots that flow into each other)',
  freeform: 'Cut it freeform (you set every shot’s length and join)',
};
const cutCard = (key) => cardOf('cut_style', 'Cut style', CUT_SAYS[key], 'Nothing is drawn.', { value: key });
let msgN = 800;
const msgOf = (role, text, over = {}) => ({ id: `m_${++msgN}`, role, text, about_scene: null, cards: [], told: [], at: at(1), ...over });
const sampleChats = () => ({
  15001: {
    suggestions: ['Make it 10 s', 'No people, just the bottle', 'A different narrator voice'],
    messages: [
      msgOf('user', 'A slow Sunday at a café. A barista slides the bottle across the counter and says “Your usual.” End on the label.'),
      msgOf('assistant', 'Three scenes and the end card, 15 s in all. The barista is seen as **hands only**, so the line is heard, not lip-synced.\n\nDo you want a narrator at the end?',
        { cards: [cardOf('plan', 'Plan · 3 scenes', 'Café counter → the barista slides the bottle → your photo as the label shot',
          'Changes the script only. Nothing is drawn.', { script: SOLVARI_PLAN })] }),
      msgOf('user', 'Yes. At the end: “Cold brew, made slow.” Calm woman, Scottish. And put 20% off this week on the end card.'),
      msgOf('assistant', 'Done. The narrator speaks over the label shot, and the offer goes on the end card, where it is drawn exactly.',
        { cards: [
          cardOf('cast', 'Who speaks · Narrator', 'Calm woman, 40s, soft Scottish accent', 'Changes the words only.',
            { status: 'applied', key: 'narrator', field: 'voice', value: 'Calm woman, 40s, soft Scottish accent' }),
          cardOf('words', 'Words · end card', '20% off this week', 'Drawn on the end card. Nothing else changes.',
            { status: 'applied', text: '20% off this week', value: 'end_card' })] }),
    ],
  },
  15002: {
    suggestions: ['Who says what?', 'Shorter narrator line', 'Ideas for the ending'],
    messages: [
      msgOf('user', 'Make the toast the big moment. Kojo should answer her.'),
      msgOf('assistant', 'The toast is now the big moment: Ama says “To Marro!” and Kojo answers. Both are seen speaking, so their faces are kept the same for 24 hours after filming.',
        { cards: [cardOf('script', 'Scene 4 · the toast', 'Add KOJO: “To us.”', 'Changes the script only. Nothing is drawn.', { status: 'applied' })],
          told: ['I didn’t move the opening to the kitchen: the brief says the door comes first.'] }),
      msgOf('user', 'Can you set it out as scenes?'),
      msgOf('assistant', 'Here it is as six scenes, each with what we see. Your words are kept as they are.',
        { cards: [cardOf('script', 'Script · 6 scenes', 'Your words set out as six scenes, ready to plan', 'Changes the script only. Nothing is drawn.',
          { script: MARRO_SCENES })] }),
    ],
  },
});
let CHATS = sampleChats();
const chatOf = (id) => {
  if (!CHATS[id]) CHATS[id] = { suggestions: ['What should happen first?', 'Who speaks?', 'Make it shorter'], messages: [] };
  return CHATS[id];
};
const allCards = (id) => chatOf(id).messages.flatMap((m) => m.cards || []);

// ── a script change keeps the scenes that didn't change (script-edit contract, 17 Dec) ──
// A scene is one VISUAL: block. Blocks are compared as their whole VISUAL line, lower-cased with
// spaces collapsed, against the blocks the scenes were planned from (ad._planBlocks; an advert
// planned before has them taken from the script it had, the first time it changes).
const blocksOf = (script) => String(script || '').split(/\n(?=\s*VISUAL:)/).filter((b) => /^\s*VISUAL:/i.test(b));
const blockKey = (b) => b.trim().split('\n')[0].replace(/^\s*VISUAL:\s*/i, '').toLowerCase().replace(/\s+/g, ' ').trim();
const lineOf = (b) => {
  const spoken = b.trim().split('\n').slice(1).map((l) => /^([A-Z][A-Z ]+?)(?: \(V\.O\.\))?:\s*(.+)$/.exec(l.trim())).find(Boolean);
  return spoken ? { speaker: spoken[1].toLowerCase().replace(/ /g, '_'), name: spoken[1][0] + spoken[1].slice(1).toLowerCase(), text: spoken[2] } : null;
};
function afterScript(ad, was) {
  if (!ad.scenes.length) { ad.scenes_stale = false; ad.scenes_changed = []; return; }
  if (!ad._planBlocks) {   // planned before blocks were kept: the script it had, else the scenes themselves
    const had = blocksOf(was).map(blockKey);
    ad._planBlocks = had.length === ad.scenes.length ? had : ad.scenes.map((sc) => blockKey(`VISUAL: ${sc.what || ''}`));
  }
  const blocks = blocksOf(ad.script);
  const now = blocks.map(blockKey);
  const same = now.length === ad._planBlocks.length && now.every((k, i) => k === ad._planBlocks[i]);
  if (same) {   // only spoken lines changed: the board stays, and each scene picks up its new line
    ad.scenes.forEach((sc, i) => { if (blocks[i]) sc.line = lineOf(blocks[i]); });
    ad.scenes_stale = false; ad.scenes_changed = [];
    return;
  }
  ad.scenes_stale = true;
  ad.scenes_changed = now.map((k, i) => (ad._planBlocks.includes(k) ? null : i + 1)).filter(Boolean);
}
const putAsideScripts = (id, but = null) => allCards(id).forEach((x) => {
  if (x !== but && x.status === 'offered' && (x.kind === 'plan' || x.kind === 'script')) x.status = 'replaced';
});
const hasScenes = (script) => /^\s*VISUAL:/m.test(script || '');
const checkFor = (ad) => {
  const out = (ad.check || []).filter((c) => c.key !== 'form' && c.key !== 'scenes');
  if (ad.script && !hasScenes(ad.script)) {
    out.push({ key: 'form', ok: false, title: 'Not set out as scenes yet', text: 'Ask the assistant to set your words out as scenes, then plan them.' });
  }
  return out;
};
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

// What the sample assistant says to a message: a reply, and maybe a card or a "told" line.
function sampleReply(ad, message, about = null) {
  if (['shot', 'finished'].includes(ad.stage) && (ad.scenes || []).length) {
    // Filmed (17 Dec): a picture card or a scene_action card for one scene, never "the script is fixed".
    const named = /\b(?:scene|shot)\s*(\d{1,2})\b/i.exec(message);
    const n = about != null ? Number(about) : named ? Number(named[1]) : null;
    const fsc = n != null ? ad.scenes.find((x) => x.n === n) : null;
    if (!fsc) return { text: 'Which scene should change? Say its number, or open the scene on the board and ask from there.' };
    if (/\b(picture|look|colou?r|light|brighter|darker|draw|background)\b/i.test(message)) {
      return { text: `Here’s a fix for scene ${fsc.n}’s picture. The old clip stays until you film a new take of it.`,
        cards: [cardOf('picture_fix', `Scene ${fsc.n} · picture`, `Fix: ${message}`, 'Changes this picture only. Free. The film changes with a new take.', { scene: fsc.n, note: message })] };
    }
    const value = `${fsc.action || fsc.what}. ${message.replace(/^\s*(?:in\s+)?(?:scene|shot)\s*\d{1,2}\s*[,:.-]?\s*/i, '')}`.trim();
    return { text: `Here is scene ${fsc.n} with that change. Apply it, then film a new take of that scene: it’s free, and only that scene is filmed again.`,
      cards: [cardOf('scene_action', `Scene ${fsc.n} · what happens`, value, 'Changes what happens in this scene. The film changes with a new take.', { scene: fsc.n, value })] };
  }
  const sc = about != null ? (ad.scenes || []).find((x) => x.n === Number(about)) : null;
  if (sc && sc.picture.status === 'ready' && !filmingBegun(ad)) {
    const fresh = /\b(again|fresh|new picture|start over)\b/i.test(message);
    return fresh
      ? { text: `I can draw scene ${sc.n} again from its words, with your note. It costs nothing, and the scene will need approving again.`,
        cards: [cardOf('picture_redraw', `Scene ${sc.n} · picture`, `Draw it again: ${message}`, 'Draws this picture again. Free. Nothing is filmed.', { scene: sc.n, note: message })] }
      : { text: `Here’s a fix for scene ${sc.n}. It keeps the picture and changes only what your note says.`,
        cards: [cardOf('picture_fix', `Scene ${sc.n} · picture`, `Fix: ${message}`, 'Changes this picture only. Free. Nothing is filmed.', { scene: sc.n, note: message })] };
  }
  const shot = /\b(?:scene|shot)\s*(\d{1,2})\b(?:[^\d]*?(\d{1,2}(?:\.\d)?)\s*(?:s|sec|seconds?)\b)?/i.exec(message);
  const wantsFlow = /\bflows?\b|\bno cut\b/i.test(message);
  if (shot && (shot[2] || wantsFlow) && (ad.scenes || []).length) {
    const sn = Number(shot[1]);
    const t = { scene: sn };
    if (shot[2]) t.seconds = Number(shot[2]);
    if (wantsFlow) t.join = 'flow';
    const said = [t.seconds != null ? `${t.seconds} s` : null, t.join === 'flow' ? 'flows on from the shot before' : null].filter(Boolean).join(', ');
    return { text: `Scene ${sn} is set as you asked. The other shots are timed around it.`,
      cards: [cardOf('timing', `Scene ${sn} · timing`, `Scene ${sn}: ${said}`, 'Nothing is drawn.', t)] };
  }
  const styleAsked = /\bcut (?:it )?(fast|story|flowing|freeform)\b|\b(fast|story|flowing|freeform) (?:cut|style)\b/i.exec(message);
  if (styleAsked) {
    const key = (styleAsked[1] || styleAsked[2]).toLowerCase();
    return { text: `Cutting it ${key} changes only the timing. You can still set any shot yourself.`,
      cards: [cutCard(key)] };
  }
  const n = /\b(\d{1,2})\s*(?:s|sec|seconds?)\b/i.exec(message);
  if (n) {
    const value = Number(n[1]);
    return { text: `A ${value}-second advert works. The end card keeps its 3 seconds, so the film is ${value - 3} s.`,
      cards: [cardOf('length', 'Length', `Make it ${value} s`, 'Changes the length only. Nothing is drawn.', { value })] };
  }
  if (/narrator|voice/i.test(message)) {
    return { text: 'Here is a different narrator. The voice is made from these words, so say if you want it older, younger or with another accent.',
      cards: [cardOf('cast', 'Who speaks · Narrator', 'Deep, slow man, 50s, soft Welsh accent', 'Changes the words only.',
        { key: 'narrator', field: 'voice', value: 'Deep, slow man, 50s, soft Welsh accent' })] };
  }
  if (!hasScenes(ad.script)) {
    return ad.door === 'story'
      ? { text: 'Here are your words set out as scenes. Nothing in them is changed.',
        cards: [cardOf('script', 'Script · 6 scenes', 'Your words set out as six scenes, ready to plan', 'Changes the script only. Nothing is drawn.', { script: MARRO_SCENES }), cutCard('story')] }
      : { text: 'Here is a plan around your picture: three scenes, ending on your photo as the label shot. A quiet café suits shots that take their time, so I’d cut it **story**.',
        cards: [cardOf('plan', 'Plan · 3 scenes', 'Café counter → hands and the bottle → your photo as the label shot', 'Changes the script only. Nothing is drawn.', { script: SOLVARI_PLAN }), cutCard('story')] };
  }
  return { text: 'That works with the scenes as they are. When you’re happy, plan the scenes: it’s free, and nothing is drawn until you say so.',
    told: ['I didn’t change any picture: there are none yet. Pictures come once the scenes are planned.'] };
}

function roomReply(ad) {
  const missing = ad.idea.missing;
  if (missing.length) return { text: `Got it. I’ve put that in your brief. ${missing.map((k) => ASK[k]).join(' ')}` };
  if (!(ad.idea.concepts || []).length) return { text: 'The brief is ready. Pick a look if you like, then press **Pitch me three ideas**.' };
  return { text: 'Each idea tells it a different way. Use the one that feels most like you, or redo one with a note.' };
}

function applyCard(ad, card) {
  switch (card.kind) {
    case 'plan':
    case 'script':
    {
      const was = ad.script;
      ad.script = card.script || ad.script;
      ad.check = checkFor(ad);
      ad.script_by_user = false;
      afterScript(ad, was);
      return null;
    }
    case 'length':
      if (ad.locked) return fail(409, 'locked', 'The length is fixed once a concept is chosen or filming has begun.');
      ad.length = card.value; ad.film_seconds = card.value - ad.end_card_seconds;
      if (ad.scenes.length) { timeByStyle(ad); reckon(ad); }
      return null;
    case 'cut_style': return setCutStyle(ad, card.value);
    case 'timing': return setShot(ad, card.scene, { seconds: card.seconds, join: card.join });
    case 'title': ad.title = card.value; return null;
    case 'look': ad.look = card.value; return null;
    case 'people': ad.people = card.value; return null;
    case 'cast': {
      const who = ad.cast.find((c) => c.key === card.key);
      if (who) who[card.field] = card.value;
      return null;
    }
    case 'words': {
      const w = ad.words.find((x) => x.text === card.text);
      if (w) w.where = card.value; else ad.words.push(word(card.text, card.value, 'chat', [], null));
      return null;
    }
    case 'picture_fix':
    case 'picture_redraw': {
      const sc = (ad.scenes || []).find((x) => x.n === card.scene);
      if (!sc || sc.picture.status !== 'ready') return fail(409, 'not_ready', 'There are no pictures to change yet.');
      if (['shooting', 'finishing'].includes(ad.stage)) return fail(409, 'locked', 'Wait for the filming or the finish, then change the scene.');
      if (running(ad)) return fail(409, 'busy', 'Pictures are being drawn. Wait for them, or stop them.');
      startDraw(ad, [sc.n], `${card.kind === 'picture_fix' ? 'Fixed' : 'Drawn again'}: ${card.note}`);
      return null;
    }
    case 'scene_action': {   // 17 Dec: what happens in one scene of a filmed advert
      const sc = (ad.scenes || []).find((x) => x.n === card.scene);
      if (!sc) return fail(404, 'not_found', 'That scene isn’t in this advert.');
      if (['shooting', 'finishing'].includes(ad.stage)) return fail(409, 'locked', 'Wait for the filming or the finish, then change the scene.');
      sc.action = card.value;
      if (filmedNow(ad)) sc.clip = { ...sc.clip, changed: true };
      return null;
    }
    default:
      return fail(409, 'not_ready', 'There are no pictures to change yet.');
  }
}

const notStudio = (ad) => (!ad ? fail(404, 'not_found', 'That advert could not be found.')
  : ad.studio === false ? fail(409, 'read_only', 'This advert was made in the old Ad setup, so it can only be watched.') : null);
let uploadN = 50;
const UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const COUNTED = ['product', 'logo', 'place', 'brand'];   // the 12; ideas (reference) have no limit
const counted = (ad, but = null) => ad.uploads.filter((u) => u !== but && COUNTED.includes(u.role)).length;
// What the sample reader makes of a chat picture, from its name (attach contract section 2).
function guessRole(ad, up) {
  const name = String(up.name).toLowerCase();
  let role = /logo/.test(name) ? 'logo' : /product|bottle|pack/.test(name) ? 'product' : /place|shop|street|cafe/.test(name) ? 'place' : 'reference';
  if (role !== 'reference' && (filmingBegun(ad) || counted(ad, up) >= 12)) role = 'reference';
  return role;
}
function finishCheck(ad, up) {
  setTimeout(() => {
    if (up.status !== 'checking') return;
    const name = String(up.name).toLowerCase();
    if (up.role === 'auto') {
      up.role = guessRole(ad, up);
      up.what = up.role === 'reference' ? 'a rough sketch of a café counter at sunrise' : `A photo of the ${up.role}.`;
    }
    if (name.includes('refuse')) {
      up.status = 'refused'; up.note = 'This photo shows real people we couldn’t repaint, so it can’t be used. Try one without people.';
    } else if (name.includes('blur') && !up.tried) {
      up.status = 'failed'; up.note = 'We couldn’t check this picture just now. Press Check again.'; up.tried = true;
    } else if (name.includes('people') && up.role === 'reference') {
      up.status = 'ready'; up.needs_paint = true;   // nothing is spent until it goes on a scene
      up.note = 'There are people in this picture. They will be repainted painterly if it goes on a scene.';
    } else if (name.includes('people')) {
      up.status = 'painted'; up.painted = true; up.needs_paint = false;
      up.note = 'People in this picture were repainted in a painterly style, so the video model can use it. Everything else is as you uploaded it.';
    } else {
      up.status = 'ready'; up.note = null; up.words = up.role === 'logo' || up.role === 'reference' ? [] : ['SAMPLE'];
    }
    if (up.role === 'product' && (up.status === 'ready' || up.status === 'painted')) ad.product = { url: up.url };
  }, settings.checkMs);
}

// ── documents from the chat's (+) (attach contract section 3) ──
const DOC_KINDS = ['pdf', 'docx', 'doc', 'odt', 'pages', 'rtf', 'txt', 'md', 'markdown', 'csv', 'tsv'];
const CODE_KINDS = ['py', 'js', 'jsx', 'ts', 'tsx', 'html', 'css', 'json', 'yaml', 'yml', 'xml', 'sh', 'sql'];
const SAMPLE_DOC = 'NARRATOR (V.O.): Mornings start slower here.\nVISUAL: Steam rises from a cup on a café counter.\nNARRATOR (V.O.): Marro. Made for the first sip.';
let attachN = 10;
function finishRead(ad, at) {
  setTimeout(() => {
    if (at.status !== 'checking') return;
    const name = String(at.name).toLowerCase();
    if (name.includes('locked')) { at.status = 'refused'; at.note = 'This PDF is locked with a password, so it can’t be read. Save a copy without the password.'; return; }
    if (name.includes('down') && !at.tried) { at.status = 'failed'; at.note = 'The reader didn’t answer just now. Press Check again.'; at.tried = true; return; }
    at.text = SAMPLE_DOC;
    at.status = 'ready'; at.note = null; at.chars = SAMPLE_DOC.length; at.excerpt = SAMPLE_DOC.slice(0, 1500); at.truncated = false;
  }, settings.checkMs);
}
const publicDoc = (a) => { const { text, tried, ...rest } = a; return rest; };   // eslint-disable-line no-unused-vars
const withDocs = (ad) => ({ ...ad, attachments: (ad.attachments || []).map(publicDoc) });
// What a sent message carried, as the history shows it (left out once removed).
const attachedOf = (ad, ids) => (ids || []).map((x) => {
  const u = (ad.uploads || []).find((y) => y.id === x);
  if (u) return { id: u.id, type: 'picture', name: u.name, role: u.role, small_url: u.small_url, url: u.url };
  const a = (ad.attachments || []).find((y) => y.id === x);
  return a ? { id: a.id, type: 'document', name: a.name, kind: a.kind } : null;
}).filter(Boolean);

const talkRoutes = {
  chat: (id) => {
    const ad = find(id);
    if (!ad) return fail(404, 'not_found', 'That advert could not be found.');
    const c = chatOf(id);
    const messages = c.messages.map((m) => (m.attachment_ids ? { ...m, attachments: attachedOf(ad, m.attachment_ids), attachment_ids: undefined } : m));
    return later({ messages, suggestions: ad.studio === false ? [] : c.suggestions });
  },
  chatStream: async (id, message, about, { onEvent, signal, attachments = [] }) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    const ids = attachments || [];
    if (ids.length > 10) return fail(400, 'too_many', 'A message can carry 10 pictures and documents at most.');
    if ((!String(message || '').trim() && !ids.length) || String(message || '').length > 4000) {
      return fail(400, 'bad_message', 'Write a message of up to 4,000 characters.');
    }
    for (const x of ids) {
      const u = (ad.uploads || []).find((y) => y.id === x);
      const a = (ad.attachments || []).find((y) => y.id === x);
      if (!u && !a) return fail(404, 'not_found', 'One of the attached files isn’t this advert’s.');
      if (u && !['ready', 'painted'].includes(u.status)) return fail(409, 'not_ready', 'A picture is still being checked. Send it when it’s ready.');
      if (a && a.status !== 'ready') return fail(409, 'not_ready', 'A document is still being read. Send it when it’s ready.');
    }
    const say = (e) => { if (!(signal && signal.aborted)) onEvent(copy(e)); };
    await wait(settings.delay);
    if (signal && signal.aborted) return { stopped: true };
    say({ type: 'provider_start' });
    if (/\bfail\b/i.test(message)) {
      say({ type: 'token', response: 'Let me look at ' });
      await wait(settings.streamMs);
      say({ type: 'error', error: 'The assistant couldn’t answer just now. Nothing was saved. Please try again.' });
      return { stopped: false };
    }
    // The idea door before an idea is chosen: the Ad room's own chat. It fills the brief from the
    // message (sent first, as `ad`), then asks for what is missing. No cards yet.
    if (ad.door === 'idea' && ad.idea && ad.idea.chosen == null) {
      const mine = /^\s*(?:my (?:own )?idea|i have an idea|here'?s my idea)\s*[:,-]?\s*(.+)$/i.exec(String(message || ''));
      if (mine && !ad.idea.missing.length) {   // 18 Dec: the user's own idea replaces the three
        for (let k = 0; k < 2; k += 1) { say({ type: 'working', what: 'pitching' }); await wait(settings.streamMs * 4); }
        pitchOwn(ad, mine[1].trim());
        say({ type: 'ad', ad });
        const text = 'Here are three ideas built from yours. They’re on the Ideas step.';
        say({ type: 'token', response: text });
        const c = chatOf(id);
        const m1 = msgOf('user', String(message).trim(), { at: new Date().toISOString() });
        const m2 = msgOf('assistant', text, { at: new Date().toISOString() });
        c.messages.push(m1, m2);
        say({ type: 'done', message_id: m2.id, response: text, suggestions: c.suggestions });
        return { stopped: false };
      }
      readBrief(ad.idea.brief, message);
      ideaOf(ad.idea);
      say({ type: 'ad', ad });
    }
    let reply = ad.door === 'idea' && ad.idea && ad.idea.chosen == null ? roomReply(ad) : sampleReply(ad, message, about);
    if (ids.length) {   // the assistant sees what was attached on this turn
      const pics = ids.map((x) => (ad.uploads || []).find((y) => y.id === x)).filter(Boolean);
      const docs = ids.map((x) => (ad.attachments || []).find((y) => y.id === x)).filter(Boolean);
      const seen = [
        ...pics.map((u) => (u.role === 'reference' ? `your idea picture (${u.what || u.name})` : `your ${u.role} picture`)),
        ...docs.map((a) => `“${a.name}”`),
      ].join(', ');
      reply = { ...reply, text: `I can see ${seen}. ${reply.text}` };
    }
    const words = reply.text.split(/(?<= )/);
    for (const w of words) {
      if (signal && signal.aborted) return { stopped: true };
      say({ type: 'token', response: w });
      await wait(settings.streamMs);
    }
    if (signal && signal.aborted) return { stopped: true };
    if (reply.cards) say({ type: 'cards', cards: reply.cards });
    if (reply.told) say({ type: 'told', told: reply.told });
    const c = chatOf(id);
    const mine = msgOf('user', String(message || '').trim(), { about_scene: about, at: new Date().toISOString(), ...(ids.length ? { attachment_ids: ids } : {}) });
    const theirs = msgOf('assistant', reply.text, { cards: reply.cards || [], told: reply.told || [], at: new Date().toISOString() });
    c.messages.push(mine, theirs);
    say({ type: 'done', message_id: theirs.id, response: reply.text, suggestions: c.suggestions });
    return { stopped: false };
  },
  cardApply: (id, cardId) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    const card = allCards(id).find((x) => x.id === cardId);
    if (!card) return fail(404, 'not_found', 'That change could not be found.');
    if (card.status !== 'offered') return fail(409, 'card_used', 'That change was already used or put aside.');
    const refused = applyCard(ad, card);
    if (refused) return refused;
    card.status = 'applied';
    if (card.kind === 'plan' || card.kind === 'script') {
      putAsideScripts(id, card);
    }
    ad.updated_at = new Date().toISOString();
    return later({ ad });
  },
  cardDismiss: (id, cardId) => {
    const ad = find(id);
    const card = allCards(id).find((x) => x.id === cardId);
    if (!ad || !card) return fail(404, 'not_found', 'That change could not be found.');
    if (card.status !== 'offered') return fail(409, 'card_used', 'That change was already used or put aside.');
    card.status = 'dismissed';
    return later({ ad });
  },
  saveScript: (id, script) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    if (ad.locked && ad.stage !== 'talk') return fail(409, 'locked', 'The script is fixed once filming has begun.');
    const was = ad.script || '';
    if (String(script || '') === was) return later({ ad });   // the same text changes nothing
    ad.script = String(script || '');
    ad.check = checkFor(ad);
    ad.script_by_user = true;
    putAsideScripts(id);   // a script the assistant offered earlier can't be applied over this edit
    afterScript(ad, was);
    ad.updated_at = new Date().toISOString();
    return later({ ad });
  },
  plan: (id) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    if (!hasScenes(ad.script)) return fail(409, 'not_ready', 'Ask the assistant to set your words out as scenes first.');
    const blocks = blocksOf(ad.script);
    const each = Math.max(1.2, Math.round((ad.film_seconds / blocks.length) * 10) / 10);
    // Unchanged scenes keep their pictures and approval: matched by their block as it was planned.
    const planned = ad._planBlocks || (ad.scenes || []).map((sc) => String(sc.what || '').toLowerCase().replace(/\s+/g, ' ').trim());
    const before = new Map((ad.scenes || []).map((sc, i) => [planned[i], sc]));
    let kept = 0;
    ad.scenes = blocks.map((b, i) => {
      const lines = b.trim().split('\n');
      const what = lines[0].replace(/^\s*VISUAL:\s*/, '').trim();
      const old = before.get(blockKey(b));
      if (old && old.picture && old.picture.status === 'ready') kept += 1;
      const label = /^close-up/i.test(what);
      const asked = /\((\d+(?:\.\d)?)\s*s\)\s*$/.exec(what);   // freeform: "(8 s)" at the end of the VISUAL line
      return {
        n: i + 1, kind: label ? 'label' : 'montage', what: asked ? what.slice(0, asked.index).trim() : what, seconds: asked ? Number(asked[1]) : label ? 4 : each,
        join: 'cut', seconds_fixed: !!asked,
        line: lineOf(b),
        picture: old ? old.picture : { status: 'waiting', url: null, small_url: null, note: null, versions: 0 },
        approved: old ? old.approved : false, clip: { status: 'waiting', url: null, reason: null },
      };
    });
    ad.stage = ad.scenes.every((sc) => sc.picture.status === 'ready') ? 'scene_review' : 'scenes_planned';
    ad.scenes_stale = false; ad.scenes_changed = [];
    ad._planBlocks = blocks.map(blockKey);
    timeByStyle(ad, { force: true });
    joinByStyle(ad);
    if (cutOf(ad) === 'freeform') ad.scenes.forEach((sc) => { sc.seconds_fixed = true; });
    reckon(ad);
    ad.check = checkFor(ad);
    ad.updated_at = new Date().toISOString();
    const told = ad.scenes.some((x) => x.kind === 'label') ? ['The close-up is a label shot of 4 s, so the other scenes share the rest.'] : [];
    if (kept) told.push(`${kept} scene${kept > 1 ? 's' : ''} whose words did not change kept ${kept > 1 ? 'their pictures' : 'its picture'}.`);
    return later({ ad, told });
  },
  upload: (id, file, role, { from } = {}) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    const r = role || 'auto';   // no role: the chat's (+); the reader says what it is
    if (!['product', 'logo', 'place', 'brand', 'reference', 'auto'].includes(r)) return fail(400, 'bad_role', 'Choose what the picture is: product, logo, place or brand.');
    if (filmingBegun(ad) && !['logo', 'reference', 'auto'].includes(r)) return fail(409, 'locked', 'Once filming has begun, only a logo or an idea can be added.');
    if (COUNTED.includes(r) && counted(ad) >= 12) return fail(409, 'too_many', 'An advert takes 12 pictures at most. Remove one to add another.');
    if (ad.uploads.length >= 200) return fail(409, 'too_many', 'This advert has as many pictures as it can hold.');
    if (!file || !UPLOAD_TYPES.includes(file.type)) return fail(400, 'bad_image', 'That file isn’t a picture we can use. Use a PNG, JPEG or WebP.');
    if (file.size > 10 * 1024 * 1024) return fail(413, 'too_large', 'That picture is bigger than 10 MB.');
    const img = poster('#2EC4B6', '#14576F', r === 'auto' ? 'IDEA' : r.toUpperCase());
    const up = { id: `u_s${++uploadN}`, role: r, name: file.name, url: img, small_url: img, status: 'checking', note: null, words: [], painted: false,
      what: null, needs_paint: false, from: from === 'chat' ? 'chat' : 'upload', place_on: null };
    ad.uploads.push(up);
    finishCheck(ad, up);
    return later({ upload: up, ad: withDocs(ad) });
  },
  uploadPatch: (id, uid, role) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    const up = ad.uploads.find((u) => u.id === uid);
    if (!up) return fail(404, 'not_found', 'That picture could not be found.');
    if (!['product', 'logo', 'place', 'brand', 'reference'].includes(role)) return fail(400, 'bad_role', 'Choose what the picture is: product, logo, place, brand or idea.');
    if (up.status === 'checking') return fail(409, 'busy', 'This picture is being checked now.');
    if (filmingBegun(ad) && !['logo', 'reference'].includes(role)) return fail(409, 'locked', 'Once filming has begun, a picture can only be the logo or an idea.');
    if (COUNTED.includes(role) && !COUNTED.includes(up.role) && counted(ad) >= 12) return fail(409, 'too_many', 'The 12 product, logo, place and brand pictures are taken. Remove one first.');
    if (up.role === 'product' && ad.product && ad.product.url === up.url) ad.product = null;
    up.role = role;
    const again = role === 'logo' || (up.needs_paint && ['product', 'place', 'brand'].includes(role));
    if (again) {   // 202: checked again first (tidied as a logo, or its people repainted)
      up.status = 'checking'; up.note = null;
      setTimeout(() => {
        if (role !== 'logo') { up.needs_paint = false; up.painted = true; up.status = 'painted'; up.note = 'People in this picture were repainted in a painterly style, so the video model can use it.'; }
        else { up.status = 'ready'; up.words = []; }
        if (up.role === 'product') ad.product = { url: up.url };
      }, settings.checkMs);
      return later({ ad: withDocs(ad) });
    }
    if (role === 'product') ad.product = { url: up.url };
    return later({ ad: withDocs(ad) });
  },
  uploadDelete: (id, uid) => {
    const ad = find(id);
    const up = ad && ad.uploads.find((u) => u.id === uid);
    if (!up) return fail(404, 'not_found', 'That picture could not be found.');
    if (ad.locked && !['logo', 'reference'].includes(up.role)) return fail(409, 'locked', 'Once filming has begun, only a logo or an idea can be removed.');
    ad.uploads = ad.uploads.filter((u) => u.id !== uid);
    if (up.role === 'product' && ad.product && ad.product.url === up.url) ad.product = null;
    return later({ ad });
  },
  uploadCheck: (id, uid) => {
    const ad = find(id);
    const up = ad && ad.uploads.find((u) => u.id === uid);
    if (!up) return fail(404, 'not_found', 'That picture could not be found.');
    if (up.status === 'checking') return fail(409, 'busy', 'This picture is being checked now.');
    if (up.status === 'ready' || up.status === 'painted') return fail(409, 'checked', 'This picture is already checked.');
    up.status = 'checking'; up.note = null;
    finishCheck(ad, up);
    return later({ ad });
  },
  attach: (id, file) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    ad.attachments = ad.attachments || [];
    const kind = (/\.([A-Za-z0-9]+)$/.exec(String((file && file.name) || '')) || [])[1];
    const k = kind ? kind.toLowerCase() : '';
    if (file && (UPLOAD_TYPES.includes(file.type) || ['png', 'jpg', 'jpeg', 'webp'].includes(k))) return fail(400, 'is_picture', 'That file is a picture. Send it as a picture.');
    if (!file || !DOC_KINDS.includes(k) || CODE_KINDS.includes(k)) return fail(400, 'bad_type', 'That kind of file can’t be attached. Attach a document or a picture.');
    if (!file.size) return fail(400, 'bad_file', 'That file is empty.');
    if (file.size > 10 * 1024 * 1024) return fail(413, 'too_large', 'That document is bigger than 10 MB.');
    if (ad.attachments.length >= 100) return fail(409, 'too_many', 'This advert has as many documents as it can hold.');
    const at = { id: `a_s${++attachN}`, kind: k, name: file.name, url: `${SAMPLE_FILES}/doc-${attachN}.${k}`, status: 'checking', note: null, chars: null, excerpt: null, truncated: false };
    ad.attachments.push(at);
    finishRead(ad, at);
    return later({ attachment: publicDoc(at), ad: withDocs(ad) });
  },
  attachmentGet: (id, aid) => {
    const ad = find(id);
    const at = ad && (ad.attachments || []).find((a) => a.id === aid);
    if (!at) return fail(404, 'not_found', 'That document could not be found.');
    if (at.status !== 'ready') return fail(409, 'not_ready', 'That document hasn’t been read yet.');
    return later({ attachment: publicDoc(at), text: at.text });
  },
  attachmentCheck: (id, aid) => {
    const ad = find(id);
    const at = ad && (ad.attachments || []).find((a) => a.id === aid);
    if (!at) return fail(404, 'not_found', 'That document could not be found.');
    if (at.status === 'checking') return fail(409, 'busy', 'This document is being read now.');
    at.status = 'checking'; at.note = null;
    finishRead(ad, at);
    return later({ ad: withDocs(ad) });
  },
  attachmentDelete: (id, aid) => {
    const ad = find(id);
    const at = ad && (ad.attachments || []).find((a) => a.id === aid);
    if (!at) return fail(404, 'not_found', 'That document could not be found.');
    ad.attachments = ad.attachments.filter((a) => a.id !== aid);
    return later({ ad: withDocs(ad) });
  },
};

// ── who speaks and words (contract section 6) ──
const SEEN_AS = ['full', 'behind', 'hands', 'not_seen'];
const PEOPLE_SEEN = { none: 'not_seen', hands: 'hands', behind: 'behind', full: 'full' };
const PLACES = ['holds', 'label_shot', 'screen_shot', 'end_card'];
const filmingBegun = (ad) => ['shooting', 'shot', 'finishing', 'finished'].includes(ad.stage);
const slug = (name) => String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const settle = (p) => {   // what follows from how someone is seen
  const seen = p.role === 'narrator' ? 'not_seen' : p.seen_as;
  p.seen_as = seen;
  p.kept_24h = seen === 'full';
  p.lip_sync = seen === 'full' && (p.lines || []).length > 0;
};
// A word may hold in the moving film only if it is big and short (contract section 6).
const holds = (text) => {
  const t = String(text || '').trim();
  return t.split(/\s+/).length <= 3 && !/\d/.test(t) && !/(www\.|\.[a-z]{2,}\b|@)/i.test(t) && t.replace(/[^A-Za-z]/g, '').length <= 18;
};
const NOT_HELD = 'Small print can’t hold in the film. It stays exact in a label shot, a screen shot or on the end card.';
const castGuard = (ad) => notStudio(ad) || (filmingBegun(ad) ? fail(409, 'locked', 'Who speaks and the words are fixed once filming has begun.') : null);
const castRoutes = {
  castAdd: (id, person = {}) => {
    const ad = find(id);
    const bad = castGuard(ad);
    if (bad) return bad;
    const name = String(person.name || '').trim();
    if (!name) return fail(400, 'bad_name', 'Give them a name.');
    const key = slug(name);
    if (ad.cast.some((c) => c.key === key || c.name.toLowerCase() === name.toLowerCase())) return fail(409, 'exists', `${name} is already in the cast.`);
    const role = person.role === 'narrator' ? 'narrator' : 'character';
    if (role === 'narrator' && ad.cast.some((c) => c.role === 'narrator')) return fail(409, 'exists', 'There is a narrator already.');
    if (person.seen_as && !SEEN_AS.includes(person.seen_as)) return fail(400, 'bad_seen_as', 'That isn’t one of the ways to be seen.');
    const p = { key, name, role, seen_as: person.seen_as || PEOPLE_SEEN[ad.people] || 'full', look: person.look || '', voice: person.voice || '', lines: [], added: true };
    settle(p);
    if (role === 'narrator') ad.cast.push(p); else ad.cast.splice(ad.cast.findIndex((c) => c.role === 'narrator') < 0 ? ad.cast.length : ad.cast.findIndex((c) => c.role === 'narrator'), 0, p);
    return later({ ad });
  },
  castPatch: (id, key, body = {}) => {
    const ad = find(id);
    const bad = castGuard(ad);
    if (bad) return bad;
    const p = ad.cast.find((c) => c.key === key);
    if (!p) return fail(404, 'not_found', 'They aren’t in the cast.');
    if ('seen_as' in body) {
      if (!SEEN_AS.includes(body.seen_as)) return fail(400, 'bad_seen_as', 'That isn’t one of the ways to be seen.');
      if (p.role === 'narrator' && body.seen_as !== 'not_seen') return fail(409, 'narrator_unseen', 'The narrator is heard, never seen.');
    }
    if ('name' in body && body.name !== p.name) {
      if (!p.added) return fail(409, 'in_script', `${p.name} comes from the script. Change the name there, or ask the assistant, so the lines follow.`);
      if (!String(body.name || '').trim()) return fail(400, 'bad_name', 'Give them a name.');
      p.name = String(body.name).trim();
    }
    if ('seen_as' in body) { p.seen_as = body.seen_as; p.by_hand = true; }
    if ('look' in body) p.look = String(body.look || '');
    if ('voice' in body) p.voice = String(body.voice || '');
    settle(p);
    return later({ ad });
  },
  castDelete: (id, key) => {
    const ad = find(id);
    const bad = castGuard(ad);
    if (bad) return bad;
    const p = ad.cast.find((c) => c.key === key);
    if (!p) return fail(404, 'not_found', 'They aren’t in the cast.');
    if ((p.lines || []).length) return fail(409, 'has_lines', `${p.name} still has lines. Take them out of the script first, or ask the assistant.`);
    ad.cast = ad.cast.filter((c) => c.key !== key);
    return later({ ad });
  },
  people: (id, mode) => {
    const ad = find(id);
    const bad = castGuard(ad);
    if (bad) return bad;
    if (!PEOPLE_SEEN[mode]) return fail(400, 'bad_people', 'That isn’t one of the choices.');
    ad.people = mode;
    ad.cast.forEach((p) => { if (p.role !== 'narrator' && !p.by_hand) { p.seen_as = PEOPLE_SEEN[mode]; settle(p); } });
    return later({ ad });
  },
  wordPatch: (id, keyOrIndex, where) => {
    const ad = find(id);
    const bad = castGuard(ad);
    if (bad) return bad;
    const w = ad.words.find((x) => x.key === keyOrIndex) || (/^\d+$/.test(String(keyOrIndex)) ? ad.words[Number(keyOrIndex)] : null);
    if (!w) return fail(404, 'not_found', 'That word isn’t in this advert.');
    if (!PLACES.includes(where)) return fail(400, 'bad_where', 'That isn’t one of the places a word can go.');
    if (where === 'holds' && !holds(w.text)) return fail(422, 'refused', NOT_HELD);
    w.where = where;
    return later({ ad });
  },
  wordAdd: (id, text, where) => {
    const ad = find(id);
    const bad = castGuard(ad);
    if (bad) return bad;
    const t = String(text || '').trim();
    if (!t || t.length > 120) return fail(400, 'bad_words', 'Write the words, up to 120 letters.');
    if (!PLACES.includes(where)) return fail(400, 'bad_where', 'That isn’t one of the places a word can go.');
    if (where === 'holds' && !holds(t)) return fail(422, 'refused', NOT_HELD);
    const w = ad.words.find((x) => x.text.toLowerCase() === t.toLowerCase());
    if (w) w.where = where; else ad.words.push(word(t, where, 'chat', [], null));
    return later({ ad });
  },
};

// ── the idea door: the Ad room (contract section 4) ──
const LENS_SAMPLE = [
  ['era', 'An era', [['art_deco_1920s', '1920s Art Deco', 'Gold lines, glamour, jazz'], ['cinema_1970s', '1970s cinema', 'Warm grain, long lenses'],
    ['neon_1980s', '1980s neon', 'Synths, magenta and cyan'], ['edo_ukiyo_e', 'Edo woodblock', 'Flat colour, bold outlines']]],
  ['city', 'A city', [['lagos', 'Lagos', 'Heat, colour, hustle'], ['tokyo', 'Tokyo', 'Night signs, quiet order'],
    ['marrakech', 'Marrakech', 'Spice, tile, shade'], ['paris', 'Paris', 'Grey light, café chairs']]],
  ['form', 'A form', [['fable', 'Fable', 'A small creature learns a lesson'], ['nature_documentary', 'Nature documentary', 'A hushed voice observes'],
    ['heist', 'Heist', 'A plan, a team, a twist'], ['silent_film', 'Silent film', 'Gesture, music, no words']]],
  ['feeling', 'A feeling', [['wonder', 'Wonder', 'Awe, discovery, a small miracle'], ['nostalgia', 'Nostalgia', 'Warm memory, golden light'],
    ['mischief', 'Mischief', 'Playful, cheeky, a wink'], ['calm', 'Calm', 'Breath, stillness, soft light']]],
];
const LENS_CATALOGUE = { max: 3, groups: LENS_SAMPLE.map(([key, label, list]) => ({ key, label, lenses: list.map(([k, l, h]) => ({ key: k, label: l, hint: h })) })) };
const ESSENTIAL = ['what', 'audience', 'one_thing'];
const ASK = { what: 'What are you advertising?', audience: 'Who is it for?', one_thing: 'What is the one thing people should remember?' };
const BRIEF_KEYS = ['kind', 'what', 'audience', 'one_thing', 'name', 'offer', 'cta', 'url', 'tone', 'cast', 'must_say', 'must_not_say', 'markets'];
const filled = (v) => (Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim()));
// Work out what follows from the idea's state, as the server does.
function ideaOf(idea) {
  const b = idea.brief || {};
  idea.missing = ESSENTIAL.filter((k) => !filled(b[k]));
  idea.questions = idea.missing.map((k) => ASK[k]);
  idea.stage = idea.chosen != null ? 'script' : (idea.concepts || []).length ? 'concepts' : idea.missing.length ? 'brief' : 'lenses';
  idea.locked = idea.chosen != null;
  idea.notices = (b.markets || []).includes('UK') && filled(b.offer)
    ? [{ code: 'uk_offer_end', text: 'In the UK, an offer should say when it ends, for example “until Sunday”.' }] : [];
  return idea;
}
const CONCEPT_POOL = (name) => [
  { title: 'Day one', hook: 'A pot, a seedling, a phone buzzes: “Water me, gently.”', story: `A first-time owner panics, ${name} calms them, the plant thrives by Friday.`,
    appears: 'in_story', lens: 'Nature documentary', tone: 'Warm, calm', sound: 'Soft piano, one phone buzz', why: 'It shows the fear and the fix in one breath.' },
  { title: 'The plant writes home', hook: 'A seedling’s diary, in a dry voice: “Day 3. Still thirsty.”', story: `The plant narrates its week. ${name} saves it just in time.`,
    appears: 'in_story', lens: 'A diary, read aloud', tone: 'Dry and funny', sound: 'A dry narrator, a ticking clock', why: 'A funny voice people will share.' },
  { title: 'Seed packet', hook: 'A 1970s seed packet comes alive and unfolds into a garden.', story: `Painted packet art, a jingle, and ${name} as the gardener’s friend.`,
    appears: 'hero_shot', lens: '1970s seed packet', tone: 'Sunny, a jingle', sound: 'An original jingle', why: 'Bright, nostalgic and easy to remember.' },
  { title: 'Night shift', hook: 'At 3 a.m. the phone glows: one leaf droops, a reminder lands.', story: `${name} keeps watch while the owner sleeps; morning finds the plant standing tall.`,
    appears: 'in_story', lens: 'Calm', tone: 'Quiet, tender', sound: 'Night hum, one soft chime', why: 'It feels like care, not a gadget.' },
  { title: 'The rescue', hook: 'A wilted fern on a windowsill, a heist score swells.', story: `The team of one, a watering can and ${name} pull off the rescue of the year.`,
    appears: 'end_card_only', lens: 'Heist', tone: 'Playful, big', sound: 'A heist score', why: 'A big story for a small moment.' },
];
let poolAt = 3;
function pitchOwn(ad, text) {
  const name = ad.idea.brief.name || 'the app';
  const short = text.length > 60 ? `${text.slice(0, 57)}…` : text;
  ad.idea.own_idea = { text, at: new Date().toISOString(), pitched: true };
  ad.idea.concepts = [
    { ...nextConcept(name), title: 'Your idea, as told', hook: short, from_idea: true, why: 'Your idea, kept close: the hook is yours.' },
    { ...nextConcept(name), title: 'Your idea, made funny', from_idea: true, why: 'Your idea with a comic turn.' },
    { ...nextConcept(name), title: 'Your idea, in one shot', from_idea: true, why: 'Your idea as one unbroken moment.' },
  ];
  if (!ad.idea.locked) ad.idea.chosen = null;
}
const nextConcept = (name) => { const pool = CONCEPT_POOL(name); const c = pool[poolAt % pool.length]; poolAt += 1; return c; };
function sampleIdea() {
  return ideaOf({
    brief: { kind: 'app', what: 'A plant care app', audience: 'First-time plant owners', one_thing: 'It tells you when to water', name: 'VERDO' },
    lenses: { keys: ['nature_documentary'], custom: '1970s seed packet' },
    concepts: CONCEPT_POOL('VERDO').slice(0, 3), chosen: null,
  });
}
const VERDO_SCRIPT = [
  'TITLE: Day one', 'FORMAT: 15 s, vertical', 'CHARACTERS:', 'OWNER (20s) — oversized jumper, nervous hands; voice: young woman, London accent',
  'NARRATOR — voice: warm man, 40s, hushed, like a nature film', '',
  '[00:00 - 00:12] PART 1: DAY ONE', '',
  'VISUAL: A pot, a seedling, a sunny sill. A phone buzzes.', 'NARRATOR (V.O.): Day one. The new owner is nervous.', '',
  'VISUAL: The phone screen: “Water me, gently.”', '',
  'VISUAL: Friday. The plant stands tall; the owner grins.', 'OWNER: We did it.', '', '[FADE OUT]',
].join('\n');
// What a few words say about the brief (fills only empty fields; never invents prices or claims).
function readBrief(brief, text) {
  const t = String(text || '').trim();
  const put = (k, v) => { if (v && !filled(brief[k])) brief[k] = v.trim().slice(0, 300); };
  put('what', /^(?:we (?:make|sell|run|have) )?([^.!?]+)/i.exec(t)?.[1]);
  put('audience', /\bfor ([^.,!?]+)/i.exec(t)?.[1]);
  put('one_thing', /\b(?:remember(?: that)?|so that|because) ([^.!?]+)/i.exec(t)?.[1]);
  put('offer', /(\d+% off[^.,!?]*|free [a-z ]+)/i.exec(t)?.[1]);
  put('name', /\b([A-Z]{3,})\b/.exec(t)?.[1]);
  return brief;
}
const ideaGuard = (ad) => notStudio(ad) || (ad.door !== 'idea' ? fail(409, 'wrong_door', 'This is for adverts started from an idea.') : null);
const touched = (ad) => { ideaOf(ad.idea); ad.updated_at = new Date().toISOString(); return later({ ad }); };
const ideaRoutes = {
  lenses: () => later(LENS_CATALOGUE),
  brief: (id, brief = {}) => {
    const ad = find(id);
    const bad = ideaGuard(ad);
    if (bad) return bad;
    BRIEF_KEYS.forEach((k) => {
      if (!(k in brief)) return;
      const v = brief[k];
      ad.idea.brief[k] = Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean).slice(0, 13) : String(v == null ? '' : v).trim();
    });
    return touched(ad);
  },
  briefAssist: (id, text) => {
    const ad = find(id);
    const bad = ideaGuard(ad);
    if (bad) return bad;
    if (!String(text || '').trim()) return fail(400, 'bad_text', 'Write a few words about what you’re advertising.');
    readBrief(ad.idea.brief, text);
    return touched(ad);
  },
  saveLenses: (id, { keys = [], custom = '' } = {}) => {
    const ad = find(id);
    const bad = ideaGuard(ad);
    if (bad) return bad;
    if (keys.length + (custom ? 1 : 0) > LENS_CATALOGUE.max) return fail(400, 'bad_lenses', 'Up to three lenses.');
    ad.idea.lenses = { keys: keys.slice(), custom: String(custom || '').trim().slice(0, 80) };
    return touched(ad);
  },
  concepts: (id, { note, replace, own_idea: ownIdea } = {}) => {
    const ad = find(id);
    const bad = ideaGuard(ad);
    if (bad) return bad;
    ideaOf(ad.idea);
    if (ad.idea.missing.length) {
      return fail(409, 'brief_incomplete', 'The brief needs what you’re advertising, who it’s for and the one thing to remember first.', { missing: ad.idea.missing });
    }
    const name = ad.idea.brief.name || 'the app';
    if (typeof ownIdea === 'string') {   // 18 Dec: pitch from the user's own idea, or "" to drop it
      if (ownIdea.trim()) pitchOwn(ad, ownIdea.trim());
      else { ad.idea.own_idea = null; ad.idea.concepts = [nextConcept(name), nextConcept(name), nextConcept(name)]; if (!ad.idea.locked) ad.idea.chosen = null; }
      return touched(ad);
    }
    if (Number.isInteger(replace) && ad.idea.concepts[replace]) {
      ad.idea.concepts[replace] = { ...nextConcept(name), ...(note ? { why: `Following your note: ${note}` } : {}) };
    } else {
      ad.idea.concepts = [nextConcept(name), nextConcept(name), nextConcept(name)];
      if (ad.idea.chosen != null && ad.idea.chosen >= ad.idea.concepts.length) ad.idea.chosen = null;
      if (!ad.idea.locked) ad.idea.chosen = null;
    }
    return touched(ad);
  },
  choose: (id, index) => {
    const ad = find(id);
    const bad = ideaGuard(ad);
    if (bad) return bad;
    const c = ad.idea.concepts[index];
    if (!c) return fail(400, 'bad_index', 'That idea isn’t there any more.');
    ad.idea.chosen = index;
    ad.locked = true;
    if (!ad.title || ad.title === 'Untitled advert' || ad.title === 'New advert') ad.title = c.title;
    return touched(ad);
  },
  writeScript: (id, note) => {
    const ad = find(id);
    const bad = ideaGuard(ad);
    if (bad) return bad;
    if (ad.idea.chosen == null) return fail(409, 'no_concept', 'Choose an idea first.');
    const c = ad.idea.concepts[ad.idea.chosen];
    const was = ad.script || '';
    ad.script = VERDO_SCRIPT.replace('TITLE: Day one', `TITLE: ${c.title}`).replace('FORMAT: 15 s', `FORMAT: ${ad.length} s`);
    ad.script_by_user = false;
    afterScript(ad, was);
    ad.cast = [
      { key: 'owner', name: 'Owner', role: 'character', seen_as: 'full', look: 'Oversized jumper, nervous hands', voice: 'Young woman, London accent', lip_sync: true, kept_24h: true, lines: [{ scene: 3, text: 'We did it.' }] },
      { key: 'narrator', name: 'Narrator', role: 'narrator', seen_as: 'not_seen', look: '', voice: 'Warm man, 40s, hushed, like a nature film', lip_sync: false, kept_24h: false, lines: [{ scene: 1, text: 'Day one. The new owner is nervous.' }] },
    ];
    ad.people = 'full';
    ad.words = [word(ad.idea.brief.name || 'VERDO', 'end_card', 'brief', [], 'From the brief.'), word('Water me, gently.', 'screen_shot', 'script', [2], 'A notification on the screen.')];
    const commentary = note ? `Rewritten with your note: ${note}. Three scenes, one line each.` : 'Three scenes: the worry, the reminder, the win. The narrator carries the first, the owner the last.';
    const c2 = chatOf(id);
    c2.messages.push(msgOf('user', note ? `Write the script. ${note}` : 'Write the script for the idea I chose.', { at: new Date().toISOString() }),
      msgOf('assistant', commentary, { at: new Date().toISOString() }));
    ideaOf(ad.idea);
    ad.updated_at = new Date().toISOString();
    return later({ ad, commentary });
  },
};

// ── the scene board (contract sections 7 and 8) ──
const SCENE_COLOURS = [['#FF9A6B', '#6B4AA0'], ['#FFC43D', '#3A1A16'], ['#2EC4B6', '#14576F'], ['#FF4F8B', '#2A1650'],
  ['#6E8BFF', '#141B2E'], ['#F6B07A', '#A85A2A'], ['#FFE9A8', '#3E9E6A']];
const endPic = (n, v) => { const url = poster('#2A1650', '#FFC43D', v > 1 ? `END ${n} · ${v}` : `END ${n}`); return { status: 'ready', url, small_url: url, note: null, versions: v }; };
const scenePic = (n, v) => { const [a, b] = SCENE_COLOURS[(n + v * 3) % SCENE_COLOURS.length]; return poster(a, b, v > 1 ? `SCENE ${n} · ${v}` : `SCENE ${n}`); };
let jobN = 40;
const running = (ad) => !!(ad.job && ['queued', 'processing'].includes(ad.job.status));
// The estimate, as the server works it out (contract section 2): what is filmed, and what is still to do.
function reckon(ad) {
  const S = ad.scenes || [];
  const parts = callsOf(S);
  const calls = parts.length;
  const secs = (c) => c.reduce((t, n) => t + (S.find((x) => x.n === n).seconds || 0), 0);
  const shoot = parts.reduce((t, c) => t + Math.min(15, Math.max(4, Math.ceil(secs(c)))), 0);
  const shot = S.filter((sc) => sc.kind !== 'montage').reduce((t, sc) => t + sc.seconds, 0);
  const blockers = [];
  const noPicture = S.filter((sc) => sc.picture.status !== 'ready').length;
  const notApproved = S.filter((sc) => sc.picture.status === 'ready' && !sc.approved).length;
  if (!S.length) blockers.push('Plan the scenes first.');
  if (ad.scenes_stale) blockers.push('The script changed: plan the scenes again.');
  if (running(ad) && ad.job.kind === 'shoot') blockers.push('The advert is being filmed.');
  else if (['shot', 'finishing', 'finished'].includes(ad.stage)) blockers.push('This advert has been filmed. Make a new take of a scene instead.');
  else {
    if (running(ad)) blockers.push('Pictures are being drawn.');
    if (noPicture) blockers.push(`${noPicture} scene${noPicture > 1 ? 's' : ''} still need${noPicture > 1 ? '' : 's'} a picture.`);
    if (notApproved) blockers.push(`${notApproved} scene${notApproved > 1 ? 's are' : ' is'} not approved yet.`);
    S.filter((sc) => sc.end_picture && sc.end_picture.status === 'drawing').forEach((sc) => blockers.push(`Scene ${sc.n} is still drawing its end picture.`));
  }
  const speakers = new Set(S.filter((sc) => sc.line).map((sc) => sc.line.speaker)).size;
  // the cuts contract of 16 Dec: what the shots add up to, the most the film may run, and notes
  const planned = tenth(S.reduce((t, sc) => t + (Number(sc.seconds) || 0), 0));
  const most = ad.film_seconds + LENGTH_ALLOWANCE;
  const notesOut = [];
  if (S.length && planned > ad.film_seconds && planned <= most) {
    notesOut.push(`The shots add up to ${planned} s, ${tenth(planned - ad.film_seconds)} s past the ${ad.film_seconds} s planned. That is allowed when the story needs it.`);
  } else if (S.length && planned < ad.film_seconds) {
    notesOut.push(`The shots add up to ${planned} s, ${tenth(ad.film_seconds - planned)} s short of the ${ad.film_seconds} s planned. The advert is that much shorter.`);
  }
  parts.forEach((c) => {
    const first = S.find((x) => x.n === c[0]);
    if (first && first.join === 'flow') notesOut.push(`Scene ${first.n} is set to flow on, but the shots before it fill one filming call, so it starts with a cut.`);
  });
  if (S.length && planned > most && !['shot', 'finishing', 'finished'].includes(ad.stage)) {
    blockers.push(`The shots add up to ${planned} s. This advert can run at most ${most} s of film, so shorten a shot by ${tenth(planned - most)} s.`);
  }
  ad.estimate = { credits: null, film_seconds: ad.film_seconds, shoot_seconds: shoot, calls, shot_seconds: shot, end_card_seconds: ad.end_card_seconds,
    speakers, lines: S.filter((sc) => sc.line).length, can_shoot: blockers.length === 0, blockers,
    planned_seconds: planned, max_film_seconds: most, timing_notes: notesOut };
  return ad.estimate;
}

// ── cut style and shot timing, as the server does it (ADS_CUTS_CONTRACT_2026-12-16) ──
const CUTS = ['fast', 'story', 'flowing', 'freeform'];
const LENGTH_ALLOWANCE = 5;    // the most film: film seconds plus this (17 for a 15 s advert)
const tenth = (v) => Math.round(v * 10) / 10;
const stillShot = (sc) => sc.kind === 'label' || sc.kind === 'screen';
const flowOk = (S, i) => i > 0 && !!S[i] && !stillShot(S[i]) && !stillShot(S[i - 1]);
const cutOf = (ad) => (CUTS.includes(ad.cut_style) ? ad.cut_style : 'fast');
const busyWords = (sc) => String(sc.what || '').split(/\s+/).length + (sc.line && sc.line.text ? String(sc.line.text).split(/\s+/).length * 2 : 0);
// The style's own lengths. Shots the user set keep theirs; the other moments share the rest.
// Freeform moves nothing (unless forced, when it is planned and a shot has no length yet).
function timeByStyle(ad, { force = false } = {}) {
  const S = ad.scenes || [];
  const style = cutOf(ad);
  if (style === 'freeform' && !force) return;
  S.forEach((sc) => { if (stillShot(sc) && !sc.seconds_fixed) sc.seconds = 4; });
  const free = S.filter((sc) => !stillShot(sc) && !sc.seconds_fixed);
  if (!free.length) return;
  const taken = S.filter((sc) => !free.includes(sc)).reduce((t, sc) => t + (Number(sc.seconds) || 0), 0);
  const rest = Math.max(free.length * 1.5, ad.film_seconds - taken);
  if (style === 'story') {
    const total = free.reduce((t, sc) => t + busyWords(sc), 0);
    free.forEach((sc) => { sc.seconds = tenth(Math.min(8, Math.max(Math.min(2, rest / free.length), (rest * busyWords(sc)) / total))); });
  } else {
    const each = Math.min(15, Math.max(1.5, tenth(rest / free.length)));
    free.forEach((sc) => { sc.seconds = each; });
  }
}
// The style's own joins: flowing flows on wherever it can; fast and story cut.
function joinByStyle(ad) {
  const S = ad.scenes || [];
  S.forEach((sc, i) => { sc.join = cutOf(ad) === 'flowing' && flowOk(S, i) ? 'flow' : 'cut'; });
}
function setCutStyle(ad, style) {
  if (!CUTS.includes(style)) return fail(400, 'bad_cut_style', 'That isn’t one of the cut styles: fast, story, flowing or freeform.');
  if (filmingBegun(ad)) return fail(409, 'locked', 'How the advert is cut is fixed once filming has begun.');
  ad.cut_style = style; ad.cut_style_chosen = true;
  if (style === 'freeform') (ad.scenes || []).forEach((sc) => { sc.seconds_fixed = true; });
  else {
    (ad.scenes || []).forEach((sc) => { sc.seconds_fixed = false; });
    timeByStyle(ad); joinByStyle(ad);
  }
  if ((ad.scenes || []).length) reckon(ad);
  return null;
}
function setShot(ad, n, { seconds, join } = {}) {
  if (filmingBegun(ad)) return fail(409, 'locked', 'The scenes are fixed once filming has begun.');
  const S = ad.scenes || [];
  const i = S.findIndex((x) => x.n === Number(n));
  if (i < 0) return fail(404, 'not_found', 'That scene isn’t in this advert.');
  const sc = S[i];
  if (seconds == null && join == null) return fail(400, 'bad_timing', 'Send the shot’s seconds, its join, or both.');
  if (seconds != null) {
    const [lo, hi] = stillShot(sc) ? [4, 15] : [1.5, 15];
    const v = Number(seconds);
    if (!Number.isFinite(v) || v < lo || v > hi) return fail(400, 'bad_seconds', `${stillShot(sc) ? 'A label or screen shot' : 'A moment'} can be ${lo} to ${hi} seconds long.`);
  }
  if (join != null && !['cut', 'flow'].includes(join)) return fail(400, 'bad_join', 'A join is a cut or a flow.');
  if (join === 'flow' && !flowOk(S, i)) return fail(409, 'cannot_flow', 'Only a moment that follows another moment can flow on from it.');
  if (seconds != null) { sc.seconds = tenth(Number(seconds)); sc.seconds_fixed = true; timeByStyle(ad); }
  if (join != null) sc.join = join;
  reckon(ad);
  return null;
}
const creditsFor = (ad) => reckon(ad).shoot_seconds * 12;
// Draw the pictures one at a time, as the server does; a stopped job leaves the rest.
const ENDING = ['story', 'flowing', 'freeform'];
const hasOwnEnd = (ad, sc) => ENDING.includes(ad.cut_style) && sc.ends_on === 'own' && !!sc.end_picture;
const endMissingFx = (ad, sc) => hasOwnEnd(ad, sc) && sc.end_picture.status !== 'ready';
// The end picture (18 Dec): drawn after its start in the same job, or alone with which: "end".
function drawEnd(sc, note = null) {
  const e = sc.end_picture;
  if (e.url) e.history = [...(e.history || []), e.url];
  const v = (e.versions || 0) + 1;
  sc.end_picture = { ...endPic(sc.n, v), history: e.history, note };
}
function runDraw(ad, list, job, note = null, { endOnly = false } = {}) {
  let i = 0;
  const step = () => {
    if (ad.job !== job || job.status !== 'processing') return;
    const sc = ad.scenes.find((x) => x.n === list[i]);
    if (sc && endOnly) {
      drawEnd(sc, note);
    } else if (sc && sc.picture.status === 'ready' && !sc.picture.drawingNow && endMissingFx(ad, sc)) {
      drawEnd(sc);   // a start already drawn: only its missing end
    } else if (sc) {
      if (/fail/i.test(sc.what) && !sc.picture.tried) {
        sc.picture.status = 'failed'; sc.picture.note = 'This picture couldn’t be drawn. Draw it again, or change the scene in the chat.'; sc.picture.tried = true;
      } else {
        if (sc.picture.url) sc.picture.history = [...(sc.picture.history || []), sc.picture.url];
        sc.picture.versions = (sc.picture.versions || 0) + 1;
        sc.picture.url = scenePic(sc.n, sc.picture.versions); sc.picture.small_url = sc.picture.url;
        sc.picture.status = 'ready'; sc.picture.note = note;
        if (hasOwnEnd(ad, sc)) drawEnd(sc);   // a new start gets its end drawn again in the same job
      }
      delete sc.picture.drawingNow;
    }
    i += 1;
    job.progress = i / list.length;
    if (i < list.length) { setTimeout(step, settings.drawMs); return; }
    job.status = 'complete'; job.message = 'The pictures are drawn.';
    if (filmedNow(ad)) {   // a filmed scene changed: its old clip stays until a new take (17 Dec)
      list.forEach((n) => { const x = ad.scenes.find((y) => y.n === n); if (x && x.picture.status === 'ready') x.clip = { ...x.clip, changed: true }; });
    }
    if (ad.stage === 'drawing' || ad.stage === 'scenes_planned') ad.stage = 'scene_review';
    reckon(ad);
  };
  setTimeout(step, settings.drawMs);
}
function startDraw(ad, list, note = null) {
  list.forEach((n) => {
    const sc = ad.scenes.find((x) => x.n === n);
    if (sc.picture.status === 'ready' && endMissingFx(ad, sc)) { sc.end_picture.status = 'drawing'; sc.approved = false; return; }
    sc.picture.status = 'drawing'; sc.picture.drawingNow = true; sc.approved = false;
    if (hasOwnEnd(ad, sc)) sc.end_picture.status = 'drawing';
  });
  const job = { id: ++jobN, kind: 'draw', status: 'processing', progress: 0, message: list.length > 1 ? 'Drawing your scenes' : `Drawing scene ${list[0]}`, error: null };
  ad.job = job;
  if (ad.stage === 'scenes_planned') ad.stage = 'drawing';
  reckon(ad);
  runDraw(ad, list, job, note);
}
function runShoot(ad, job) {
  const order = ad.scenes.map((sc) => sc.n);
  let i = 0;
  const step = () => {
    if (ad.job !== job || job.status !== 'processing') return;
    const sc = ad.scenes.find((x) => x.n === order[i]);
    if (sc) { sc.clip = { status: 'ready', url: `${SAMPLE_FILES}/clip-${ad.id}-${sc.n}.mp4`, reason: null }; }
    const next = ad.scenes.find((x) => x.n === order[i + 1]);
    if (next) next.clip.status = 'filming';
    i += 1;
    job.progress = i / order.length;
    if (next) { job.message = `Filming scene ${next.n} (${i + 1} of ${order.length})`; job.phase = 'filming'; }
    if (i < order.length) { setTimeout(step, settings.filmMs); return; }
    job.status = 'complete'; job.message = 'Filmed.'; job.phase = null;
    ad.stage = 'shot'; ad.film_seconds_made = ad.film_seconds;
    ad.outputs = { ...ad.outputs, film_url: `${SAMPLE_FILES}/film-${ad.id}.mp4`, thumbnail_url: ad.scenes[0].picture.url };
    keepPeople(ad);
    reckon(ad);
    startFinish(ad);   // finishing starts by itself (ADS_AUTO_FINISH)
  };
  setTimeout(step, settings.filmMs);
}
// People are kept for 24 hours after the newest clip with people (contract section 8).
function keepPeople(ad) {
  if (ad.people && ad.people !== 'none') ad.people_kept_until = new Date(Date.now() + settings.keptHours * 3600 * 1000).toISOString();
}
// The finish (contract section 10): free, by itself after a film or a new take.
function startFinish(ad) {
  const was = ad.stage;
  const job = { id: ++jobN, kind: 'finish', status: 'processing', progress: 0, message: 'Adding the finishing touches, about 4 minutes left', phase: 'finishing_touches', error: null, was };
  ad.job = job; ad.stage = 'finishing';
  setTimeout(() => {
    if (ad.job !== job || job.status !== 'processing') return;
    if (/\bfail\b/i.test(ad.finish.brand.name || '')) {   // a sample finish that doesn't work
      job.status = 'failed'; job.error = 'The finishing step didn’t work this time. The film is safe. Press Finish to try again.';
      ad.stage = was;
      return;
    }
    const k = `${ad.id}-${ad.reshoots_left}-${++finishN}`;
    ad.outputs = { ...ad.outputs, advert_url: `${SAMPLE_FILES}/advert-${k}.mp4`, preview_url: `${SAMPLE_FILES}/preview-${k}.mp4`,
      cut_6s_url: ad.package.cut_6s ? `${SAMPLE_FILES}/cut6-${k}.mp4` : null, other_shape_url: ad.package.other_shape ? `${SAMPLE_FILES}/wide-${k}.mp4` : null };
    job.status = 'complete'; job.progress = 1; job.message = 'Finished.'; job.phase = null;
    if (ad.package.other_shape && /\bnowide\b/i.test(ad.finish.brand.offer || '')) {   // an extra version that fails
      ad.outputs.other_shape_url = null;
      job.message = 'The other shape couldn’t be made this time. Press Finish to try again.';
    }
    ad.stage = 'finished'; ad.finish_stale = false;
  }, settings.finishMs);
}
let finishN = 0;
const END_CARD_STYLES = ['hold', 'slate', 'lower_third'];
const AI_LABEL_CHOICES = ['none', 'inline', 'mark'];
const WORD_MAX = { name: 40, offer: 80, cta: 30, url: 60 };
const filmedNow = (ad) => ['shot', 'finishing', 'finished'].includes(ad.stage);
const staleIfMade = (ad) => { if (ad.outputs.advert_url) ad.finish_stale = true; };
const finishRoutes = {
  saveFinish: (id, c = {}) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    if ('end_card' in c && !END_CARD_STYLES.includes(c.end_card)) return fail(400, 'bad_end_card', 'That isn’t one of the end card styles.');
    if ('ai_label' in c && !AI_LABEL_CHOICES.includes(c.ai_label)) return fail(400, 'bad_ai_label', 'That isn’t one of the AI label choices.');
    if ('captions' in c && typeof c.captions !== 'boolean') return fail(400, 'bad_captions', 'Captions are on or off.');
    if ('show_name' in c && typeof c.show_name !== 'boolean') return fail(400, 'bad_show_name', 'The name is shown or not.');
    if ('brand_color' in c && !/^#[0-9A-Fa-f]{6}$/.test(String(c.brand_color))) return fail(400, 'bad_color', 'That colour isn’t one we can use. Use a colour like #1F3A2E.');
    if (c.brand) {
      const long = Object.keys(WORD_MAX).find((k) => String(c.brand[k] || '').length > WORD_MAX[k]);
      if (long) return fail(400, 'bad_words', `The ${long === 'cta' ? 'call to action' : long} is too long for the end card: ${WORD_MAX[long]} characters at most.`);
    }
    const { brand, ...rest } = c;
    ad.finish = { ...ad.finish, ...rest, ...(brand ? { brand: { ...ad.finish.brand, ...brand } } : {}) };
    if (c.brand_color) { ad.finish.brand_color = c.brand_color.toUpperCase(); ad.finish.ink = inkOn(ad.finish.brand_color); }
    staleIfMade(ad);
    return later({ ad });
  },
  savePackage: (id, c = {}) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    if (Object.keys(c).some((k) => !['cut_6s', 'other_shape'].includes(k) || typeof c[k] !== 'boolean')) return fail(400, 'bad_package', 'That isn’t a version the advert can come in.');
    ad.package = { ...ad.package, ...c, advert: true };
    staleIfMade(ad);
    return later({ ad });
  },
  saveLogo: (id, file) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    if (!file || !UPLOAD_TYPES.includes(file.type)) return fail(400, 'bad_image', 'That file isn’t a picture we can use. Use a PNG, JPEG or WebP.');
    if (file.size > 5 * 1024 * 1024) return fail(413, 'too_large', 'That logo is bigger than 5 MB.');
    ad.finish = { ...ad.finish, logo_url: LOGO };
    staleIfMade(ad);
    return later({ ad });
  },
  deleteLogo: (id) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    ad.finish = { ...ad.finish, logo_url: null };
    staleIfMade(ad);
    return later({ ad });
  },
  runFinish: (id) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    if (!filmedNow(ad)) return fail(409, 'not_shot', 'Film the advert first.');
    if (running(ad)) return fail(409, 'busy', 'Something is being made for this advert. Wait for it, or stop it.');
    startFinish(ad);
    return later({ ad });
  },
};
const CLEARED = { advert_url: null, cut_6s_url: null, other_shape_url: null, preview_url: null };
// A new take films the scene's whole call again, with the same pictures (contract section 9).
function runReshoot(ad, job, call) {
  setTimeout(() => {   // the clip is in: the film is joined again (17 Dec: job.phase joining)
    if (ad.job === job && job.status === 'processing') { job.message = 'Putting the film together'; job.phase = 'joining'; job.progress = 0.8; }
  }, settings.filmMs * 0.6);
  setTimeout(() => {
    if (ad.job !== job || job.status !== 'processing') return;
    const scs = call.map((n) => ad.scenes.find((x) => x.n === n));
    if (scs.some((sc) => /refuse/i.test(sc.what) && !sc.clip.tried)) {
      scs.forEach((sc) => { sc.clip = { ...sc.clip, status: 'ready', url: sc.clip.before, reason: 'This new take was turned down, so the take before is kept.', tried: true }; });
      job.status = 'failed'; job.phase = null; job.error = 'The new take didn’t work this time. The take before is kept, and the film is unchanged.';
      return;
    }
    ad.takeN = (ad.takeN || 1) + 1;
    scs.forEach((sc) => { sc.clip = { status: 'ready', url: `${SAMPLE_FILES}/clip-${ad.id}-${sc.n}-take${ad.takeN}.mp4`, reason: null, changed: false }; });
    ad.reshoots_left = Math.max(0, ad.reshoots_left - 1);
    ad.outputs = { ...ad.outputs, ...CLEARED, film_url: `${SAMPLE_FILES}/film-${ad.id}-take${ad.takeN}.mp4` };
    if (scs.some((sc) => sc.kind === 'montage')) keepPeople(ad);
    job.status = 'complete'; job.progress = 1; job.message = 'The new take is in the film.'; job.phase = null;
    ad.stage = 'shot';
    startFinish(ad);
  }, settings.filmMs);
}
function endDrawRoute(ad, sc, note) {
  if (!hasOwnEnd(ad, sc)) return fail(409, 'no_end', 'This moment has no end picture of its own.');
  sc.end_picture.status = 'drawing'; sc.approved = false;
  const job = { id: ++jobN, kind: 'draw', status: 'processing', progress: 0, message: `Drawing the end of scene ${sc.n}`, error: null };
  ad.job = job;
  reckon(ad);
  runDraw(ad, [sc.n], job, note, { endOnly: true });
  return later({ ad });
}
const boardGuard = (ad) => notStudio(ad) || (filmingBegun(ad) ? fail(409, 'locked', 'The scenes are fixed once filming has begun.') : null);
// A filmed advert's scenes can change again (17 Dec), but not while it is filmed or finished.
const changeGuard = (ad) => notStudio(ad) || (['shooting', 'finishing'].includes(ad.stage)
  ? fail(409, 'locked', 'Wait for the filming or the finish, then change the scene.') : null);
const sceneOf = (ad, n) => ad.scenes.find((x) => x.n === Number(n));
const noScene = () => fail(404, 'not_found', 'That scene isn’t in this advert.');
const boardRoutes = {
  draw: (id, scenes) => {
    const ad = find(id);
    const bad = boardGuard(ad);
    if (bad) return bad;
    if (running(ad)) return fail(409, 'busy', 'Pictures are being drawn already.');
    if (ad.scenes_stale) return fail(409, 'stale', 'The script changed since the scenes were planned. Plan them again first.');
    if (Array.isArray(scenes) && scenes.some((n) => !sceneOf(ad, n))) return fail(400, 'bad_scenes', 'One of those scenes isn’t in this advert.');
    const list = Array.isArray(scenes) && scenes.length ? scenes.map(Number) : ad.scenes.filter((sc) => sc.picture.status !== 'ready' || endMissingFx(ad, sc)).map((sc) => sc.n);
    if (!list.length) return fail(409, 'nothing_to_draw', 'Every scene already has its picture.');
    startDraw(ad, list);
    return later({ ad });
  },
  approve: (id, n) => {
    const ad = find(id);
    const bad = changeGuard(ad);
    if (bad) return bad;
    const sc = sceneOf(ad, n);
    if (!sc) return noScene();
    if (sc.picture.status !== 'ready') return fail(409, 'not_ready', 'This scene has no picture to approve yet.');
    if (sc.end_picture && sc.end_picture.status === 'drawing') return fail(409, 'not_ready', 'This scene is still drawing its end picture.');
    sc.approved = true; reckon(ad);
    return later({ ad });
  },
  unapprove: (id, n) => {
    const ad = find(id);
    const bad = changeGuard(ad);
    if (bad) return bad;
    const sc = sceneOf(ad, n);
    if (!sc) return noScene();
    sc.approved = false; reckon(ad);
    return later({ ad });
  },
  fix: (id, n, note, opts = {}) => {
    const ad = find(id);
    const bad = changeGuard(ad);
    if (bad) return bad;
    const sc = sceneOf(ad, n);
    if (!sc) return noScene();
    if (running(ad)) return fail(409, 'busy', 'Pictures are being drawn. Wait for them, or stop them.');
    if (!String(note || '').trim()) return fail(400, 'bad_note', 'Say what should change.');
    if (opts.which === 'end') return endDrawRoute(ad, sc, `Corrected: ${String(note).trim()}`);
    if (sc.picture.status !== 'ready') return fail(409, 'not_ready', 'This scene has no picture to fix yet.');
    startDraw(ad, [sc.n], `Fixed: ${String(note).trim()}`);
    return later({ ad });
  },
  redraw: (id, n, note, opts = {}) => {
    const ad = find(id);
    const bad = changeGuard(ad);
    if (bad) return bad;
    const sc = sceneOf(ad, n);
    if (!sc) return noScene();
    if (running(ad)) return fail(409, 'busy', 'Pictures are being drawn. Wait for them, or stop them.');
    if (opts.which === 'end') return endDrawRoute(ad, sc, note ? `Drawn again: ${String(note).trim()}` : null);
    startDraw(ad, [sc.n], note ? `Drawn again: ${String(note).trim()}` : 'Drawn again.');
    return later({ ad });
  },
  undo: (id, n) => {
    const ad = find(id);
    const bad = changeGuard(ad);
    if (bad) return bad;
    const sc = sceneOf(ad, n);
    if (!sc) return noScene();
    if (running(ad)) return fail(409, 'busy', 'Pictures are being drawn. Wait for them, or stop them.');
    const hist = sc.picture.history || [];
    if (!hist.length) return fail(409, 'nothing_to_undo', 'There’s no earlier picture to go back to.');
    sc.picture.url = hist[hist.length - 1]; sc.picture.small_url = sc.picture.url;
    sc.picture.history = hist.slice(0, -1); sc.picture.versions = Math.max(1, (sc.picture.versions || 1) - 1);
    sc.picture.status = 'ready'; sc.picture.note = 'Back to the earlier picture.'; sc.approved = false;
    const eh = (sc.end_picture && sc.end_picture.history) || [];   // the end drawn with it comes back too (18 Dec)
    if (eh.length) sc.end_picture = { ...sc.end_picture, url: eh[eh.length - 1], small_url: eh[eh.length - 1], history: eh.slice(0, -1), status: 'ready', versions: Math.max(1, (sc.end_picture.versions || 1) - 1) };
    reckon(ad);
    return later({ ad });
  },
  scenePicture: (id, n, uploadId, opts = {}) => {
    const ad = find(id);
    const bad = boardGuard(ad);
    if (bad) return bad;
    const sc = sceneOf(ad, n);
    if (!sc) return noScene();
    if (running(ad)) return fail(409, 'busy', 'Pictures are being drawn. Wait for them, or stop them.');
    const up = ad.uploads.find((u) => u.id === uploadId);
    if (up && up.status === 'checking') return fail(409, 'not_ready', 'That picture is being checked now.');
    // The drop contract (17 Dec): insert puts it into the drawn picture; replace uses it whole.
    if (opts.mode && !['insert', 'replace'].includes(opts.mode)) return fail(400, 'bad_mode', 'Choose how to use the picture.');
    if (opts.as && !['screen', 'product', 'thing', 'logo', 'character', 'look'].includes(opts.as)) return fail(400, 'bad_as', 'Choose how it goes in.');
    const drawn = sc.picture && sc.picture.status === 'ready' && !!sc.picture.url;
    const mode = opts.mode || (drawn && sc.kind === 'montage' ? 'insert' : 'replace');
    if (mode === 'insert') {
      if (!up || !['ready', 'painted'].includes(up.status) || up.role === 'auto') return fail(409, 'not_ready', 'That picture isn’t checked yet.');
      if (!drawn) return fail(409, 'no_picture', 'Draw it first, or use your picture as the whole picture.');
      if (up.needs_paint) { up.status = 'painted'; up.painted = true; up.needs_paint = false; up.note = 'People in this picture were repainted in a painterly style, so the video model can use it.'; }
      sc.uses = [...new Set([...(sc.uses || []), up.id])];
      startDraw(ad, [sc.n], 'Your picture was put in.');
      ad.job.message = `Putting your picture into scene ${sc.n}`;
      return later({ ad });
    }
    if (!up || !['ready', 'painted'].includes(up.status) || up.role === 'logo' || up.role === 'auto') return fail(409, 'not_ready', 'That picture can’t be used for a scene: it isn’t checked, or it’s a logo.');
    if (up.needs_paint) {   // 202: its people are repainted painterly first, then it lands on scene n
      up.status = 'checking'; up.place_on = Number(n); up.note = null;
      setTimeout(() => {
        up.place_on = null;
        if (/norepaint/i.test(up.name)) {
          up.status = 'ready';
          up.note = 'The people in this picture couldn’t be repainted, so it can’t go on a scene.';
          return;
        }
        up.status = 'painted'; up.painted = true; up.needs_paint = false;
        up.note = 'People in this picture were repainted in a painterly style, so the video model can use it.';
        if (sc.picture.url) sc.picture.history = [...(sc.picture.history || []), sc.picture.url];
        sc.picture = { ...sc.picture, status: 'ready', url: up.url, small_url: up.small_url || up.url, note: 'Your own picture.', versions: (sc.picture.versions || 0) + 1 };
        sc.approved = false;
        if (ad.stage === 'scenes_planned' && ad.scenes.every((x) => x.picture.status === 'ready')) ad.stage = 'scene_review';
        reckon(ad);
      }, settings.checkMs);
      return later({ ad });
    }
    if (sc.picture.url) sc.picture.history = [...(sc.picture.history || []), sc.picture.url];
    sc.picture = { ...sc.picture, status: 'ready', url: up.url, small_url: up.small_url || up.url, note: 'Your own picture.', versions: (sc.picture.versions || 0) + 1 };
    sc.approved = false;
    if (ad.stage === 'scenes_planned' && ad.scenes.every((x) => x.picture.status === 'ready')) ad.stage = 'scene_review';
    reckon(ad);
    return later({ ad });
  },
  sceneEnd: (id, n, end) => {
    const ad = find(id);
    const bad = changeGuard(ad);
    if (bad) return bad;
    const sc = sceneOf(ad, n);
    if (!sc) return noScene();
    if (!ENDING.includes(ad.cut_style) || (ad.look === 'photoreal' && ad.people === 'full')) {
      return fail(409, 'no_ends', 'Start and end pictures are for the story, flowing and freeform cuts.');
    }
    if (sc.kind !== 'montage') return fail(400, 'bad_end', 'A label or screen shot is one still picture: it has no end of its own.');
    const v = String(end || '').trim().slice(0, 600);
    sc.end = v;
    if (!v) { sc.ends_on = null; sc.end_picture = null; }
    else {
      const next = sceneOf(ad, sc.n + 1);
      sc.ends_on = next && next.join === 'flow' ? 'next' : 'own';
      if (sc.ends_on === 'own' && !sc.end_picture) sc.end_picture = { status: 'waiting', url: null, small_url: null, note: null, versions: 0 };
    }
    ad.updated_at = new Date().toISOString();
    return later({ ad });
  },
  sceneAction: (id, n, action) => {
    const ad = find(id);
    const bad = changeGuard(ad);
    if (bad) return bad;
    const sc = sceneOf(ad, n);
    if (!sc) return noScene();
    const v = String(action || '').trim();
    if (!v) return fail(400, 'bad_action', 'Say what happens in this scene.');
    if (v.length > 600) return fail(400, 'bad_action', 'That is too long: at most 600 characters.');
    if (running(ad)) return fail(409, 'busy', 'Something is being made for this advert. Wait for it, or stop it.');
    if (v !== sc.action) {
      sc.action = v;
      if (filmedNow(ad)) sc.clip = { ...sc.clip, changed: true };
    }
    ad.updated_at = new Date().toISOString();
    return later({ ad });
  },
  cutStyle: (id, style) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    const refused = setCutStyle(ad, style);
    if (refused) return refused;
    ad.updated_at = new Date().toISOString();
    return later({ ad });
  },
  sceneTiming: (id, n, body = {}) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    const refused = setShot(ad, n, body);
    if (refused) return refused;
    ad.updated_at = new Date().toISOString();
    return later({ ad });
  },
  retime: (id) => {
    const ad = find(id);
    const bad = boardGuard(ad);
    if (bad) return bad;
    if (!(ad.scenes || []).length) return fail(409, 'not_ready', 'Plan the scenes first.');
    ad.scenes.forEach((sc) => { sc.seconds_fixed = false; });
    timeByStyle(ad, { force: true }); joinByStyle(ad);
    reckon(ad);
    return later({ ad });
  },
  estimate: (id) => {
    const ad = find(id);
    if (!ad) return fail(404, 'not_found', 'That advert could not be found.');
    return later({ estimate: { ...reckon(ad), credits: creditsFor(ad) } });
  },
  reshoot: (id, n, confirm) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    if (!['shot', 'finishing', 'finished'].includes(ad.stage)) return fail(409, 'not_shot', 'Film the advert first. New takes come after.');
    const sc = sceneOf(ad, n);
    if (!sc) return noScene();
    if (running(ad)) return fail(409, 'busy', 'Something is being made for this advert. Wait for it, or stop it.');
    if (ad.reshoots_left <= 0) return fail(409, 'too_many', 'This advert has had all its new takes.');
    // Only scene n is filmed again, then the film is joined again (17 Dec).
    if (sc.clip && sc.clip.changed && !(sc.approved && sc.picture.status === 'ready')) {
      return fail(409, 'not_ready', 'Approve this scene’s new picture first, then film its new take.');
    }
    const call = [sc.n];
    const montage = call.some((x) => sceneOf(ad, x).kind === 'montage');
    const gone = ad.people_kept_until && Date.parse(ad.people_kept_until) <= Date.now();
    if (!confirm && montage && ad.people === 'full' && gone) {
      return fail(409, 'people_new', 'The people in this advert were kept for 24 hours and that time has passed. A new take of this scene will bring new people. Say yes to go ahead.');
    }
    call.forEach((x) => { const s2 = sceneOf(ad, x); s2.clip = { ...s2.clip, status: 'filming', before: s2.clip.url }; });
    const job = { id: 90000 + (++jobN), kind: 'reshoot', status: 'processing', progress: 0, message: `Filming scene ${sc.n} (1 of 1)`, phase: 'filming', error: null };
    ad.job = job;
    runReshoot(ad, job, call);
    return later({ ad });
  },
  shoot: (id) => {
    const ad = find(id);
    const bad = notStudio(ad);
    if (bad) return bad;
    if (['shot', 'finishing', 'finished'].includes(ad.stage)) return fail(409, 'already_shot', 'This advert has been filmed. Make a new take of a scene instead.');
    if (running(ad)) return fail(409, 'busy', 'Something is being made for this advert. Wait for it, or stop it.');
    const est = reckon(ad);
    if (!est.can_shoot) return fail(409, 'not_ready', 'Not everything is ready to film yet.', { blockers: est.blockers });
    const needed = creditsFor(ad);
    if (needed > settings.credits) {
      const short = needed - settings.credits;
      return fail(402, 'insufficient_credits', `You need ${short} more credits to film this advert.`,
        { needed, available: settings.credits, short_by: short, title: 'Top up to film', message: `Filming needs ${needed} credits. You have ${settings.credits}.`, action: 'top_up' });
    }
    ad.stage = 'shooting'; ad.locked = true; ad.look_locked = true;
    const job = { id: 90000 + (++jobN), kind: 'shoot', status: 'processing', progress: 0, message: `Filming scene ${ad.scenes[0].n} (1 of ${ad.scenes.length})`, phase: 'filming', error: null };
    ad.job = job;
    ad.scenes.forEach((sc, i) => { sc.clip = { status: i === 0 ? 'filming' : 'waiting', url: null, reason: null }; });
    reckon(ad);
    runShoot(ad, job);
    return later({ ad });
  },
};

let ADS = [...sampleAds(), ...sampleOlder()];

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
  // The adverts being made right now (the app-wide bar), shaped as GET /api/ads/running answers.
  running: () => {
    const now = [...ADS].filter((a) => a.studio !== false && a.job && ['queued', 'processing'].includes(a.job.status))
      .sort((x, y) => Date.parse(y.updated_at) - Date.parse(x.updated_at)).slice(0, 10)
      .map((a) => {
        const clips = (a.scenes || []).map((s) => s.clip && s.clip.status).filter(Boolean);
        const filming = ['shoot', 'reshoot'].includes(a.job.kind) && clips.length;
        return { id: a.id, title: a.title, stage: a.stage, ratio: a.ratio, look: a.look,
                 thumbnail_url: card(a).thumbnail_url || null,
                 job: { id: a.job.id, kind: a.job.kind, status: a.job.status, progress: a.job.progress, message: a.job.message, phase: a.job.phase || null },
                 scenes: filming ? { done: clips.filter((c) => c === 'ready').length, total: clips.length } : null };
      });
    return later({ ads: now, poll_ms: now.length ? 5000 : 20000 });
  },
  get: (id) => { const ad = find(id); if (!ad) return fail(404, 'not_found', 'That advert could not be found.'); if (ad.studio !== false && ad.scenes.length) reckon(ad); return later({ ad }); },
  create: (body = {}) => {
    const door = ['idea', 'story', 'picture'].includes(body.door) ? body.door : 'picture';
    const ad = base({
      id: nextId++, door, title: body.title || 'New advert', stage: 'talk', updated_at: new Date().toISOString(),
      length: body.length || AVAILABLE.default_length, ratio: body.ratio || '9:16', look: body.look || 'photoreal',
      script: door === 'story' ? String(body.script || '') : '',
      idea: door === 'idea' ? ideaOf({ brief: {}, lenses: { keys: [], custom: '' }, concepts: [], chosen: null }) : null,
    });
    ad.film_seconds = ad.length - ad.end_card_seconds;
    const kit = listKits().find((k) => k.is_default);   // a new advert copies the default kit
    if (kit) copyKit(ad, kit);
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
    if ('length' in body) { ad.film_seconds = ad.length - ad.end_card_seconds; if (ad.scenes.length) { timeByStyle(ad); reckon(ad); } }
    ad.updated_at = new Date().toISOString();
    return later({ ad });
  },
  remove: (id) => {
    const gone = find(id);
    if (!gone) return fail(404, 'not_found', 'That advert could not be found.');
    // as ads/routes.py ads_delete: refused while anything is being made for it
    if (gone.job && ['queued', 'processing'].includes(gone.job.status)) {
      return fail(409, 'busy', 'Something is being made for this advert. Stop it, or wait for it to finish, then delete it.');
    }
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
    } else if (job.kind === 'reshoot') {
      ad.job = { ...job, status: 'stopped', message: 'The new take was stopped. The take before is kept, and it wasn’t counted.' };
      ad.scenes.forEach((sc) => { if (sc.clip.status === 'filming') sc.clip = { ...sc.clip, status: 'ready', url: sc.clip.before }; });
    } else if (job.kind === 'finish') {
      ad.job = { ...job, status: 'stopped', message: 'Finishing was stopped. The versions made before are kept.' };
      ad.stage = ad.outputs.advert_url ? 'finished' : 'shot';
    } else {
      ad.job = { ...job, status: 'stopped', message: 'Stopped. What was already made is kept.' };
      (ad.scenes || []).forEach((sc) => { if (sc.picture.status === 'drawing') sc.picture.status = sc.picture.url ? 'ready' : 'waiting'; });
      if (ad.stage === 'drawing') ad.stage = ad.scenes.some((sc) => sc.picture.url) ? 'scene_review' : 'scenes_planned';
      reckon(ad);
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
  ...talkRoutes,
  ...castRoutes,
  ...ideaRoutes,
  ...boardRoutes,
  ...finishRoutes,
  ...brandRoutes,
  notYet: () => fail(409, 'not_ready', 'This part isn’t in the sample adverts yet.'),
};

export function call(name, ...args) {
  const route = routes[name] || routes.notYet;
  return route(...args);
}
