// src/components/Ads/DropMenu.jsx
// Where a picture of the user's goes on a scene (drop contract, 17 Dec 2026). When the scene already
// has a drawn picture and is a normal moment, a small menu opens where it was dropped:
//   Put it in the picture (first): an optional "Where?" line and chips for how it goes in, then
//   Use as the whole picture (never for the logo), and Cancel.
// A scene with no picture yet, or a label or screen close-up, takes the picture whole at once.

import React, { useState } from 'react';

export const AS = [
  { key: 'screen', label: 'Screen' },
  { key: 'product', label: 'Product' },
  { key: 'thing', label: 'Object' },
  { key: 'logo', label: 'Logo' },
  { key: 'character', label: 'Person' },
  { key: 'look', label: 'Look' },
];
// The menu is for a drawn, normal moment; anything else takes the picture whole at once.
export const needsMenu = (sc) => !!sc && sc.kind === 'montage' && !!sc.picture && sc.picture.status === 'ready' && !!sc.picture.url;
// The chip chosen at first, from the picture: the server guesses the same way when as is left out.
export function asGuess(u) {
  if (!u) return 'thing';
  if (u.role === 'logo') return 'logo';
  if (u.role === 'product') return 'product';
  if (u.role === 'brand') return 'look';
  if (/screen|shot|capture/i.test(u.name || '')) return 'screen';
  return 'thing';
}

export default function DropMenu({ up, n, busy = false, onInsert, onReplace, onCancel, className = '' }) {
  const [where, setWhere] = useState('');
  const [as, setAs] = useState(asGuess(up));
  const logo = up && up.role === 'logo';
  const id = `ads-dm-where-${n}`;
  return (
    <div className={`ads-dm ${className}`} role="dialog" aria-label={`Your picture on scene ${n}`}
         onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onCancel(); } }}>
      <div className="ads-dm-head">
        {up && (up.small_url || up.url) ? <img src={up.small_url || up.url} alt="" /> : null}
        <b>Scene {n}</b>
      </div>
      <div className="ads-dm-in">
        <label className="ads-bk-sr" htmlFor={id}>Where?</label>
        <input id={id} className="ads-dm-where" type="text" maxLength={200} value={where} autoFocus
               placeholder="Where? (e.g. on the laptop, in her hand)" onChange={(e) => setWhere(e.target.value)}
               onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onInsert({ where: where.trim(), as }); } }} />
        <div className="ads-dm-as" role="radiogroup" aria-label="It goes in as">
          {AS.map((a) => (
            <button key={a.key} type="button" role="radio" aria-checked={as === a.key} className={as === a.key ? 'is-on' : ''}
                    onClick={() => setAs(as === a.key ? null : a.key)}>{a.label}</button>
          ))}
        </div>
        <button type="button" className="ads-button is-go is-sm" disabled={busy} onClick={() => onInsert({ where: where.trim(), as })}>
          {busy ? 'Working…' : 'Put it in the picture'}
        </button>
      </div>
      <div className="ads-line ads-dm-foot">
        {!logo && <button type="button" className="ads-button is-sm" disabled={busy} onClick={onReplace}>Use as the whole picture</button>}
        <button type="button" className="ads-link" onClick={onCancel}>Cancel</button>
      </div>
      {logo && <small className="ads-dim">The logo goes into the picture, on a sign, a cup or a screen.</small>}
    </div>
  );
}
