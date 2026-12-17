// src/components/Ads/AdPoster.jsx
// An advert's picture on its card (backend question 8). Nothing on a card ever plays (owner,
// 16 Dec: "a thumbnail or video shot not playing"). In order:
// - thumbnail_url: the finished advert's still (made at finish), else the film's still, else the
//   first scene picture, the product or the logo;
// - otherwise, for an advert with a file (preview_url, else advert_url), one frame of that video,
//   paused: no autoplay, no loop, no sound, nothing on hover. It covers adverts finished before
//   the server made stills, and a still that won't load;
// - otherwise (nothing yet, or files that won't load) a coloured card with the title's initials.

import React, { useState } from 'react';

const COLOURS = ['#FF7A3D', '#FF4F8B', '#FFC43D', '#2EC4B6', '#6E8BFF'];
const pickColour = (s) => COLOURS[[...String(s || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % COLOURS.length];
const initials = (t) => String(t || '?').split(/[\s,]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// The frame shown from the video: a moment in, past any fade from black.
const FRAME_AT = 0.8;
const atFrame = (url) => (/#t=/.test(url) ? url : `${url}#t=${FRAME_AT}`);

// Browsers that ignore #t= open on 0: seek there once the length is known. The frame then shows
// without the video ever playing.
function seekToFrame(e) {
  const v = e.currentTarget;
  try {
    if (v.currentTime < 0.05) v.currentTime = Math.min(FRAME_AT, (v.duration || 0) / 2 || 0);
    v.pause();
  } catch (_) { /* none */ }
}

export default function AdPoster({ card, className = '' }) {
  // Which address broke, so a new still (a film finished since) is tried at once.
  const [brokenThumb, setBrokenThumb] = useState(null);
  const [brokenVideo, setBrokenVideo] = useState(null);
  const thumb = card && card.thumbnail_url;
  const video = card && (card.preview_url || card.advert_url);
  const thumbBroken = !!thumb && brokenThumb === thumb;
  const videoBroken = !!video && brokenVideo === video;

  if (thumb && !thumbBroken) {
    return <img className={`ads-poster ${className}`} src={thumb} alt="" loading="lazy" onError={() => setBrokenThumb(thumb)} />;
  }
  if (video && !videoBroken) {
    return (
      <video className={`ads-poster is-frame ${className}`} src={atFrame(video)} muted playsInline preload="metadata"
             aria-hidden="true" tabIndex={-1}
             onLoadedMetadata={seekToFrame} onPlay={(e) => { try { e.currentTarget.pause(); } catch (_) { /* none */ } }}
             onError={() => setBrokenVideo(video)} />
    );
  }
  return (
    <span className={`ads-poster is-blank ${className}`} style={{ '--c': pickColour(card && card.title) }} aria-hidden="true">
      {initials(card && card.title)}
    </span>
  );
}
