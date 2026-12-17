// src/components/Ads/CommandBar.jsx
// The board's one command bar (owner, 17 Dec: layout A of "One-bar board ideas"). Everything that
// sat in rows above the scenes is one pill row: the step the advert is on, the cut style, the
// shot timeline, the seconds, "Your pictures", and what to do next (Draw, Stop, Watch the film).
// Each dropdown is a BarMenu: a pill that opens a panel under it. Only one is open at a time; a
// click outside or Escape closes it.
//
// A closed panel stays in the page, hidden by its class (ads.css .ads-cmd-pop:not(.is-open)), so
// what it holds keeps its state and its words can still be found by screen-reader search.

import React, { useEffect, useRef } from 'react';

export function Chevron() {
  return (
    <svg className="ads-cmd-chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

export function BarMenu({ id, open, onOpen, label, title, children, align = 'start', wide = false, disabled = false, className = '' }) {
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) onOpen(null); };
    const esc = (e) => { if (e.key === 'Escape') onOpen(null); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open, onOpen]);
  return (
    <div ref={box} className={`ads-cmd-menu ${className}`}>
      <button type="button" className={`ads-cmd-pill${open ? ' is-open' : ''}`} aria-expanded={open} aria-controls={`ads-cmd-${id}`}
              title={title} disabled={disabled} onClick={() => onOpen(open ? null : id)}>
        {label}<Chevron />
      </button>
      <div id={`ads-cmd-${id}`} className={`ads-cmd-pop is-${align}${wide ? ' is-wide' : ''}${open ? ' is-open' : ''}`}>
        {children}
      </div>
    </div>
  );
}
