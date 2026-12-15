// src/components/Ads/AdsStart.jsx
// Start: fits one window with no scrolling (owner, 14 Dec). A title row, the three doors, then
// Your adverts (the rolodex) and the Brand kit fan.
//
// A door card (owner, 14 Dec 22:38): the video fills most of the card; the text is compact, a title
// and one line; two buttons, "Learn more" (a short note on the door) and "Get started" (makes the
// advert). The video is a short muted loop over its poster. Under reduced motion it shows the
// poster and plays on hover or focus. If the video fails, the poster shows; if the poster fails
// too, the drawn picture (always underneath) shows.

import React, { useEffect, useRef, useState } from 'react';
import DoorArt from './DoorArt';
import AdsSheet from './AdsSheet';
import Rolodex from './Rolodex';
import BrandKitFan from './BrandKitFan';
import { DOOR_MEDIA } from './adsConfig';

export const DOORS = [
  { key: 'idea', title: 'An idea', line: 'Tell us what you sell. Get three ideas, choose one, get the script.',
    bring: 'A few words, or nothing yet.', steps: ['Brief', 'Look', 'Three ideas', 'Script', 'Scenes'] },
  { key: 'story', title: 'A story', line: 'Paste or upload your script, then say who speaks.',
    bring: 'Your own words: a script or a few lines of story.', steps: ['Paste or upload', 'Talk it through', 'Scenes'] },
  { key: 'picture', title: 'A picture', line: 'A photo of your product, logo or shop, brought to life.',
    bring: 'A photo of your product, logo or shop.', steps: ['Upload', 'Say what happens', 'Scenes'],
    note: 'Photos with people in them are turned painterly. The product and its lettering are kept.' },
];

function prefersReducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  catch (_) { return false; }
}

function DoorMedia({ door, media, active }) {
  const [mode, setMode] = useState(media && media.video_url ? 'video' : media && media.poster_url ? 'poster' : 'art');
  const ref = useRef(null);
  const still = useRef(prefersReducedMotion()).current;
  useEffect(() => {
    const v = ref.current;
    if (!v || mode !== 'video' || !still) return;
    try {
      if (active) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause();
    } catch (_) { /* no playback here */ }
  }, [active, mode, still]);
  return (
    <div className="ads-door-media">
      <DoorArt door={door} />
      {mode === 'video' && (
        <video ref={ref} className="ads-door-video" src={media.video_url} poster={media.poster_url || undefined}
               muted loop playsInline autoPlay={!still} preload="metadata" aria-hidden="true" tabIndex={-1}
               onError={() => setMode(media.poster_url ? 'poster' : 'art')} />
      )}
      {mode === 'poster' && (
        <img className="ads-door-video" src={media.poster_url} alt="" onError={() => setMode('art')} />
      )}
    </div>
  );
}

function DoorCard({ door, media, busy, disabled, onStart, onLearn }) {
  const [active, setActive] = useState(false);
  const starting = busy === door.key;
  return (
    <div className={`ads-door is-${door.key}`} onMouseEnter={() => setActive(true)} onMouseLeave={() => setActive(false)}
         onFocus={() => setActive(true)} onBlur={() => setActive(false)}>
      <DoorMedia door={door.key} media={media} active={active} />
      <div className="ads-door-body">
        <h2>{door.title}</h2>
        <p>{door.line}</p>
        <div className="ads-door-acts">
          <button type="button" className="ads-button" onClick={() => onLearn(door)}>Learn more</button>
          <button type="button" className="ads-button is-go" disabled={disabled} onClick={() => onStart(door.key)}
                  title={`Start a new advert from ${door.title.toLowerCase()}`}>
            {starting ? 'Starting…' : 'Get started'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdsStart({ info, cards, loading, busy, error, onNew, onOpen, onAll, onKit, onClearError }) {
  const [learn, setLearn] = useState(null);
  // The loops come from GET /api/ads/available (door_media, backend question 7); a door it leaves
  // out uses adsConfig's copy of the same CDN files.
  const served = (info && info.door_media) || {};
  const mediaOf = (key) => (served[key] && served[key].video_url ? served[key] : DOOR_MEDIA[key] || null);
  const doors = DOORS.filter((d) => !info || !Array.isArray(info.doors) || info.doors.includes(d.key));
  return (
    <div className="ads-start">
      <div className="ads-hero">
        <h1>What have you got?</h1>
        <p>An idea, a story or a picture. Start from any of them.<span className="ads-moreinfo"> The assistant talks it
          through with you, and you see every picture before anything is filmed.</span></p>
      </div>

      {error && (
        <div className="ads-alert" role="alert">{error}
          <button type="button" className="ads-close" onClick={onClearError} aria-label="Dismiss">×</button>
        </div>
      )}

      <div className="ads-doors">
        {doors.map((d) => (
          <DoorCard key={d.key} door={d} media={mediaOf(d.key)} busy={busy} disabled={!!busy}
                    onStart={onNew} onLearn={setLearn} />
        ))}
      </div>

      <div className="ads-lower">
        <Rolodex cards={cards} loading={loading} onOpen={onOpen} onAll={onAll} />
        <BrandKitFan onOpen={onKit} />
      </div>

      {learn && (
        <AdsSheet title={learn.title} onClose={() => setLearn(null)} labelId="ads-learn-title">
          <div className="ads-learn">
            <p>{learn.line}</p>
            <p><b>You bring:</b> {learn.bring}</p>
            <ol className="ads-learn-steps">{learn.steps.map((s) => <li key={s}>{s}</li>)}</ol>
            {learn.note && <p className="ads-learn-note">{learn.note}</p>}
            <p className="ads-learn-cost">The assistant stays beside you all the way. Planning the scenes is free, and
              you see every picture, and what it costs, before anything is shot.</p>
            <div className="ads-line is-end">
              <button type="button" className="ads-button is-go" disabled={!!busy}
                      onClick={() => { const k = learn.key; setLearn(null); onNew(k); }}>Get started</button>
            </div>
          </div>
        </AdsSheet>
      )}
    </div>
  );
}
