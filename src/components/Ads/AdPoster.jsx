// src/components/Ads/AdPoster.jsx
// An advert's picture on its card (backend question 8):
// - a finished advert with `play` plays its preview_url: a 6-second silent loop, 480 on the short
//   side, muted and looping over its still. Under reduced motion it plays only while pointed at.
//   (advert_url is never played on a card: it is full size, with sound.)
// - otherwise thumbnail_url: the film's still, else the first scene picture, the product or the
//   logo;
// - otherwise (nothing yet, or a file that won't load) a coloured card with the title's initials.

import React, { useRef, useState } from 'react';

const COLOURS = ['#FF7A3D', '#FF4F8B', '#FFC43D', '#2EC4B6', '#6E8BFF'];
const pickColour = (s) => COLOURS[[...String(s || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % COLOURS.length];
const initials = (t) => String(t || '?').split(/[\s,]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function reducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  catch (_) { return false; }
}
const tryPlay = (v) => { try { const p = v && v.play(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* none */ } };

export default function AdPoster({ card, play = false, className = '' }) {
  const [videoBroken, setVideoBroken] = useState(false);
  const [broken, setBroken] = useState(false);
  const still = useRef(reducedMotion()).current;
  const thumb = card && card.thumbnail_url;
  const preview = card && card.preview_url;

  if (play && preview && !videoBroken) {
    return (
      <video className={`ads-poster ${className}`} src={preview} poster={(!broken && thumb) || undefined}
             muted loop playsInline autoPlay={!still} preload="metadata" aria-hidden="true" tabIndex={-1}
             onMouseEnter={still ? (e) => tryPlay(e.currentTarget) : undefined}
             onMouseLeave={still ? (e) => { try { e.currentTarget.pause(); } catch (_) { /* none */ } } : undefined}
             onError={() => setVideoBroken(true)} />
    );
  }
  if (thumb && !broken) {
    return <img className={`ads-poster ${className}`} src={thumb} alt="" loading="lazy" onError={() => setBroken(true)} />;
  }
  return (
    <span className={`ads-poster is-blank ${className}`} style={{ '--c': pickColour(card && card.title) }} aria-hidden="true">
      {initials(card && card.title)}
    </span>
  );
}
