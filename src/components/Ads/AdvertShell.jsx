// src/components/Ads/AdvertShell.jsx
// One open advert: its header (← Your adverts, the title, its length, frame and look, and its own
// four-step track) above the place it is in (talk, board or finish; adsStages.placeOf). Under the
// header, what the advert's job has to say: a failure (job.error) or a stop (job.message), since a
// studio advert's stage never says `failed` (backend question 1). An old advert (studio: false)
// opens to watch only.
// U1 draws the header and holds the place's space; the places come in U2 (talk), U5–U6 (board)
// and U7 (finish).

import React, { useCallback, useEffect, useState } from 'react';
import { adsError, adsGet } from './adsApi';
import { BOARD, DOOR_LABEL, FINISH, STEPS, jobTold, metaOf, placeOf, trackAt } from './adsStages';
import { WatchPanel } from './WatchOnly';

export function AdTrack({ ad }) {
  const at = trackAt(ad);
  const place = placeOf(ad);
  const on = place === FINISH ? 'fin' : place === BOARD ? (at >= 3 ? 'shoot' : 'pics') : 'talk';
  return (
    <nav className="ads-track" aria-label="Where this advert is">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const state = n < at ? 'done' : n === at ? 'now' : 'todo';
        return (
          <span key={s.key} className={`is-${state} tone-${s.tone}${s.key === on ? ' is-on' : ''}`}
                title={state === 'todo' ? s.todo : undefined} aria-current={s.key === on ? 'step' : undefined}>
            <i />{state === 'done' ? '✓ ' : ''}{s.label}
          </span>
        );
      })}
    </nav>
  );
}

const PLACE_WORDS = {
  talk: { idea: 'The idea door goes here: the brief, the look, three ideas and the script.',
    story: 'The story door goes here: your script on its page, and who speaks.',
    picture: 'The picture door goes here: your pictures and how to use them.' },
  board: 'The scene board goes here: every picture to approve, then the clips as they are shot.',
  finish: 'The finish goes here: end card, captions, package and downloads.',
};

export default function AdvertShell({ id, onBack }) {
  const [ad, setAd] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(async () => {
    setError(null);
    try { const r = await adsGet(id); setAd(r && r.ad ? r.ad : null); }
    catch (e) { setError(adsError(e, 'This advert could not be opened. Please try again.')); }
  }, [id]);
  useEffect(() => { setAd(null); load(); }, [load]);

  if (error) {
    return (
      <div className="ads-pagewrap">
        <button type="button" className="ads-back" onClick={onBack}>← Your adverts</button>
        <div className="ads-alert" role="alert">{error}
          <button type="button" className="ads-button is-sm" onClick={load}>Try again</button></div>
      </div>
    );
  }
  if (!ad) return <div className="ads-pagewrap"><p className="ads-dim">Opening the advert…</p></div>;

  if (ad.studio === false) {
    return (
      <div className="ads-pagewrap ads-advert">
        <div className="ads-adhead">
          <button type="button" className="ads-back" onClick={onBack}>← Your adverts</button>
          <div><h1>{ad.title || 'Old advert'}</h1></div>
        </div>
        <WatchPanel ad={ad} />
      </div>
    );
  }

  const place = placeOf(ad);
  const words = place === 'talk' ? PLACE_WORDS.talk[ad.door] : PLACE_WORDS[place];
  const told = jobTold(ad);
  return (
    <div className="ads-pagewrap ads-advert">
      <div className="ads-adhead">
        <button type="button" className="ads-back" onClick={onBack}>← Your adverts</button>
        <div>
          <h1>{ad.title || 'New advert'}</h1>
          <div className="ads-adsub">
            <span className="ads-dim">{DOOR_LABEL[ad.door] || ''}</span>
            {metaOf(ad).map((m) => <span key={m} className="ads-tag">{m}</span>)}
          </div>
        </div>
        <AdTrack ad={ad} />
      </div>
      {told && (
        <div className={told.tone === 'warn' ? 'ads-alert' : 'ads-note'} role={told.tone === 'warn' ? 'alert' : 'status'}>
          {told.text}
        </div>
      )}
      <div className="ads-place">
        <b>Coming in the next build step</b>
        <span>{words}</span>
      </div>
    </div>
  );
}