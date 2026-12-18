// src/components/Ads/adsApi.js
// Every route of the Ads API contract v1 (claude/ADS_API_CONTRACT_v1_2026-12-14), on the app's
// shared axios instance, so the CSRF header (av_csrf → X-CSRF-Token), the cookie credentials and
// the one-time token refresh all apply, as for films (filmApi.js). The chat streams NDJSON, which
// axios can't hand back in the browser, so adsChatStream() is a raw fetch with the CSRF header
// taken from the cookie by hand: the filmMessageStream pattern.
//
// ADS_FIXTURES_ON (development on localhost only, adsConfig.js): every call answers from
// adsFixtures.js (loaded only then) and never reaches the server. A route the samples don't cover
// yet answers like a route that isn't live: 409 not_ready.
//
// Written against the contract as of 15 Dec (backend step 7c and step 8). Where a server from
// before step 7c leaves a new field out (next_cursor, door_media, look_labels, preview_url,
// save_url, a word's key), the screens fall back without it.
//
// Calls that change an advert answer { ad } (the whole advert), or 202 { ad, job } when they start
// a job. Errors are axios errors; adsError(e) turns them into one plain sentence.

import api from '../../api';
import environment from '../../config/environment';
import { ADS_FIXTURES_ON } from './adsConfig';

const LLM_TIMEOUT = 125000;    // a model call on the server (the story door's check, the brief, the chat)
const IDEA_TIMEOUT = 250000;   // three concepts or a script: one model call plus a repair or retry
const QUEUE_TIMEOUT = 30000;   // calls that only start a job (202) or save a field

const data = (r) => r.data;
// In a production build this is a constant false, so the bundler leaves the samples file out entirely.
const fx = (name, ...args) => (process.env.NODE_ENV === 'production'
  ? Promise.reject(new Error('The sample adverts are not in a production build.'))
  : import('./adsFixtures').then((F) => F.call(name, ...args)));
const pick = (live, name, ...args) => (ADS_FIXTURES_ON ? fx(name, ...args) : live());

// ── 1. feature and lists ──
export const adsAvailable = () => pick(() => api.get('/ads/available').then(data), 'available');
// One page of the list, newest first: { ads: [AdCard], next_cursor, has_more }. Pass the last
// answer's next_cursor exactly as it came. Without limit: the whole list (up to 200).
// The adverts being made right now, for the app-wide bar: { ads: [Running], poll_ms } (17 Dec 2026).
export const adsRunning = () => pick(() => api.get('/ads/running').then(data), 'running');
export const adsList = ({ limit, cursor } = {}) => {
  const params = {};
  if (limit) params.limit = limit;
  if (cursor) params.cursor = cursor;
  return pick(() => api.get('/ads', { params }).then(data), 'list', params);
};

// ── 2. one advert ──
// body: { door: 'idea'|'story'|'picture', title?, length?, ratio?, look?, script?, brand_kit_id? }
// (script: story door only; brand_kit_id left out = the account's default kit, null = no kit)
export const adsCreate = (body) => pick(() => api.post('/ads', body, { timeout: LLM_TIMEOUT }).then(data), 'create', body);
export const adsGet = (id) => pick(() => api.get(`/ads/${id}`).then(data), 'get', id);
// any of { title, length, ratio, look }; 409 locked once shooting has begun
export const adsPatch = (id, body) => pick(() => api.patch(`/ads/${id}`, body, { timeout: QUEUE_TIMEOUT }).then(data), 'patch', id, body);
export const adsDelete = (id) => pick(() => api.delete(`/ads/${id}`, { timeout: QUEUE_TIMEOUT }).then(() => true), 'remove', id);

// ── 3. uploads (multipart; the user's own rights confirmed) ──
// role: product | logo | place | brand | reference. Left out (the chat's (+), attach contract
// section 1) the picture is sent with no role and from=chat: Gemini looks at it and the role is
// "auto" until it is checked. 409 too_many only for the 12 product, logo, place and brand pictures.
export const adsUpload = (id, file, role, { from } = {}) => {
  const form = new FormData();
  form.append('file', file);
  if (role) form.append('role', role);
  form.append('rights', '1');
  if (from) form.append('from', from);
  return pick(() => api.post(`/ads/${id}/uploads`, form,
    { timeout: LLM_TIMEOUT, headers: { 'Content-Type': 'multipart/form-data' } }).then(data), 'upload', id, file, role, { from });
};
// A picture's role (attach contract section 2): 200 { ad } at once, or 202 { ad } when it is
// checked again first (made the logo, or a picture with people made a product, place or brand).
// 400 bad_role; 409 busy, too_many, locked.
export const adsPatchUpload = (id, uid, role) => pick(() => api.patch(`/ads/${id}/uploads/${uid}`, { role }, { timeout: QUEUE_TIMEOUT }).then(data), 'uploadPatch', id, uid, role);
export const adsDeleteUpload = (id, uid) => pick(() => api.delete(`/ads/${id}/uploads/${uid}`, { timeout: QUEUE_TIMEOUT }).then(data), 'uploadDelete', id, uid);
// check a failed or refused picture again → 202 { ad }
export const adsCheckUpload = (id, uid) => pick(() => api.post(`/ads/${id}/uploads/${uid}/check`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'uploadCheck', id, uid);
// "animate my picture": one of the user's checked pictures becomes scene n's picture
// A picture of the user's onto scene n (drop contract, 17 Dec): mode "insert" puts it into the drawn
// picture (a Nano edit, 202, a draw job), "replace" uses it as the whole picture. where (the user's
// words) and as (screen|product|thing|logo|character|look) only go with insert. No mode: the server chooses.
export const adsSceneFromUpload = (id, n, uploadId, opts = {}) => pick(() => api.post(
  `/ads/${id}/scenes/${n}/picture`,
  { upload_id: uploadId, ...(opts.mode ? { mode: opts.mode } : {}), ...(opts.where ? { where: opts.where } : {}),
    ...(opts.as ? { as: opts.as } : {}) },
  { timeout: QUEUE_TIMEOUT }).then(data), 'scenePicture', id, n, uploadId, opts);

// ── 3b. documents from the chat's (+) (attach contract section 3) ──
// multipart file → 201 { attachment, ad }, attachment.status "checking"; the advert is polled
// until it is ready, refused or failed. 400 bad_type, is_picture (send it as a picture instead),
// bad_file; 413 too_large; 409 too_many; 502 storage_failed.
export const adsAttach = (id, file) => {
  const form = new FormData();
  form.append('file', file);
  return pick(() => api.post(`/ads/${id}/attachments`, form,
    { timeout: LLM_TIMEOUT, headers: { 'Content-Type': 'multipart/form-data' } }).then(data), 'attach', id, file);
};
// → { attachment, text } (the whole text read); 409 not_ready until it is ready
export const adsGetAttachment = (id, aid) => pick(() => api.get(`/ads/${id}/attachments/${aid}`, { timeout: QUEUE_TIMEOUT }).then(data), 'attachmentGet', id, aid);
export const adsCheckAttachment = (id, aid) => pick(() => api.post(`/ads/${id}/attachments/${aid}/check`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'attachmentCheck', id, aid);
export const adsDeleteAttachment = (id, aid) => pick(() => api.delete(`/ads/${id}/attachments/${aid}`, { timeout: QUEUE_TIMEOUT }).then(data), 'attachmentDelete', id, aid);

// ── 4. the idea door: the Ad room (same bodies as the old /api/film/projects/<id>/ad/… routes) ──
// ── 4. the idea door: the Ad room (bodies as the old /api/film/projects/<id>/ad/… routes). Each
// answers { ad }; the idea's state is ad.idea { brief, questions, lenses, concepts, chosen, locked,
// stage (brief | lenses | concepts | script), missing, notices }. 409 wrong_door on another door.
export const adsLenses = () => pick(() => api.get('/ads/lenses').then(data), 'lenses');   // { groups: [{ key, label, lenses: [{ key, label, hint }] }], max }
// any brief fields: { kind, what, audience, one_thing, name, offer, cta, url, tone, cast, must_say[], must_not_say[], markets[] }
export const adsSaveBrief = (id, brief) => pick(() => api.put(`/ads/${id}/brief`, { brief }, { timeout: QUEUE_TIMEOUT }).then(data), 'brief', id, brief);
// a few words → the empty brief fields are filled (never prices or claims it wasn't told)
export const adsBriefAssist = (id, text) => pick(() => api.post(`/ads/${id}/brief/assist`, { text }, { timeout: LLM_TIMEOUT }).then(data), 'briefAssist', id, text);
export const adsSaveLenses = (id, { keys = [], custom = '' } = {}) => pick(() => api.put(`/ads/${id}/lenses`, { keys, custom }, { timeout: QUEUE_TIMEOUT }).then(data), 'saveLenses', id, { keys, custom });
// three ideas; { replace: i } redoes one; { note } steers. 409 brief_incomplete with `missing`.
// own_idea (18 Dec): the user's own idea to pitch from; "" drops it and pitches fresh ideas.
export const adsConcepts = (id, { note, replace, own_idea: ownIdea } = {}) => pick(() => api.post(`/ads/${id}/concepts`,
  { ...(note ? { note } : {}), ...(Number.isInteger(replace) ? { replace } : {}), ...(typeof ownIdea === 'string' ? { own_idea: ownIdea } : {}) },
  { timeout: IDEA_TIMEOUT }).then(data), 'concepts', id, { note, replace, ...(typeof ownIdea === 'string' ? { own_idea: ownIdea } : {}) });
// choosing an idea fixes the length and frame for good
export const adsChoose = (id, index) => pick(() => api.post(`/ads/${id}/choose`, { index }, { timeout: QUEUE_TIMEOUT }).then(data), 'choose', id, index);
// → { ad, commentary }; the script lands in ad.script and is kept as two chat turns. 409 no_concept.
export const adsWriteScript = (id, note) => pick(() => api.post(`/ads/${id}/script`, note ? { note } : {}, { timeout: IDEA_TIMEOUT }).then(data), 'writeScript', id, note);

// ── 5. the chat ──
export const adsChatHistory = (id) => pick(() => api.get(`/ads/${id}/chat`).then(data), 'chat', id);   // { messages, suggestions }

// NDJSON arrives in chunks that can cut a line in two: keep the unfinished end for the next chunk.
// → { events: [parsed lines], rest: 'the unfinished end' }. A line that isn't JSON is skipped.
export function ndjsonChunk(rest, chunk) {
  const lines = (rest + chunk).split('\n');
  const tail = lines.pop();
  const events = [];
  lines.forEach((line) => {
    const t = line.trim();
    if (!t) return;
    try { events.push(JSON.parse(t)); } catch (_) { /* not a line we can read */ }
  });
  return { events, rest: tail };
}

// One chat turn (contract section 5). Calls onEvent once per line, in order:
//   ad · provider_start · token · cards · told · error · done
// Resolves when the stream ends; { stopped: true } if `signal` aborted it (nothing is saved then:
// the server saves a turn only when it completes). Errors before the stream starts (400
// bad_message, 404, 409 read_only) reject with the axios shape, so adsError() reads them.
// attachments: up to 10 ids of this advert's checked pictures (u_…) and read documents (a_…)
// (attach contract section 4); the message may then be empty. 409 not_ready while one is checking.
export const adsChatStream = async (id, message, aboutScene = null, { onEvent = () => {}, signal, attachments = [] } = {}) => {
  const about = Number.isInteger(aboutScene) && aboutScene > 0 ? aboutScene : null;
  const ids = (attachments || []).filter(Boolean);
  if (ADS_FIXTURES_ON) return fx('chatStream', id, message, about, { onEvent, signal, attachments: ids });
  const csrf = document.cookie.match(/(?:^|;\s*)av_csrf=([^;]+)/)?.[1] || '';
  let response;
  try {
    response = await fetch(`${environment.API_BASE_URL}/api/ads/${id}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': decodeURIComponent(csrf) },
      credentials: 'include',
      body: JSON.stringify({ message, about_scene: about, ...(ids.length ? { attachments: ids } : {}) }),
      signal,
    });
  } catch (e) {
    if (e && e.name === 'AbortError') return { stopped: true };
    throw e;
  }
  if (!response.ok) {
    let body = {};
    try { body = await response.json(); } catch (_) { /* not JSON */ }
    const err = new Error(`HTTP ${response.status}`);
    err.response = { status: response.status, data: body };   // the axios shape, so adsError() reads it
    throw err;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const got = ndjsonChunk(rest, decoder.decode(value, { stream: true }));
      rest = got.rest;
      got.events.forEach(onEvent);
    }
    ndjsonChunk(rest, '\n').events.forEach(onEvent);
  } catch (e) {
    if (e && e.name === 'AbortError') return { stopped: true };
    throw e;
  }
  return { stopped: false };
};
// → { ad } (a picture card answers 202 { ad }: a drawing job has started)
export const adsApplyCard = (id, cardId) => pick(() => api.post(`/ads/${id}/cards/${cardId}/apply`, null, { timeout: LLM_TIMEOUT }).then(data), 'cardApply', id, cardId);
export const adsDismissCard = (id, cardId) => pick(() => api.post(`/ads/${id}/cards/${cardId}/dismiss`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'cardDismiss', id, cardId);

// ── 6. script, cast, people, words ──
export const adsSaveScript = (id, script) => pick(() => api.put(`/ads/${id}/script`, { script }, { timeout: LLM_TIMEOUT }).then(data), 'saveScript', id, script);
// Who speaks (contract section 6). Every route answers { ad }; 409 locked once filming has begun.
// person: { name, role?: 'character'|'narrator', seen_as?, look?, voice? } → 201; 409 exists, 400 bad_name
export const adsAddCast = (id, person) => pick(() => api.post(`/ads/${id}/cast`, person, { timeout: QUEUE_TIMEOUT }).then(data), 'castAdd', id, person);
// any of { seen_as, look, voice } (+ name for an added character); 409 in_script, narrator_unseen; 400 bad_seen_as
export const adsPatchCast = (id, key, body) => pick(() => api.patch(`/ads/${id}/cast/${encodeURIComponent(key)}`, body, { timeout: QUEUE_TIMEOUT }).then(data), 'castPatch', id, key, body);
// 409 has_lines while they speak
export const adsDeleteCast = (id, key) => pick(() => api.delete(`/ads/${id}/cast/${encodeURIComponent(key)}`, { timeout: QUEUE_TIMEOUT }).then(data), 'castDelete', id, key);
// mode: none | hands | behind | full — sets seen_as for everyone not set by hand
export const adsSetPeople = (id, mode) => pick(() => api.put(`/ads/${id}/people`, { mode }, { timeout: QUEUE_TIMEOUT }).then(data), 'people', id, mode);
// a word is patched by its stable key (backend question 2); a server from before step 7c has no
// keys, and then its position is sent instead
// where: holds | label_shot | screen_shot | end_card. 422 refused when small print is put in the film.
export const adsPatchWord = (id, keyOrIndex, where) => pick(() => api.patch(`/ads/${id}/words/${encodeURIComponent(keyOrIndex)}`, { where }, { timeout: QUEUE_TIMEOUT }).then(data), 'wordPatch', id, keyOrIndex, where);
export const adsAddWord = (id, text, where) => pick(() => api.post(`/ads/${id}/words`, { text, where }, { timeout: QUEUE_TIMEOUT }).then(data), 'wordAdd', id, text, where);

// ── 7. scenes ──
// free; → { ad, told } with stage scenes_planned. 409 not_ready when the words aren't set out as scenes yet.
export const adsPlanScenes = (id) => pick(() => api.post(`/ads/${id}/scenes/plan`, null, { timeout: LLM_TIMEOUT }).then(data), 'plan', id);
// ── 7. the scene board. Drawing is free. Every route answers { ad } (draw, fix and redraw: 202, a
// drawing job; poll every second). 409: locked once filming has begun; busy while drawing; stale
// when the script changed (plan again); not_ready (no picture yet); nothing_to_draw; nothing_to_undo.
// scenes: [n, …] to draw only those; left out, every scene without a picture.
export const adsDrawScenes = (id, scenes) => pick(() => api.post(`/ads/${id}/scenes/draw`, Array.isArray(scenes) && scenes.length ? { scenes } : null, { timeout: QUEUE_TIMEOUT }).then(data), 'draw', id, scenes);
export const adsApproveScene = (id, n) => pick(() => api.post(`/ads/${id}/scenes/${n}/approve`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'approve', id, n);
export const adsUnapproveScene = (id, n) => pick(() => api.post(`/ads/${id}/scenes/${n}/unapprove`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'unapprove', id, n);
// an edit of the scene's own picture that changes only what the note says; 400 bad_note
// which: "end" works on the scene's end picture (start and end pictures, 18 Dec): 409 no_end when it has none of its own.
const whichOf = (opts) => (opts && opts.which === 'end' ? { which: 'end' } : {});
export const adsFixScene = (id, n, note, opts = {}) => pick(() => api.post(`/ads/${id}/scenes/${n}/fix`, { note, ...whichOf(opts) }, { timeout: QUEUE_TIMEOUT }).then(data), 'fix', id, n, note, whichOf(opts));
export const adsRedrawScene = (id, n, note, opts = {}) => pick(() => api.post(`/ads/${id}/scenes/${n}/redraw`, { ...(note ? { note } : {}), ...whichOf(opts) }, { timeout: QUEUE_TIMEOUT }).then(data), 'redraw', id, n, note, whichOf(opts));
// How a moment ends, in words (200; draws nothing). "" clears it. 409 no_ends in fast or a photoreal
// Seedance advert; 400 bad_end for a label or screen shot.
export const adsSceneEnd = (id, n, end) => pick(() => api.patch(`/ads/${id}/scenes/${n}/end`, { end }, { timeout: QUEUE_TIMEOUT }).then(data), 'sceneEnd', id, n, end);
export const adsUndoScene = (id, n) => pick(() => api.post(`/ads/${id}/scenes/${n}/undo`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'undo', id, n);
// Change what happens in a scene (scene-change contract, 17 Dec): 200 with the advert; 400 bad_action when empty;
// at most 600 characters. On a filmed advert it marks scene.clip.changed (film a new take to see it).
export const adsSceneAction = (id, n, action) => pick(() => api.patch(`/ads/${id}/scenes/${n}/action`, { action }, { timeout: QUEUE_TIMEOUT }).then(data), 'sceneAction', id, n, action);
// { estimate } with credits filled in (elsewhere `credits` is null)
// Cut style and shot timing (ADS_CUTS_CONTRACT_2026-12-16, section 2). Each answers { ad }, with
// the other shots already re-timed. Timing may change while pictures are drawn.
export const adsCutStyle = (id, style) => pick(() => api.put(`/ads/${id}/cut-style`, { style }, { timeout: QUEUE_TIMEOUT }).then(data), 'cutStyle', id, style);
export const adsSceneTiming = (id, n, { seconds, join } = {}) => {
  const body = {};
  if (seconds != null) body.seconds = seconds;
  if (join != null) body.join = join;
  return pick(() => api.patch(`/ads/${id}/scenes/${n}`, body, { timeout: QUEUE_TIMEOUT }).then(data), 'sceneTiming', id, n, body);
};
export const adsRetime = (id) => pick(() => api.post(`/ads/${id}/scenes/retime`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'retime', id);

export const adsEstimate = (id) => pick(() => api.get(`/ads/${id}/estimate`).then(data), 'estimate', id);

// ── 8–9. shoot, and a new take of one scene ──
// A new take (202 { ad }, job reshoot) films again the whole call that holds scene n, with the
// same pictures; free; reshoots_left counts down. 409 people_new (the 24 hours to keep the people
// have passed): ask, then send again with confirm_new_people. Also 409 not_shot, busy, too_many.
// → 202 { ad } (job shoot). 409 not_ready with `blockers`, ads_render_off, busy, already_shot;
// 402 insufficient_credits (nothing held or sent); 503 credits_unavailable or queue_failed.
export const adsShoot = (id) => pick(() => api.post(`/ads/${id}/shoot`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'shoot', id);
export const adsReshoot = (id, n, confirmNewPeople = false) => pick(() => api.post(`/ads/${id}/scenes/${n}/reshoot`,
  confirmNewPeople ? { confirm_new_people: true } : {}, { timeout: QUEUE_TIMEOUT }).then(data), 'reshoot', id, n, confirmNewPeople);

// ── 12. Stop: whatever is being made (backend question 4). Filming stops after the clip being filmed
// now (job stays processing with "Stopping after the clip being filmed now." until then); drawing,
// a new take and a finish stop at once. 409 nothing_running when nothing is being made.
export const adsCancelJob = (id) => pick(() => api.post(`/ads/${id}/job/cancel`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'cancel', id);

// ── 11. brand kits: saved on the account (20 at most, one the default). A new advert copies the
// default kit when it is made; from then on its copy is its own, so changing a kit never touches
// adverts already made. 503 brand_kits_unavailable until the server's table is made.
export const adsBrandKits = () => pick(() => api.get('/ads/brand-kits').then(data), 'kits');               // { kits, max }
// body: { name, from_ad?, is_default?, …any field PATCH takes } → 201 { kit }; 409 too_many past the max
export const adsCreateKit = (body) => pick(() => api.post('/ads/brand-kits', body, { timeout: QUEUE_TIMEOUT }).then(data), 'kitCreate', body);
export const adsGetKit = (kid) => pick(() => api.get(`/ads/brand-kits/${kid}`).then(data), 'kitGet', kid);
// any of { name, brand_color, accent_color (null clears), words {offer, cta, url}, finish {end_card,
// ai_label, captions, show_name}, narrator_voice, branding, product_id, is_default: true } → { kit }
export const adsPatchKit = (kid, body) => pick(() => api.patch(`/ads/brand-kits/${kid}`, body, { timeout: QUEUE_TIMEOUT }).then(data), 'kitPatch', kid, body);
export const adsDeleteKit = (kid) => pick(() => api.delete(`/ads/brand-kits/${kid}`, { timeout: QUEUE_TIMEOUT }).then(data), 'kitDelete', kid);
// PNG, JPEG or WebP, 5 MB at most, the user's own (rights=1) → { kit }
export const adsKitLogo = (kid, file) => {
  const form = new FormData();
  form.append('logo', file);
  form.append('rights', '1');
  return pick(() => api.post(`/ads/brand-kits/${kid}/logo`, form, { timeout: LLM_TIMEOUT, headers: { 'Content-Type': 'multipart/form-data' } }).then(data), 'kitLogo', kid, file);
};
export const adsDeleteKitLogo = (kid) => pick(() => api.delete(`/ads/brand-kits/${kid}/logo`, { timeout: QUEUE_TIMEOUT }).then(data), 'kitLogoDelete', kid);
// Keep a picture from an advert: { ad_id, source: 'product'|'scene'|'upload', n? (scene number or
// upload id), role?: 'product'|'place', name? } → 201 { kit, picture_id }. 24 pictures at most.
export const adsAddKitPicture = (kid, body) => pick(() => api.post(`/ads/brand-kits/${kid}/pictures`, body, { timeout: LLM_TIMEOUT }).then(data), 'kitPicture', kid, body);
// A kit's own photo (contract section 11, "A kit's own photos"; step 8b): multipart file, role
// (product | place), rights=1, name? → 201 { kit, picture_id }. Checked as an advert's upload is:
// the new picture is in kit.pictures with status "checking"; poll the kit every second until it is
// ready, painted (people repainted, with a note), refused or failed. PNG, JPEG or WebP, 10 MB at most.
export const adsKitUpload = (kid, file, role, name) => {
  const form = new FormData();
  form.append('file', file);
  form.append('role', role);
  form.append('rights', '1');
  if (name) form.append('name', name);
  return pick(() => api.post(`/ads/brand-kits/${kid}/uploads`, form,
    { timeout: LLM_TIMEOUT, headers: { 'Content-Type': 'multipart/form-data' } }).then(data), 'kitUpload', kid, file, role, name);
};
// Check a failed or refused kit photo again → 202 { kit }.
export const adsCheckKitPicture = (kid, pid) => pick(() => api.post(`/ads/brand-kits/${kid}/pictures/${pid}/check`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'kitPictureCheck', kid, pid);
export const adsRenameKitPicture = (kid, pid, name) => pick(() => api.patch(`/ads/brand-kits/${kid}/pictures/${pid}`, { name }, { timeout: QUEUE_TIMEOUT }).then(data), 'kitPictureRename', kid, pid, name);
export const adsDeleteKitPicture = (kid, pid) => pick(() => api.delete(`/ads/brand-kits/${kid}/pictures/${pid}`, { timeout: QUEUE_TIMEOUT }).then(data), 'kitPictureDelete', kid, pid);

// ── 11. this advert's brand kit: copy a kit in (kit_id) or leave it (null) → { ad, told } ──
// Copying replaces the advert's end card name, words, colour and choices, its logo, the narrator's
// voice (when the script gives none), THE product picture, the places and the branding. Leaving
// keeps those values as the advert's own. 409 locked once filming has begun.
export const adsSetBrand = (id, kitId) => pick(() => api.put(`/ads/${id}/brand`, { kit_id: kitId }, { timeout: QUEUE_TIMEOUT }).then(data), 'setBrand', id, kitId);

// ── 10. finish and package (free; can be run again at will) ──
// PUT finish: any of { end_card, ai_label, captions, show_name, brand_color, brand: { name, offer,
// cta, url } } → { ad }; allowed at any time. 400 bad_end_card, bad_ai_label, bad_captions,
// bad_show_name, bad_color, bad_words. PUT package { cut_6s?, other_shape? } → { ad }; 400
// bad_package. The advert's own logo (POST, rights=1; DELETE → initials). finish/run → 202
// { ad } (job finish); 409 not_shot, busy; 503 queue_failed.
export const adsSaveFinish = (id, choices) => pick(() => api.put(`/ads/${id}/finish`, choices, { timeout: QUEUE_TIMEOUT }).then(data), 'saveFinish', id, choices);
export const adsSavePackage = (id, choices) => pick(() => api.put(`/ads/${id}/package`, choices, { timeout: QUEUE_TIMEOUT }).then(data), 'savePackage', id, choices);   // { cut_6s?, other_shape? }
export const adsSaveLogo = (id, file) => {
  const form = new FormData();
  form.append('logo', file);
  form.append('rights', '1');
  return pick(() => api.post(`/ads/${id}/logo`, form, { timeout: LLM_TIMEOUT, headers: { 'Content-Type': 'multipart/form-data' } }).then(data), 'saveLogo', id, file);
};
export const adsDeleteLogo = (id) => pick(() => api.delete(`/ads/${id}/logo`, { timeout: QUEUE_TIMEOUT }).then(data), 'deleteLogo', id);
export const adsRunFinish = (id) => pick(() => api.post(`/ads/${id}/finish/run`, null, { timeout: QUEUE_TIMEOUT }).then(data), 'runFinish', id);
// Downloads (backend question 9). version: advert | cut_6s | other_shape | film.
// adsDownload → { url, filename, save_url }: url is the public CDN file (play or link it);
// save_url is a signed link, valid for an hour, that saves the file under filename.
export const adsDownload = (id, version) => pick(() => api.get(`/ads/${id}/download`, { params: { version } }).then(data), 'download', id, version);
// Save one version: open save_url directly (no fetch, no blob). A server from before step 7c gives
// no save_url, and then the file itself is opened. `open` is for tests.
export async function adsSaveFile(id, version, open = (u) => window.location.assign(u)) {
  const r = await adsDownload(id, version);
  const target = (r && (r.save_url || r.url)) || null;
  if (target) open(target);
  return r;
}
// A plain link that saves the file: the API redirects to save_url (a top-level link carries the cookie).
export const adsDownloadLink = (id, version) => `${environment.API_BASE_URL}/api/ads/${id}/download?version=${encodeURIComponent(version)}&go=1`;

// ── errors in plain words ──
const BY_CODE = {
  not_found: 'That advert could not be found.',
  locked: 'The length, frame and look are fixed once shooting has begun.',
  not_ready: 'That part isn’t ready yet.',
  ads_render_off: 'Making adverts is switched off for now. Please try again later.',
  insufficient_credits: 'You need more credits for this.',
  people_new: 'This scene’s people will look different now: the 24 hours to keep them have passed.',
  nothing_running: 'Nothing is being made just now.',
  busy: 'Something is being made for this advert. Wait for it to finish, or stop it.',
  refused: 'That can’t be made as asked.',
  bad_message: 'Write a message of up to 4,000 characters.',
  brief_incomplete: 'The brief needs what you’re advertising, who it’s for and the one thing to remember first.',
  no_concept: 'Choose an idea first.',
  wrong_door: 'This step is for adverts started from an idea.',
  stale: 'The script changed since the scenes were planned. Plan them again first.',
  not_shot: 'Film the advert first.',
  bad_end_card: 'That isn’t one of the end card styles.',
  bad_ai_label: 'That isn’t one of the AI label choices.',
  bad_words: 'One of the end card’s words is too long.',
  bad_package: 'That isn’t a version the advert can come in.',
  bad_version: 'That version isn’t one of the advert’s.',
  nothing_to_draw: 'Every scene already has its picture.',
  nothing_to_undo: 'There’s no earlier picture to go back to.',
  bad_note: 'Say what should change.',
  already_shot: 'This advert has been filmed. Make a new take of a scene instead.',
  credits_unavailable: 'Your credits couldn’t be checked just now, so nothing was started. Please try again.',
  queue_failed: 'That couldn’t be started just now. Please try again.',
  model_failed: 'The writer didn’t answer this time. Please try again.',
  read_only: 'This advert was made in the old Ad setup, so it can only be watched.',
  card_used: 'That change was already used or put aside.',
  exists: 'Someone of that name is already in the cast.',
  has_lines: 'They still have lines. Take the lines out of the script first, or ask the assistant.',
  in_script: 'Their name comes from the script. Change it in the script or ask the assistant, so their lines follow.',
  narrator_unseen: 'The narrator is heard, never seen.',
  bad_seen_as: 'That isn’t one of the ways to be seen.',
  bad_where: 'That isn’t one of the places a word can go.',
  too_many: 'That’s the most there can be.',
  brand_kits_unavailable: 'Brand kits aren’t ready on the server yet. Adverts still work without one.',
  bad_color: 'That colour isn’t one we can use. Use a colour like #1F3A2E.',
  bad_name: 'Give it a name.',
  rights_required: 'Please confirm the picture is yours to use.',
  bad_image: 'That file isn’t a picture we can use. Use a PNG, JPEG or WebP.',
  too_large: 'That file is too big.',
  bad_type: 'That kind of file can’t be attached. Attach a document (PDF, Word, text, Markdown, RTF, CSV, OpenDocument or Pages) or a picture (PNG, JPEG or WebP).',
  is_picture: 'That file is a picture. Send it as a picture.',
  bad_file: 'That file is empty, or isn’t really the kind of file its name says.',
  bad_role: 'Choose what the picture is: product, place, logo, brand look or idea.',
  storage_failed: 'The file couldn’t be stored just now. Please try again.',
  bad_cut_style: 'That isn’t one of the cut styles: Fast, Story, Flowing or Freeform.',
  bad_seconds: 'A moment can be 1.5 to 15 seconds long, and a label or screen shot 4 to 15.',
  bad_join: 'A shot either cuts or flows on from the one before.',
  cannot_flow: 'Only a moment that follows another moment can flow on from it.',
  bad_timing: 'Say how long the shot should be, or how it joins the one before.',
};
export function adsError(e, fallback = 'Something went wrong. Please try again.') {
  const status = e && e.response && e.response.status;
  const body = (e && e.response && e.response.data) || {};
  if (e && e.code === 'ECONNABORTED') return 'That took longer than expected. It may still be working, so give it a moment.';
  if (typeof body.error === 'string' && body.error.trim() && body.code) return body.error;   // the server's own sentence
  if (body.code && BY_CODE[body.code]) return BY_CODE[body.code];
  if (status === 401 || status === 403) return 'Your session has ended. Please refresh the page and try again.';
  if (status === 404) return BY_CODE.not_found;
  if (status === 429) return 'The service is busy. Try again in a moment.';
  if (/network|timeout/i.test(String(e && e.message))) return 'The connection dropped. Please try again.';
  return fallback;
}

// A 402 (only Shoot gives one) carries { error, code, needed, available, short_by, title, message,
// action: "top_up" } (backend question 5). `error` is our plain sentence, `code` the machine code.
export function adsCreditsBlocked(e) {
  const status = e && e.response && e.response.status;
  const body = (e && e.response && e.response.data) || {};
  if (status !== 402 && body.code !== 'insufficient_credits') return { blocked: false };
  return {
    blocked: true, needed: body.needed, available: body.available, shortBy: body.short_by,
    title: body.title || 'Not enough credits', message: body.message || body.error || BY_CODE.insufficient_credits,
    action: body.action || 'top_up',
  };
}
