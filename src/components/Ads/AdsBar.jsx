// src/components/Ads/AdsBar.jsx
// The Ads place's floating glass bar (design, Draft 4): Start · From a picture · From a story ·
// From an idea | Your adverts · Brand kit. The three "From…" chips start a new advert. The app's
// own "AV Home" pill floats top-left over every view, so the bar leaves room for it.

import React, { useEffect, useRef } from 'react';
import { useUser } from '../../contexts/UserContext';

const CHIPS = [
  { key: 'start', label: 'Start', tone: 'tang' },
  { key: 'picture', label: 'From a picture', tone: 'aqua', door: true },
  { key: 'story', label: 'From a story', tone: 'pink', door: true },
  { key: 'idea', label: 'From an idea', tone: 'sun', door: true },
  { sep: true, key: 'sep' },
  { key: 'adverts', label: 'Your adverts', tone: 'ultra' },
  { key: 'kit', label: 'Brand kit', tone: 'ivory' },
];

export default function AdsBar({ page, busy, onGo, onNew }) {
  const ctx = useUser() || {};
  const credits = ctx.user && ctx.user.credits_balance;
  const lit = page === 'ad' ? 'adverts' : page;

  // On a narrow screen the chips scroll sideways: keep the lit one in view (sideways only, so the
  // page itself never jumps).
  const rowRef = useRef(null);
  useEffect(() => {
    const row = rowRef.current;
    const on = row && row.querySelector('.is-on');
    if (!on || row.scrollWidth <= row.clientWidth) return;
    const left = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
    row.scrollLeft = Math.max(0, Math.min(left, row.scrollWidth - row.clientWidth));
  }, [lit]);

  return (
    <div className="ads-bar">
      <div className="ads-mark"><i aria-hidden="true" />Ads</div>
      <div className="ads-glass">
        <nav className="ads-jump" aria-label="Ads" ref={rowRef}>
          {CHIPS.map((c) => {
            if (c.sep) return <span key={c.key} className="ads-sep" aria-hidden="true" />;
            const starting = c.door && busy === c.key;
            return (
              <button key={c.key} type="button" className={`ads-jc tone-${c.tone}${lit === c.key ? ' is-on' : ''}`}
                      disabled={c.door && !!busy} aria-current={lit === c.key ? 'page' : undefined}
                      title={c.door ? `Start a new advert ${c.label.toLowerCase()}` : undefined}
                      onClick={() => (c.door ? onNew(c.key) : onGo({ page: c.key }))}>
                <i aria-hidden="true" />{starting ? 'Starting…' : c.label}
              </button>
            );
          })}
        </nav>
      </div>
      {credits != null && <div className="ads-credits"><b>{Number(credits).toLocaleString()}</b> credits</div>}
    </div>
  );
}
