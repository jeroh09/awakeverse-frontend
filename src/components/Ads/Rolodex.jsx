// src/components/Ads/Rolodex.jsx
// Your adverts on Start: index cards on a drum. One card at the front; the next three peek out
// behind it with tabs in their stage's colour. Flip with the arrows, the mouse wheel or the arrow
// keys, or click a tab. Shows the most recent adverts; "See all" opens the Your adverts page.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import AdPoster from './AdPoster';
import { cardStage } from './adsStages';

const SHOWN = 8;
const shortTitle = (t) => {
  const s = String(t || 'Advert').replace(/^(SOLVARI|TALVO|MARRO|VERDO)\b[\s,]*/i, '').trim() || String(t || 'Advert');
  return s.length > 16 ? `${s.slice(0, 15)}…` : s;
};

export default function Rolodex({ cards = [], loading = false, onOpen, onAll }) {
  const list = cards.slice(0, SHOWN);
  const [cur, setCur] = useState(0);
  const drum = useRef(null);
  const go = useCallback((n) => setCur(Math.max(0, Math.min(list.length - 1, n))), [list.length]);
  useEffect(() => { if (cur > list.length - 1) setCur(Math.max(0, list.length - 1)); }, [cur, list.length]);

  // the wheel flips one card per turn (not passive: the page must not scroll under it)
  const goRef = useRef(go); goRef.current = go;
  const curRef = useRef(cur); curRef.current = cur;
  useEffect(() => {
    const el = drum.current;
    if (!el) return undefined;
    let last = 0;
    const onWheel = (e) => {
      e.preventDefault();
      const now = Date.now();
      if (now - last < 350) return;
      last = now;
      goRef.current(curRef.current + (e.deltaY > 0 ? 1 : -1));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  };

  return (
    <div className="ads-panel ads-rdx">
      <div className="ads-panel-head">
        <h2>Your adverts</h2>
        {list.length > 0 && <small>{cur + 1} of {list.length}</small>}
        <div className="ads-rdx-ctl">
          <button type="button" className="ads-link" onClick={onAll}>See all</button>
          <button type="button" className="ads-round" onClick={() => go(cur - 1)} disabled={cur === 0 || !list.length}
                  aria-label="Previous advert">↑</button>
          <button type="button" className="ads-round" onClick={() => go(cur + 1)} disabled={cur >= list.length - 1}
                  aria-label="Next advert">↓</button>
        </div>
      </div>
      <div className="ads-drum" ref={drum} tabIndex={0} onKeyDown={onKey}
           aria-label="Your adverts. Use the arrow keys or the mouse wheel to flip through them.">
        <span className="ads-rod" /><span className="ads-knob is-l" /><span className="ads-knob is-r" />
        {loading && !list.length && <div className="ads-rc is-empty">Loading your adverts…</div>}
        {!loading && !list.length && <div className="ads-rc is-empty">No adverts yet. Start one above.</div>}
        {list.map((c, i) => {
          const d = i - cur;
          const st = cardStage(c);
          const front = d === 0;
          const style = {
            zIndex: 50 - Math.abs(d),
            opacity: d < 0 || d > 3 ? 0 : 1 - d * 0.12,
            pointerEvents: d < 0 || d > 3 ? 'none' : undefined,
            transform: d < 0 ? 'translateY(30px) rotateX(-96deg)' : front ? 'none' : `translateY(${-d * 15}px) scale(${1 - d * 0.045})`,
          };
          return (
            <div key={c.id} className={`ads-rc${front ? '' : ' is-back'}`} style={style} aria-hidden={!front && d > 3}>
              <button type="button" className={`ads-tab tone-${st.tone}`} style={{ left: `${8 + (i % 4) * 21}%` }}
                      tabIndex={d >= 0 && d <= 3 ? 0 : -1} onClick={() => go(i)} title={c.title}>{shortTitle(c.title)}</button>
              <AdPoster card={c} className="ads-rc-th" />
              <div className="ads-rc-txt">
                <b>{c.title}</b>
                <small>{st.label}</small>
                {st.progress != null && <span className="ads-prog"><i style={{ width: `${st.progress}%` }} /></span>}
              </div>
              <button type="button" className="ads-open" tabIndex={front ? 0 : -1} onClick={() => onOpen(c)}>
                {c.studio === false ? 'Watch' : 'Open'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
