// src/components/Film/filmApi.js
// Film endpoints on the SHARED axios instance, so the app's CSRF interceptor
// (av_csrf -> X-CSRF-Token), cookie credentials, and one-time token refresh all
// apply automatically — same pattern as getMyScenarios/createScenario in api.js.
//
// IMPORTANT: the shared axios instance defaults to a 10s timeout, but the
// writers'-room calls run LLM generation server-side and routinely take 15-30s
// (a real render-planning turn can approach the backend's 120s Gemini ceiling).
// So the LLM-bound calls pass an explicit longer per-request timeout. Without it
// axios aborts at 10s and the UI shows a false "hiccup" while the backend is
// still working — the exact failure seen in testing.
//
// Placement: src/components/Film/ importing the instance via '../../api'.

import api from '../../api';
import environment from '../../config/environment';

const LLM_TIMEOUT = 125000;   // just over the backend's 120s Gemini ceiling
const QUEUE_TIMEOUT = 30000;  // POSTs that only enqueue (return 202) — quick, but be generous

// ── writers' room (authoring) ──
export const filmStart    = () =>
  api.post('/film/assistant/start').then(r => r.data);

export const filmMessage  = (session_id, message, target_duration) =>
  api.post('/film/assistant/message',
    { session_id, message, ...(target_duration ? { target_duration } : {}) },
    { timeout: LLM_TIMEOUT }).then(r => r.data);

// Streaming variant of filmMessage — bypasses the shared axios instance (axios
// can't hand back a readable ReadableStream in the browser) exactly the way
// api.js's postDebateMessage does for /debate/:id/message: raw fetch, CSRF
// pulled by hand from the av_csrf cookie, credentials included manually.
// Returns the raw Response so the caller (useFilmAuthoring) reads
// response.body as a stream of NDJSON lines — see film_routes.py's
// /assistant/message docstring for the line shapes.
// about_scene (2026-12-08, ABOUT SCENE): the scene whose picture the user has open — sent BESIDE the
// message, never inside it; the server tells the assistant for this turn only and does not save it.
export const filmMessageStream = async (session_id, message, target_duration, mode, about_scene) => {
  const API_BASE = environment.API_BASE_URL;
  const csrf = document.cookie.match(/(?:^|;\s*)av_csrf=([^;]+)/)?.[1] || '';
  const response = await fetch(`${API_BASE}/api/film/assistant/message`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': decodeURIComponent(csrf),
    },
    credentials: 'include',
    body: JSON.stringify({ session_id, message, ...(target_duration ? { target_duration } : {}),
                           ...(mode ? { mode } : {}),      // 'edit'|'write'; omitted -> server 'auto'
                           ...(Number.isInteger(about_scene) && about_scene > 0 ? { about_scene } : {}) }),
  });

  if (!response.ok) {
    // Mirror axios's error shape closely enough for friendlyError() to still
    // work unmodified: an object with .response.status / .response.data.
    let data = {};
    try { data = await response.json(); } catch (_) {}
    const err = new Error(`HTTP ${response.status}`);
    err.response = { status: response.status, data };
    throw err;
  }
  return response; // caller reads response.body as a stream
};

export const filmFinalize = (session_id) =>
  api.post('/film/assistant/finalize', { session_id }, { timeout: LLM_TIMEOUT }).then(r => r.data);

// ── job (generate + poll + edit) ──
// CAN REVIEW SCENES (2026-12-08). This front end can show a picture-first film's scenes'
// review, and says so on the three requests that send a film to be drawn: generate (the
// one-pass film), approve (the cast review's yes) and finish (a preview → the full film).
// With the server's PF_SCENE_REVIEW_OPT_IN on, a film stops at its scenes only for an app
// that says this; an app that says nothing (the released phone builds) gets its film drawn
// and shot straight through. A server without that switch ignores the field.
// false = the three requests exactly as before.
const CAN_REVIEW_SCENES = true;
const canReview = CAN_REVIEW_SCENES ? { can_review_scenes: true } : null;

export const filmGenerate = ({ script, title, duration_seconds, video_style, aspect_ratio, intro, outro_theme, film_project_id }) =>
  api.post('/film/generate',
    { script, title, duration_seconds, video_style, aspect_ratio, intro, outro_theme, film_project_id, ...(canReview || {}) },
    { timeout: QUEUE_TIMEOUT }).then(r => r.data);

export const filmGetJob   = (jobId) =>
  api.get(`/film/jobs/${jobId}`).then(r => r.data);

export const filmCancel   = (jobId) =>
  api.post(`/film/jobs/${jobId}/cancel`, null, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

export const filmReassemble = (jobId, beats, captions) =>
  api.post(`/film/jobs/${jobId}/reassemble`,
    { beats, ...(captions != null ? { captions } : {}) },
    { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// target_source_index (optional): on a MERGED clip, the atomic shot (one line) to
// re-direct — the backend dissolves the clip and re-renders just that line's shot.
// PICTURE-FIRST (2026-12-07, step 2): `pf` = what a scene of a picture-first film is asked —
// { mode: 'fix' | 'redraw' | 'undo' | 'shoot' | 'reshoot', picture: 'start' | 'end' | a name,
//   shoot: bool }. Each is sent only when given; without `pf` the body is exactly as before.
export const filmRegenerate = (jobId, beat_index, note, edited_text, present, target_source_index, pf) =>
  api.post(`/film/jobs/${jobId}/regenerate`,
    { beat_index, note: note || null, edited_text: edited_text || null,
      ...(target_source_index != null ? { target_source_index } : {}),
      ...(pf && typeof pf.mode === 'string' && pf.mode ? { mode: pf.mode } : {}),
      ...(pf && typeof pf.picture === 'string' && pf.picture ? { picture: pf.picture } : {}),
      ...(pf && typeof pf.shoot === 'boolean' ? { shoot: pf.shoot } : {}),
      // an empty present list is never a valid instruction — it reads as
      // "cast of nobody" downstream (2026-08-21 narrator-wipe); omit unless
      // there are actual names
      ...(Array.isArray(present) && present.length ? { present } : {}) },
    { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// ── plate review (Plan & review lifecycle: plan → awaiting_review → regenerate → approve) ──
// Save an edited script to the project (before render). The render path reads
// film_projects.script and condense_script fits it to the chosen duration.
export const filmSaveScript = (projectId, script) =>
  api.patch(`/film/projects/${projectId}/script`, { script }, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// filmPlan is filmGenerate with review:true — the backend routes it to the PLAN
// phase (director + character plates) and pauses at awaiting_review instead of
// rendering straight through. Same body/timeout as filmGenerate.
export const filmPlan = ({ script, title, duration_seconds, video_style, aspect_ratio, intro, outro_theme, film_project_id }) =>
  api.post('/film/generate',
    { script, title, duration_seconds, video_style, aspect_ratio, intro, outro_theme, film_project_id, review: true },
    { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// Regenerate ONE character's plate from an edited description. SYNCHRONOUS on the
// backend (a live Nano call), so it gets the LLM timeout, not the queue one.
export const filmRegeneratePlate = (jobId, name, description) =>
  api.post(`/film/jobs/${jobId}/plate`, { name, description }, { timeout: LLM_TIMEOUT }).then(r => r.data);

// Approve the reviewed plan → starts the full render (Phase 3). Returns 202; the
// job flips to processing and the normal render poll takes over.
export const filmApproveRender = (jobId) =>
  api.post(`/film/jobs/${jobId}/approve`, canReview, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// ── image-to-film (internal; consent-gated) ──
// Record acceptance of the image-upload agreement. REQUIRED before any upload —
// the consent record is a standing liability cover, independent of Seedance's
// likeness gate (a render passing that gate does not establish the user's right
// to the face). The backend refuses uploads with a 403 { consent_required:true }
// until this is called.
export const filmUploadConsent = () =>
  api.post('/film/upload-consent', null, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// Upload a script file → extract text + sections. The FILE becomes the message
// attachment (chip); the returned text is delivered to the director invisibly.
// A flagged (injection) doc returns text:null — caller must not send it onward.
export const filmUploadAttachment = (file) => {
  const form = new FormData();
  form.append('file', file);
  return api.post('/film/attachment', form,
    { timeout: LLM_TIMEOUT, headers: { 'Content-Type': 'multipart/form-data' } })
    .then(r => r.data);   // { url, filename, file_type, char_count, sections, injection_detected, text }
};

// Upload a raw image file → Spaces, returns { photo_url }. Reuses the existing,
// proven photo-upload endpoint (multipart; JPEG/PNG/WebP, 10MB max). The stylize
// pass re-hosts the result under the film cache, so the storage namespace here is
// immaterial. This is the file→URL step character-upload needs (it takes a URL).
export const filmUploadPhoto = (file) => {
  const form = new FormData();
  form.append('photo', file);
  return api.post('/podcast/photo/upload', form,
    { timeout: LLM_TIMEOUT, headers: { 'Content-Type': 'multipart/form-data' } })
    .then(r => r.data);   // { photo_url }
};

// Replace a reviewable character's plate with a STYLIZED version of an uploaded
// photo (photo already hosted → pass its URL). SYNCHRONOUS stylize on the backend
// → LLM timeout. Consent-gated (see filmUploadConsent).
export const filmUploadCharacterImage = (jobId, name, photo_url) =>
  api.post(`/film/jobs/${jobId}/character-upload`, { name, photo_url }, { timeout: LLM_TIMEOUT }).then(r => r.data);

// ── film projects (the "movie" record: chat + script + render history) ──
// genre (optional, GENRE_ROOM): a key from filmGenres.js — sent only when chosen.
export const filmCreateProject = ({ title, video_style, duration_seconds, aspect_ratio, genre } = {}) =>
  api.post('/film/projects',
    { title, video_style, duration_seconds, aspect_ratio, ...(genre ? { genre } : {}) },
    { timeout: QUEUE_TIMEOUT }).then(r => r.data);

export const filmListProjects = () =>
  api.get('/film/projects').then(r => r.data);

export const filmGetProject = (projectId) =>
  api.get(`/film/projects/${projectId}`).then(r => r.data);

// Promote a completed PREVIEW into the full 720p render. Returns 202
// { status:'processing', job_id, total, poll_url, … }; a 402 carries the same
// { needed, available, short_by, title, message } shape creditsBlocked() reads,
// so the caller shows the top-up card instead of a generic error.
export const filmFinishProject = (projectId) =>
  api.post(`/film/projects/${projectId}/finish`, canReview, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

export const filmDeleteProject = (projectId) =>
  api.delete(`/film/projects/${projectId}`, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// Map an axios error to a user-safe message — never leak a raw 401/500/stack.
export function friendlyError(e, fallback = 'Something went wrong. Please try again.') {
  const status = e && e.response && e.response.status;
  const data = (e && e.response && e.response.data) || {};
  const detail = data.error || (e && e.message) || '';
  if (e && e.code === 'ECONNABORTED')
    return 'That took longer than expected — it may still be working. Give it a moment and try again.';
  // ADVERTISING MODE: ad renders switched off on the server (AD_RENDER) — say so plainly.
  if (status === 409 && data.code === 'ad_render_off' && data.error) return data.error;
  // Shared video budget reached — show the informative hint, not a session error.
  if (status === 403 && /budget/i.test(detail))
    return data.hint || 'You’ve reached your monthly video budget. Upgrade to make more films.';
  if (status === 401 || status === 403 || /csrf|unauthor/i.test(detail))
    return 'Your session expired — please refresh and try again.';
  if (status === 429 || /rate/i.test(detail)) return 'The service is busy — try again in a moment.';
  if (/timeout|network/i.test(String(e && e.message))) return 'Connection hiccup — try that again.';
  return fallback;
}

// ── credits / points ledger ──
// Balance chip + expiry nudge.
export const filmCredits = () =>
  api.get('/credits').then(r => r.data);

// Pre-render cost + affordability, for the confirm UI.
// price('film','180') or price('podcast','default', 13)
export const filmPrice = (content_type, tier, n_beats) =>
  api.get('/credits/price', {
    params: { content_type, tier, ...(n_beats ? { n_beats } : {}) },
  }).then(r => r.data);

// Ledger history — where credits went.
export const filmCreditHistory = (limit = 50) =>
  api.get('/credits/history', { params: { limit } }).then(r => r.data);

// A 402 from a render POST carries { needed, available, short_by, message }.
// Detect it so the UI can show the top-up state instead of a generic error.
export function creditsBlocked(e) {
  const status = e && e.response && e.response.status;
  const data = (e && e.response && e.response.data) || {};
  if (status === 402 || data.error === 'insufficient_credits') {
    return {
      blocked: true,
      needed: data.needed, available: data.available, shortBy: data.short_by,
      title: data.title || 'Not enough credits',
      message: data.message || 'You need more credits to make this.',
    };
  }
  return { blocked: false };
}
// ── Series endpoints — append to src/components/Film/filmApi.js ──────────────
// Same shared `api` axios instance as every other film call, so the CSRF
// interceptor, cookie credentials, and token refresh all apply unchanged. No new
// credit paths: creating a series/episode or promoting/refreshing produces no
// video, so nothing is charged until an episode actually renders (which goes
// through the existing filmGenerate/filmPlan/filmApproveRender flow).

export const filmListSeries = () =>
  api.get('/film/series').then(r => r.data);

export const filmCreateSeries = ({ title, video_style, aspect_ratio, canonical_bible, genre } = {}) =>
  api.post('/film/series',
    { title, video_style, aspect_ratio, canonical_bible, ...(genre ? { genre } : {}) },
    { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// Returns { project_id, session_id, episode_ordinal, ... } — open the workspace
// with (project_id, session_id) exactly like a new standalone film.
// plan_card (optional): the season-plan card (its n) this episode is made from — the
// card joins the writers' room as a guide and links to the new episode.
export const filmCreateEpisode = (seriesId, { title, prior_episode_ids, duration_seconds, plan_card } = {}) =>
  api.post(`/film/series/${seriesId}/episodes`,
    { title, prior_episode_ids, duration_seconds, ...(Number.isInteger(plan_card) ? { plan_card } : {}) },
    { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// ── Season plan (SEASON_PLAN=1; every route 404s while the switch is off) ──────
// GET → { series_id, plan: {threads, cards, size, based_on, …} | null, statuses: [{n, status, project_id}] }
export const filmGetPlan = (seriesId) =>
  api.get(`/film/series/${seriesId}/plan`).then(r => r.data);
// POST → make the plan (one model call), or RE-PLAN with refresh:true (locked cards and
// cards with episodes are kept). premise: one line that turns a skeleton into a story.
export const filmMakePlan = (seriesId, { refresh = false, premise } = {}) =>
  api.post(`/film/series/${seriesId}/plan`,
    { refresh, ...(premise ? { premise } : {}) }, { timeout: LLM_TIMEOUT }).then(r => r.data);
// PUT → save the user's edits (reorder, rewrite, lock, add, remove). The server cleans it.
export const filmSavePlan = (seriesId, plan) =>
  api.put(`/film/series/${seriesId}/plan`, { plan }, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// Promote a finished (Ready) film into a new series — it becomes Episode 1.
export const filmPromoteToSeries = (projectId, { title } = {}) =>
  api.post(`/film/projects/${projectId}/promote-to-series`,
    { title }, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// Re-approve a series character's canonical plate. Body is either
// { plate_url } (set an approved URL) or { regenerate: true, description? }.
export const filmRefreshCharacterPlate = (seriesId, characterId, body = {}) =>
  api.post(`/film/series/${seriesId}/characters/${characterId}/refresh-plate`,
    body, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// Delete ONE episode of a series (delete_project semantics server-side: chat
// cascades away, rendered videos survive in My Videos, series canon untouched).
// A 409 means an episode render is in flight — cancel first; friendlyError
// surfaces the server's message as-is.
export const filmDeleteEpisode = (seriesId, projectId) =>
  api.delete(`/film/series/${seriesId}/episodes/${projectId}`,
    { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// Delete a WHOLE series — every episode plus its locked cast & locations, one
// transaction server-side; irreversible. Resolves with casualty counts
// ({ episodes_deleted, characters_deleted, locations_deleted }) for the toast.
// Never touches stored media (shared plate cache) — see film_routes cascade notes.
export const filmDeleteSeries = (seriesId) =>
  api.delete(`/film/series/${seriesId}`, { timeout: QUEUE_TIMEOUT }).then(r => r.data);
// ── Series episode workspace (2026-10-12). Each route 404s while its switch is off,
//    so callers feature-detect: a 404 means "don't show this". ──────────────────
// "Where we left off" (SERIES_CARRY): GET → {available, reason?, relation, relations,
// previous_episode{ordinal,title}, ending{location,atmosphere}, characters[{name,
// last_location, items[{text,kind,source,key,carried,resets,dropped}]}], open_threads, dropped}
export const filmGetCarry = (projectId) =>
  api.get(`/film/projects/${projectId}/carry`).then(r => r.data);
// PUT {relation?: 'continues'|'later'|'new_setting', dropped?: ['NAME::item', …]} → the view
export const filmSaveCarry = (projectId, body) =>
  api.put(`/film/projects/${projectId}/carry`, body, { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// "Previously on" (SERIES_RECAP): GET → {available, reason?, on, current?, previous_episode,
// candidates[{index,poster_url,seconds,speaker,line,visual,cliffhanger,suggested}],
// voices[{id,label,preview_url?}], default_voice}
// LOCATION_REVIEW (2026-10-14): redraw ONE place during cast review — its look changes,
// its layout / doors / the things the scenes use stay. {revert:true} → the original.
// 404 when the switch is off; 409 {code:'not_in_review'|'series_locked'}.
export const filmRedrawLocation = (jobId, { name, look, revert } = {}) =>
  api.post(`/film/jobs/${jobId}/location-plate`,
    { name, ...(revert ? { revert: true } : { look }) }, { timeout: LLM_TIMEOUT }).then(r => r.data);

export const filmGetRecap = (jobId) =>
  api.get(`/film/jobs/${jobId}/recap`).then(r => r.data);
// POST {on, beat_indices?, voice_id?|'none'} → 202; the job turns 'processing' — poll it.
export const filmSetRecap = (jobId, { on, beat_indices, voice_id } = {}) =>
  api.post(`/film/jobs/${jobId}/recap`,
    { on: !!on, ...(Array.isArray(beat_indices) ? { beat_indices } : {}), ...(voice_id ? { voice_id } : {}) },
    { timeout: QUEUE_TIMEOUT }).then(r => r.data);

// "Review episode" (EPISODE_REVIEW): report only. → {hook{status,seconds,reason},
// pull{status: strong|soft|resolved|unavailable, ending, why, options[{text, room_message}]},
// plan_card, genre_ending}. script (optional) — the room's latest draft is used otherwise.
export const filmReviewEpisode = (projectId, script) =>
  api.post(`/film/projects/${projectId}/review-episode`, script ? { script } : {},
    { timeout: LLM_TIMEOUT }).then(r => r.data);

// ── Advertising Mode (AD_MODE=1, 2026-10-18). Every /ad route 404s while the switch is
//    off, so the UI feature-detects with filmAdAvailable() (one call per page load). ──
const AD_LLM_TIMEOUT = 250000;   // concepts / script: one model call plus one repair or retry

export const filmAdLenses = () =>
  api.get('/film/ad/lenses').then(r => r.data);      // {groups:[{key,label,lenses:[{key,label,hint}]}], max}

let _adAvailable = null;
// Resolves to the lens catalogue when Advertising Mode is on, else null (404 / any error).
export const filmAdAvailable = () => {
  if (!_adAvailable) _adAvailable = filmAdLenses().then((d) => d || null, () => null);
  return _adAvailable;
};

// Every call below resolves to { ad } — the ad's whole state (brief, lenses, concepts,
// chosen, locked, stage, missing, notices, end_card_seconds, film_seconds).
export const filmGetAd = (projectId) =>
  api.get(`/film/projects/${projectId}/ad`).then(r => r.data);
// brief: any subset of {what, kind, name, audience, cast, one_thing, offer, cta, url, tone,
// must_say[], must_not_say[], markets[], length, ratio}. 409 {code:'locked'} = length/ratio fixed.
export const filmSaveAdBrief = (projectId, brief) =>
  api.put(`/film/projects/${projectId}/ad/brief`, { brief }, { timeout: QUEUE_TIMEOUT }).then(r => r.data);
// Free text → the assistant fills the EMPTY brief fields and asks ≤3 questions.
export const filmAdAssist = (projectId, text) =>
  api.post(`/film/projects/${projectId}/ad/brief/assist`, { text }, { timeout: LLM_TIMEOUT }).then(r => r.data);
export const filmSaveAdLenses = (projectId, { keys = [], custom = '' } = {}) =>
  api.put(`/film/projects/${projectId}/ad/lenses`, { keys, custom }, { timeout: QUEUE_TIMEOUT }).then(r => r.data);
// Three concepts; {replace: i} redoes one; {note} steers (mix, change). 409 {code:'brief_incomplete', missing}.
export const filmAdConcepts = (projectId, { note, replace } = {}) =>
  api.post(`/film/projects/${projectId}/ad/concepts`,
    { ...(note ? { note } : {}), ...(Number.isInteger(replace) ? { replace } : {}) },
    { timeout: AD_LLM_TIMEOUT }).then(r => r.data);
// Choose a concept — locks the ad's length and frame for good.
export const filmAdChoose = (projectId, index) =>
  api.post(`/film/projects/${projectId}/ad/choose`, { index }, { timeout: QUEUE_TIMEOUT }).then(r => r.data);
// STEP 4 part 1 (AD_COMPOSE): how the studio finishes the advert — any subset of
// {end_card: 'hold'|'slate'|'lower_third', ai_label: 'inline'|'mark'|'none', captions, brand_color}.
// 404 while AD_COMPOSE is off (the picker only shows when ad.compose_open).
export const filmSaveAdFinish = (projectId, finish) =>
  api.put(`/film/projects/${projectId}/ad/finish`, { finish }, { timeout: QUEUE_TIMEOUT }).then(r => r.data);
// Brand assets (AD_BRAND_ASSETS): the advert's logo. Multipart: logo + rights=1 (the user
// confirms they own it or may use it). → { ad }. 400 {code: rights_required | bad_image}, 413 too large.
export const filmAdUploadLogo = (projectId, file) => {
  const form = new FormData();
  form.append('logo', file);
  form.append('rights', '1');
  return api.post(`/film/projects/${projectId}/ad/logo`, form,
    { timeout: QUEUE_TIMEOUT, headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
};
export const filmAdRemoveLogo = (projectId) =>
  api.delete(`/film/projects/${projectId}/ad/logo`, { timeout: QUEUE_TIMEOUT }).then(r => r.data);
// STEP 4 part 3: finish a made advert again (after "Try again" or new end-card choices).
// 202 {ad_finish}; 409 {code:'finishing'|'not_ready'}; 404 while AD_COMPOSE is off.
export const filmAdFinishAgain = (jobId) =>
  api.post(`/film/jobs/${jobId}/ad/finish`, {}, { timeout: QUEUE_TIMEOUT }).then(r => r.data);
// Write the script for the chosen concept → { script_meta, commentary, ad }. Saved as a
// writers'-room turn, so the chat, Save and "Review cast" use it like any film script.
export const filmAdScript = (projectId, note) =>
  api.post(`/film/projects/${projectId}/ad/script`, note ? { note } : {},
    { timeout: AD_LLM_TIMEOUT }).then(r => r.data);