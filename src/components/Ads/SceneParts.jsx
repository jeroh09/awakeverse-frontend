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
