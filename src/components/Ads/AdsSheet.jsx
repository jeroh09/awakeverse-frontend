// src/components/Ads/AdsSheet.jsx
// A small dialog over the Ads screens ("Learn more", watching an old advert). Portalled to
// <body>, as the app's other popups are. Closes on Close, the backdrop or Esc.

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function AdsSheet({ title, onClose, children, wide = false, labelId = 'ads-sheet-title', className = '' }) {
  const box = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    const back = document.activeElement;
    if (box.current) box.current.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      if (back && typeof back.focus === 'function') back.focus();
    };
  }, []);
  return createPortal(
    <div className="ads-root-sheet ads-sheet-scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`ads-sheet${wide ? ' is-wide' : ''}${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-labelledby={labelId}
           tabIndex={-1} ref={box}>
        <div className="ads-sheet-head">
          <h2 id={labelId}>{title}</h2>
          <button type="button" className="ads-button is-sm" onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
