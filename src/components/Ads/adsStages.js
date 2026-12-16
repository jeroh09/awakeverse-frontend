// src/components/Ads/adsStages.js
// Pure helpers about where an advert is. No React, no network: easy to test.
//
// One advert has two working places (design notes, 14 Dec):
//   talk   the door's own screen (picture, story or idea) with the assistant
//   board  the scene board: pictures, then shooting (clips arrive on the cards)
//   finish the Finish view of the same advert (end card, package, downloads)
// and a four-step track: 1 Talk · 2 Pictures · 3 Shoot · 4 Finish (5 = all done).

export const TALK = 'talk';
export const BOARD = 'board';
export const FINISH = 'finish';

const ON_BOARD = new Set(['scenes_planned', 'drawing', 'scene_review', 'shooting']);
const ON_FINISH = new Set(['shot', 'finishing', 'finished']);

// Which place an advert opens on: its stage alone (backend question 1). A studio advert is never
// `failed`: when something fails, the stage goes back to where the user should be, and the
// failure is told by `job` (jobTold below). Only old adverts (studio: false) are `failed`, and
// they open to watch only.
export function placeOf(ad) {
  const stage = ad && ad.stage;
  if (ON_BOARD.has(stage)) return BOARD;
  if (ON_FINISH.has(stage)) return FINISH;
  return TALK;
}

// What the advert's job has to tell the user, if anything: a failure (job.error) or a stop
// (job.message says what was paid, or that what was made is kept). → { tone, text } or null.
export function jobTold(ad) {
  const job = ad && ad.job;
  if (!job) return null;
  if (job.status === 'failed') return { tone: 'warn', text: job.error || job.message || 'Something didn’t work this time. Please try again.' };
  if (job.status === 'stopped') return { tone: 'note', text: job.message || 'Stopped. What was already made is kept.' };
  return null;
}

// The step of the track the advert is on now.
export function trackAt(ad) {
  switch (ad && ad.stage) {
    case 'scenes_planned':
    case 'drawing':
    case 'scene_review': return 2;
    case 'shooting': return 3;
    case 'shot':
    case 'finishing': return 4;
    case 'finished': return 5;
    default: return 1;
  }
}

export const STEPS = [
  { key: 'talk', label: 'Talk', tone: 'talk', todo: 'Talk it through first' },
  { key: 'pics', label: 'Pictures', tone: 'pics', todo: 'Opens when you plan the scenes' },
  { key: 'shoot', label: 'Shoot', tone: 'shoot', todo: 'Opens when every picture is approved' },
  { key: 'fin', label: 'Finish', tone: 'fin', todo: 'Opens when every scene is shot' },
];

export const DOOR_LABEL = { idea: 'From an idea', story: 'From a story', picture: 'From a picture' };

const pctOf = (job) => (job && (job.status === 'queued' || job.status === 'processing')
  && typeof job.progress === 'number' ? Math.max(0, Math.min(100, Math.round(job.progress * 100))) : null);

// An advert card's stage in a word, its colour (tone) and, while it works, how far it is.
export function cardStage(card) {
  if (!card) return { label: '', tone: 'talk', progress: null };
  if (card.studio === false) return { label: 'Old advert · watch only', tone: 'old', progress: null };
  const progress = pctOf(card.job);
  if (card.job && card.job.status === 'failed') return { label: 'Needs a look', tone: 'warn', progress: null };
  switch (card.stage) {
    case 'talk': return { label: 'Talking it through', tone: 'talk', progress: null };
    case 'scenes_planned': return { label: 'Scenes planned', tone: 'pics', progress: null };
    case 'drawing': return { label: 'Drawing the pictures', tone: 'pics', progress };
    case 'scene_review': return { label: 'Pictures to approve', tone: 'pics', progress: null };
    case 'shooting': return { label: 'Shooting', tone: 'shoot', progress };
    case 'shot': return { label: 'Ready to finish', tone: 'fin', progress: null };
    case 'finishing': return { label: 'Finishing', tone: 'fin', progress };
    case 'finished': return { label: 'Finished', tone: 'fin', progress: null };
    case 'failed': return { label: 'Needs a look', tone: 'warn', progress: null };
    default: return { label: '', tone: 'talk', progress: null };
  }
}

// "5 minutes ago", "yesterday", "3 Dec". Plain words, local time.
export function ago(iso, now = Date.now()) {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 7) return `${d} days ago`;
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// The words under an advert's title: length, frame and look. The look's name comes from the
// server (available.look_labels, backend question 11), set once when /available answers; these
// are only the fallback.
const LOOK_LABEL = {
  photoreal: 'Photoreal', stylized_real: 'Realistic', anime: 'Anime', cartoon: 'Cartoon', comic_book: 'Comic book',
};
let serverLabels = {};
export function setLookLabels(labels) { serverLabels = labels && typeof labels === 'object' ? { ...labels } : {}; }
export const lookLabel = (look) => serverLabels[look] || LOOK_LABEL[look]
  || String(look || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const ratioLabel = (r) => (r === '16:9' ? 'Landscape 16:9' : r === '9:16' ? 'Vertical 9:16' : String(r || ''));
export function metaOf(ad) {
  if (!ad) return [];
  return [ad.length ? `${ad.length} s` : null, ratioLabel(ad.ratio) || null, ad.look ? lookLabel(ad.look) : null]
    .filter(Boolean);
}

// Once filming has begun, who speaks, the words, the script and the scenes are fixed (contract
// section 8: 409 locked). The assistant's tabs show them read-only then.
export const filmingBegun = (ad) => !!ad && ['shooting', 'shot', 'finishing', 'finished'].includes(ad.stage);

// Filmed: the advert has its film (a new take or a finish may follow).
export const filmed = (ad) => !!ad && ['shot', 'finishing', 'finished'].includes(ad.stage);

// How the scenes are cut into video calls (contract section 8, and the cuts contract of 16 Dec,
// section 5): shots go into calls of at most 15 s and 8 pictures, and a shot is never split. Each
// label or screen shot is a call of its own. A run of shots that flow on from each other
// (join: "flow") stays in one call when it fits, because a call is where one unbroken camera move
// can happen; a chain too long for one call breaks where it must. A new take of a scene films its
// whole call again. → [[n, …], …] in order.
export const CALL_SECONDS = 15;
export const CALL_PICTURES = 8;
export function callsOf(scenes) {
  const calls = [];
  let run = [];
  let secs = 0;
  const close = () => { if (run.length) calls.push(run); run = []; secs = 0; };
  const list = scenes || [];
  // the chains: a moment and the moments that flow on from it
  const chains = [];
  list.forEach((sc) => {
    if (sc.kind === 'label' || sc.kind === 'screen') { chains.push({ still: true, shots: [sc] }); return; }
    const last = chains[chains.length - 1];
    if (sc.join === 'flow' && last && !last.still) last.shots.push(sc);
    else chains.push({ still: false, shots: [sc] });
  });
  const secsOf = (sh) => sh.reduce((t, sc) => t + (Number(sc.seconds) || 0), 0);
  chains.forEach((ch) => {
    if (ch.still) { close(); calls.push([ch.shots[0].n]); return; }
    const s = secsOf(ch.shots);
    // a whole chain that doesn't fit after the shots before it starts a call of its own
    if (run.length && (secs + s > CALL_SECONDS || run.length + ch.shots.length > CALL_PICTURES)
        && s <= CALL_SECONDS && ch.shots.length <= CALL_PICTURES) close();
    ch.shots.forEach((sc) => {
      const one = Number(sc.seconds) || 0;
      if (run.length && (secs + one > CALL_SECONDS || run.length >= CALL_PICTURES)) close();
      run.push(sc.n); secs += one;
    });
  });
  close();
  return calls;
}
export const callWith = (scenes, n) => callsOf(scenes).find((c) => c.includes(n)) || [n];

// "scene 4", "scenes 1–6", "scenes 1, 3 and 4" (a call is always a run, so a range is usual).
export function scenesSaid(list) {
  const ns = [...(list || [])].sort((a, b) => a - b);
  if (ns.length === 1) return `scene ${ns[0]}`;
  const run = ns.every((x, i) => i === 0 || x === ns[i - 1] + 1);
  if (run) return `scenes ${ns[0]}–${ns[ns.length - 1]}`;
  return `scenes ${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`;
}

// ── cut style and shot timing (the cuts contract of 16 Dec) ──
// The four ways an advert can be cut, with the owner's one-line descriptions.
export const CUT_STYLES = [
  { key: 'fast', label: 'Fast', says: 'Short, even shots joined by hard cuts.' },
  { key: 'story', label: 'Story', says: 'Each shot lasts as long as its moment needs, about 2–8 s, and cuts where a moment ends.' },
  { key: 'flowing', label: 'Flowing', says: 'Few, long shots. Where it can, one shot flows into the next as one camera move.' },
  { key: 'freeform', label: 'Freeform', says: 'You set every shot’s length and how it joins the one before.' },
];
export const cutStyleOf = (ad) => (ad && CUT_STYLES.some((c) => c.key === ad.cut_style) ? ad.cut_style : 'fast');
export const cutStyleLabel = (ad) => {
  const c = CUT_STYLES.find((x) => x.key === cutStyleOf(ad));
  return ad && ad.cut_style_chosen === false && c.key === 'fast' ? 'Fast (default)' : c.label;
};
// How long a shot may be (PATCH …/scenes/<n>: 1.5–15 for a moment, 4–15 for a label or screen shot).
export const isStill = (sc) => !!sc && (sc.kind === 'label' || sc.kind === 'screen');
export const secondsRange = (sc) => (isStill(sc) ? [4, 15] : [1.5, 15]);
// Only a moment that follows another moment can flow on (otherwise the server says cannot_flow):
// never the first shot, a label or screen shot, or the shot right after one.
export function canFlow(scenes, i) {
  const list = scenes || [];
  return i > 0 && !!list[i] && !isStill(list[i]) && !isStill(list[i - 1]);
}
// "2.5 s", "8 s": one decimal at most, none when it is whole.
export const secs = (v) => `${Math.round((Number(v) || 0) * 10) / 10} s`;
export const plannedOf = (ad) => {
  const est = (ad && ad.estimate) || {};
  if (typeof est.planned_seconds === 'number') return est.planned_seconds;
  return Math.round(((ad && ad.scenes) || []).reduce((t, sc) => t + (Number(sc.seconds) || 0), 0) * 10) / 10;
};
