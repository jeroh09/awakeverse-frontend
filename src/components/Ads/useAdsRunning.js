// src/components/Ads/useAdsRunning.js
// The adverts being made right now, for the app-wide bar (AdsRunningBar), wherever the user is in
// the app. GET /api/ads/running → { ads: [Running], poll_ms } (17 Dec 2026).
//
// - Asks only when the Ad studio is on for this account (adsAvailableOnce); a 404 means "off" and
//   the bar stays hidden for the rest of the page load.
// - Asks again after poll_ms (5 s while something runs, 20 s when nothing does: an advert can be
//   started in another tab). While the tab is hidden it doesn't ask; it asks at once on return.
// - When an advert leaves the list, it reads that advert once (GET /api/ads/<id>) to say how it
//   ended: ready, stopped or failed. The ending stays until the user opens it or closes it.
//   A shoot that ends hands on to the finish (it starts by itself), so an advert that is still
//   being made is never called finished: it simply shows again as finishing.
//
// Also here, shared with AdsMode:
// - which advert is open on screen (the bar doesn't show the one the user is looking at), and
// - openAdvertFromBar(id): the way back to that advert, whatever page the app is on.

import { useCallback, useEffect, useRef, useState } from 'react';
import { adsGet, adsRunning } from './adsApi';
import { adsAvailableOnce } from './useAdsAvailable';

export const RUNNING = new Set(['queued', 'processing']);
export const POLL_RUNNING_MS = 5000;
export const POLL_IDLE_MS = 20000;
export const ENDED_MAX = 3;

// ── the advert open on screen (AdsMode tells it) ──
let openId = null;
const openSubs = new Set();
export function setOpenAdvert(id) {
  const next = id == null ? null : Number(id);
  if (next === openId) return;
  openId = next;
  openSubs.forEach((f) => f());
}
export function getOpenAdvert() { return openId; }
export function useOpenAdvert() {
  const [id, setId] = useState(openId);
  useEffect(() => {
    const f = () => setId(openId);
    openSubs.add(f);
    f();
    return () => { openSubs.delete(f); };
  }, []);
  return id;
}

// ── going back to an advert from anywhere ──
// The bar calls this, then asks the app to show the Ads view (its onOpen prop). AdsMode picks the
// advert up whichever way it starts: already open → the event; mounting now → takePendingOpen();
// a reload → the address (#ads/ad/<id>, as AdsMode writes it itself).
export const ADS_OPEN_EVENT = 'ads:open';
let pendingOpen = null;
export function takePendingOpen() { const id = pendingOpen; pendingOpen = null; return id; }
export function openAdvertFromBar(id) {
  const n = Number(id);
  if (!Number.isInteger(n)) return;
  pendingOpen = n;
  try { window.history.replaceState({ isAppRoot: true, view: 'ads', timestamp: Date.now() }, '', `/app#ads/ad/${n}`); }
  catch (_) { /* a sandboxed frame may refuse */ }
  try { window.dispatchEvent(new CustomEvent(ADS_OPEN_EVENT, { detail: { id: n } })); } catch (_) { /* very old browser */ }
}

// An advert started or stopped something (Shoot, a drawing, Stop): the bar asks at once instead of
// waiting up to 20 s. useAd sends it when an advert's job starts or ends.
export const ADS_JOB_EVENT = 'ads:job';
export function nudgeAdsRunning() {
  try { window.dispatchEvent(new CustomEvent(ADS_JOB_EVENT)); } catch (_) { /* very old browser */ }
}

// ── how an advert that left the list ended ──
// → { id, title, thumbnail_url, kind, outcome: 'ready'|'stopped'|'failed', note } or null (still being
// made, or nothing to say).
export function endingOf(ad, last) {
  if (!ad) return null;
  const job = ad.job || null;
  if (job && RUNNING.has(job.status)) return null;
  const kind = (job && job.kind) || (last && last.job && last.job.kind) || null;
  const base = { id: ad.id, title: ad.title || (last && last.title) || 'Your advert',
                 thumbnail_url: (last && last.thumbnail_url) || null, kind };
  const status = job ? job.status : null;
  if (status === 'failed') return { ...base, outcome: 'failed', note: job.error || 'It stopped part-way. Please try again.' };
  if (status === 'stopped') return { ...base, outcome: 'stopped', note: job.message || null };
  if (status === 'complete' || ad.stage === 'finished') return { ...base, outcome: 'ready', note: job && job.message ? job.message : null };
  return null;
}

export default function useAdsRunning({ enabled = true } = {}) {
  const [items, setItems] = useState([]);
  const [ended, setEnded] = useState([]);
  const [on, setOn] = useState(false);
  const live = useRef(true);
  const last = useRef(new Map());          // id → the last Running seen for it
  const timer = useRef(null);
  const ask = useRef(() => {});
  useEffect(() => () => { live.current = false; clearTimeout(timer.current); }, []);

  // Is the Ad studio on for this account?
  useEffect(() => {
    if (!enabled) { setOn(false); return undefined; }
    let alive = true;
    adsAvailableOnce().then((info) => { if (alive) setOn(!!info); });
    return () => { alive = false; };
  }, [enabled]);

  const noteEnded = useCallback(async (gone) => {
    for (const prev of gone) {
      if (!Number.isInteger(Number(prev && prev.id)) || prev.id === null) continue;
      let ad = null;
      try { const r = await adsGet(prev.id); ad = r && r.ad; } catch (_) { ad = null; }
      const end = endingOf(ad, prev);
      if (!end || !live.current) continue;
      setEnded((list) => [end, ...list.filter((x) => x.id !== end.id)].slice(0, ENDED_MAX));
    }
  }, []);

  const poll = useCallback(async () => {
    clearTimeout(timer.current);
    if (!live.current) return;
    if (typeof document !== 'undefined' && document.hidden) return;   // visibilitychange asks again
    let wait = POLL_IDLE_MS;
    try {
      const r = await adsRunning();
      if (!live.current) return;
      // Only items with a whole-number id: anything else could never be opened (and would ask for /ads/undefined).
      const list = (Array.isArray(r && r.ads) ? r.ads : []).filter((x) => x && Number.isInteger(Number(x.id)) && x.id !== null);
      const now = new Map(list.map((x) => [x.id, x]));
      const gone = [...last.current.values()].filter((x) => !now.has(x.id));
      last.current = now;
      setItems(list);
      if (list.length) setEnded((e) => e.filter((x) => !now.has(x.id)));   // made again: not "ended" any more
      if (gone.length) noteEnded(gone);
      wait = Number(r && r.poll_ms) > 0 ? Number(r.poll_ms) : (list.length ? POLL_RUNNING_MS : POLL_IDLE_MS);
    } catch (e) {
      const code = e && e.response && e.response.status;
      if (code === 404 || code === 401) { if (live.current) { setOn(false); setItems([]); } return; }
      // anything else: keep what is shown and ask again later
    }
    if (live.current) timer.current = setTimeout(() => ask.current(), wait);
  }, [noteEnded]);
  ask.current = poll;

  useEffect(() => {
    if (!on) { clearTimeout(timer.current); return undefined; }
    poll();
    const back = () => { if (!document.hidden) poll(); };
    const nudge = () => poll();
    document.addEventListener('visibilitychange', back);
    window.addEventListener(ADS_JOB_EVENT, nudge);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener(ADS_JOB_EVENT, nudge);
    };
  }, [on, poll]);

  const dismiss = useCallback((id) => setEnded((e) => e.filter((x) => x.id !== id)), []);
  return { on, items, ended, dismiss, refresh: poll };
}
