// src/components/Ads/AdPoster.jsx
// An advert's picture on its card (backend question 8). Nothing on a card ever plays (owner,
// 16 Dec: "a thumbnail or video shot not playing"). In order:
// - thumbnail_url from the GET /api/ads list item: the advert's still once shot, else the first
//   scene picture, the product or the logo. When it is there it is the card's picture, and a still
//   that won't load shows the placeholder (and says which address failed in the console), never
//   a video and never an empty card (owner, 17 Dec);
// - only when thumbnail_url is null, for an advert with a file (preview_url, else advert_url), one frame of that video,
//   paused: no autoplay, no loop, no sound, nothing on hover. It covers adverts finished before
//   the server made stills, and a still that won't load;
// - otherwise (nothing yet, or files that won't load) a coloured card with the title's initials.

import React, { useEffect, useState } from 'react';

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
  // Which address broke, so a new still (an advert finished since) is tried at once.
  const [brokenThumb, setBrokenThumb] = useState(null);
  const [brokenVideo, setBrokenVideo] = useState(null);
  const [framed, setFramed] = useState(null);   // the video whose frame showed
  const thumb = card && card.thumbnail_url;
  const video = !thumb && card ? (card.preview_url || card.advert_url) : null;
  const thumbBroken = !!thumb && brokenThumb === thumb;
  const videoBroken = !!video && brokenVideo === video;
  // A video that gives no frame in 5 s counts as broken, so the card is never left empty.
  useEffect(() => {
    if (!video || videoBroken || framed === video) return undefined;
    const t = setTimeout(() => setBrokenVideo(video), 5000);
    return () => clearTimeout(t);
  }, [video, videoBroken, framed]);

  if (thumb && !thumbBroken) {
    return (
      <img className={`ads-poster ${className}`} src={thumb} alt="" decoding="async"
           onError={() => {
             console.warn(`Ads: the still for advert ${card.id} could not be loaded: ${thumb}`);
             setBrokenThumb(thumb);
           }} />
    );
  }
  if (video && !videoBroken) {
    return (
      <video className={`ads-poster is-frame ${className}`} src={atFrame(video)} muted playsInline preload="metadata"
             aria-hidden="true" tabIndex={-1}
             onLoadedMetadata={seekToFrame} onLoadedData={() => setFramed(video)}
             onPlay={(e) => { try { e.currentTarget.pause(); } catch (_) { /* none */ } }}
             onError={() => setBrokenVideo(video)} />
    );
  }
  return (
    <span className={`ads-poster is-blank ${className}`} style={{ '--c': pickColour(card && card.title) }} aria-hidden="true">
      {initials(card && card.title)}
    </span>
  );
}
