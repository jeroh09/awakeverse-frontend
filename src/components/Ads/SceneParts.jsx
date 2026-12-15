// src/components/Ads/SceneParts.jsx
// What the scene board and the scene sheet share: the kinds of scene in plain words, whether
// pictures are being drawn, and a scene's picture in each of its states.

import React from 'react';

export const KIND = {
  montage: { label: 'Moment', tone: 'pink', says: 'A moment of the moving film.' },
  label: { label: 'Label', tone: 'sun', says: 'A still close-up of the label, filmed as a slow push-in.' },
  screen: { label: 'Screen', tone: 'ultra', says: 'A still close-up of the screen, filmed as a slow push-in.' },
};
export const running = (ad) => !!(ad.job && ['queued', 'processing'].includes(ad.job.status));
export const drawingNow = (ad) => running(ad) && ad.job.kind === 'draw';

// The picture of a card or of the sheet: drawn, being drawn (again), failed or not drawn yet.
export function ScenePicture({ sc, big = false }) {
  const p = sc.picture || {};
  const url = big ? (p.url || p.small_url) : (p.small_url || p.url);
  return (
    <>
      {url
        ? <img src={url} alt={`Scene ${sc.n}: ${sc.what}`} className={p.status === 'drawing' ? 'is-dim' : undefined} />
        : <span className="ads-sb-empty" aria-hidden="true" />}
      {p.status === 'drawing' && (
        <span className="ads-sb-veil" role="status"><i className="ads-sb-spin" aria-hidden="true" />{url ? 'Drawing again…' : 'Drawing…'}</span>
      )}
      {p.status === 'waiting' && !url && <span className="ads-sb-veil is-calm">Not drawn yet</span>}
      {p.status === 'failed' && <span className="ads-sb-veil is-warn">{url ? 'The change didn’t work' : 'Couldn’t be drawn'}</span>}
    </>
  );
}

// A filmed scene's clip on its card: the picture as the poster; the clip plays, muted and looping,
// while the pointer is over it (the sheet has the clip with its controls). A clip that won't play
// leaves the picture.
export function SceneClip({ sc }) {
  const [broken, setBroken] = React.useState(false);
  const box = React.useRef(null);
  const p = sc.picture || {};
  const clip = sc.clip || {};
  const poster = p.small_url || p.url || undefined;
  if (!clip.url || clip.status !== 'ready' || broken) return <ScenePicture sc={sc} />;
  const play = () => { const v = box.current; if (v && typeof v.play === 'function') { const r = v.play(); if (r && r.catch) r.catch(() => {}); } };
  const pause = () => { const v = box.current; if (v && typeof v.pause === 'function') v.pause(); };
  return (
    <span className="ads-sb-clipbox" onMouseEnter={play} onMouseLeave={pause}>
      <video ref={box} src={clip.url} poster={poster} muted loop playsInline preload="none"
             aria-label={`Scene ${sc.n}: the clip`} onError={() => setBroken(true)} />
      <i className="ads-sb-play" aria-hidden="true" />
    </span>
  );
}

// When the people are kept until, in the user's own words of time ("Wed 14:05").
export function keptUntil(iso) {
  const t = Date.parse(iso || '');
  if (!t) return null;
  return new Date(t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}
