// src/components/Ads/AdsRunningBar.jsx
// The app-wide bar for adverts being made (17 Dec 2026, owner: "an app wide notification bar for
// running videos, when clicked returns you to ads, the specific rendering ad; film does this").
// Mount it once, outside every view (beside PodcastRenderPill, in ChatApp), so it shows wherever the
// user is. It shares the pill's corner (bottom right); abovePill lifts it over the pill while that
// shows:
//
//   <AdsRunningBar onOpen={() => switchView(VIEW_STATES.ADS)} abovePill={podcastPillShowing} />
//
// It shows each advert being drawn, filmed or finished (newest first; one line, "+N more" opens
// the rest), and for a while how one ended: ready, stopped or failed. Pressing a line opens that
// advert in the Ad studio (openAdvertFromBar, then onOpen to show the Ads view). The advert the
// user is looking at is left out. Nothing shows for an account without the Ad studio.
//
// Its styles are its own (AdsRunningBar.css, under .ads-run), because it lives outside .ads-root.

import React, { useState } from 'react';
import useAdsRunning, { openAdvertFromBar, useOpenAdvert } from './useAdsRunning';
import './AdsRunningBar.css';

const VERB = { draw: 'Drawing pictures', shoot: 'Shooting', reshoot: 'Shooting a new take', finish: 'Finishing' };
const TONE = { draw: 'sun', shoot: 'aqua', reshoot: 'aqua', finish: 'tang' };

export function runningLine(item) {
  const job = item.job || {};
  const verb = VERB[job.kind] || 'Making';
  let detail = null;
  // The finishing touches and the joining say their own words (18 Dec: job.phase), as they are.
  if (['finishing_touches', 'joining'].includes(job.phase) && job.message) detail = job.message;
  else if (item.scenes && item.scenes.total) detail = `${item.scenes.done} of ${item.scenes.total} scene${item.scenes.total === 1 ? '' : 's'} shot`;
  else if (job.status === 'queued') detail = 'Waiting to start';
  else if (typeof job.progress === 'number' && job.progress > 0) detail = `${Math.round(Math.min(1, job.progress) * 100)}%`;
  return { verb, detail };
}
export function percentOf(item) {
  if (item.scenes && item.scenes.total) return Math.round((item.scenes.done / item.scenes.total) * 100);
  const p = item.job && item.job.progress;
  return typeof p === 'number' ? Math.round(Math.max(0, Math.min(1, p)) * 100) : null;
}
export function endedLine(end) {
  if (end.outcome === 'ready') {
    return end.kind === 'draw' ? { verb: 'Pictures ready', detail: 'Open to review them' }
      : { verb: 'Ready to watch', detail: end.note || null };
  }
  if (end.outcome === 'stopped') return { verb: 'Stopped', detail: end.note || null };
  return { verb: 'Didn’t finish', detail: end.note || null };
}

function Thumb({ url, tone, busy }) {
  return (
    <span className={`ads-run-thumb tone-${tone}`} aria-hidden="true">
      {url ? <img src={url} alt="" /> : null}
      {busy && <span className="ads-run-spin" />}
    </span>
  );
}

function RunningRow({ item, onOpen }) {
  const { verb, detail } = runningLine(item);
  const tone = TONE[item.job && item.job.kind] || 'tang';
  const pct = percentOf(item);
  return (
    <button type="button" className={`ads-run-row tone-${tone}`} onClick={() => onOpen(item.id)}
            title="Open this advert in the Ad studio">
      <Thumb url={item.thumbnail_url} tone={tone} busy />
      <span className="ads-run-txt">
        <b>{verb}</b> <span className="ads-run-title">“{item.title}”</span>
        {detail && <small>{detail}</small>}
      </span>
      <span className="ads-run-go" aria-hidden="true">›</span>
      {pct != null && <span className="ads-run-prog" style={{ width: `${pct}%` }} aria-hidden="true" />}
    </button>
  );
}

function EndedRow({ end, onOpen, onClose }) {
  const { verb, detail } = endedLine(end);
  const tone = end.outcome === 'ready' ? 'aqua' : 'warn';
  return (
    <div className={`ads-run-row is-ended tone-${tone}`}>
      <button type="button" className="ads-run-open" onClick={() => onOpen(end.id)} title="Open this advert in the Ad studio">
        <Thumb url={end.thumbnail_url} tone={tone} />
        <span className="ads-run-txt">
          <b>{verb}</b> <span className="ads-run-title">“{end.title}”</span>
          {detail && <small>{detail}</small>}
        </span>
        <span className="ads-run-go" aria-hidden="true">›</span>
      </button>
      <button type="button" className="ads-run-x" onClick={() => onClose(end.id)} aria-label={`Close the note about ${end.title}`}>×</button>
    </div>
  );
}

// The Ads view is on screen (a hidden view may stay mounted, so its open advert alone isn't enough).
export function adsShowing() {
  if (typeof document === 'undefined') return false;
  const el = document.querySelector('.ads-root');
  return !!(el && el.getClientRects().length);
}

export default function AdsRunningBar({ onOpen, enabled = true, abovePill = false, className = '' }) {
  const { items, ended, dismiss } = useAdsRunning({ enabled });
  const openAdvert = useOpenAdvert();
  const [all, setAll] = useState(false);
  const openNow = openAdvert != null && adsShowing() ? openAdvert : null;

  const running = items.filter((x) => x.id !== openNow);
  const endings = ended.filter((x) => x.id !== openNow);
  const rows = [
    ...running.map((item) => ({ key: `r${item.id}`, item })),
    ...endings.map((end) => ({ key: `e${end.id}`, end })),
  ];
  if (!rows.length) return null;

  const go = (id) => {
    dismiss(id);
    setAll(false);
    openAdvertFromBar(id);
    if (onOpen) onOpen(id);
  };
  const shown = all ? rows : rows.slice(0, 1);
  const more = rows.length - shown.length;

  return (
    <div className={`ads-run${abovePill ? ' is-above' : ''} ${className}`.trim()} role="status" aria-live="polite" aria-label="Adverts being made">
      {shown.map((r) => (r.item
        ? <RunningRow key={r.key} item={r.item} onOpen={go} />
        : <EndedRow key={r.key} end={r.end} onOpen={go} onClose={dismiss} />))}
      {(more > 0 || all) && rows.length > 1 && (
        <button type="button" className="ads-run-more" onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? 'Show less' : `+${more} more`}
        </button>
      )}
    </div>
  );
}
