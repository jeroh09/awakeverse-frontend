// src/components/Ads/IdeaLook.jsx
// The idea door, step 2: pick a look. Copied from the old Ad setup: lenses grouped as an era, a
// city, a form or a feeling, up to three (the server's `max`), plus one of the user's own. None is
// fine: then three different ones are chosen. Lenses shape the craft, never who the people are.

import React, { useEffect, useState } from 'react';
import { adsSaveLenses } from './adsApi';
import { lensImage, lensSwatch } from './adsLensArt';

export function lensIndex(catalogue) {
  const m = {};
  ((catalogue && catalogue.groups) || []).forEach((g) => (g.lenses || []).forEach((l) => { m[l.key] = l; }));
  return m;
}

export default function IdeaLook({ ad, catalogue, run, busy }) {
  const idea = ad.idea || {};
  const sel = idea.lenses || { keys: [], custom: '' };
  const keys = sel.keys || [];
  const groups = (catalogue && catalogue.groups) || [];
  const max = (catalogue && catalogue.max) || 3;
  const used = keys.length + (sel.custom ? 1 : 0);
  const byKey = lensIndex(catalogue);
  const [tab, setTab] = useState(null);
  const [custom, setCustom] = useState(sel.custom || '');
  const [broken, setBroken] = useState({});
  useEffect(() => { setCustom(sel.custom || ''); }, [sel.custom]);
  const shown = tab || (groups[0] && groups[0].key);
  const group = groups.find((g) => g.key === shown);
  const waiting = !!busy;

  const toggle = (key) => {
    const next = keys.includes(key) ? keys.filter((k) => k !== key) : (used < max ? [...keys, key] : keys);
    if (next === keys) return;
    run('save', () => adsSaveLenses(ad.id, { keys: next, custom: sel.custom || '' }));
  };
  const saveCustom = () => {
    if (custom.trim() === (sel.custom || '')) return;
    run('save', () => adsSaveLenses(ad.id, { keys, custom: custom.trim() }));
  };

  return (
    <div className="ads-id-step">
      <div className="ads-tk-box">
        <h2>Pick a look</h2>
        <p className="ads-tk-lead">A look shapes the craft: colour, light, rhythm and how the story is told, never who your people
          are. Up to {max}, or none and three different ones are chosen for you.</p>
        {!catalogue && <p className="ads-dim">Loading the looks…</p>}
        {groups.length > 0 && (
          <div className="ads-id-pills" role="tablist" aria-label="Kinds of look">
            {groups.map((g) => (
              <button key={g.key} type="button" role="tab" aria-selected={shown === g.key} className={shown === g.key ? 'is-on' : ''}
                      onClick={() => setTab(g.key)}>{g.label}</button>
            ))}
          </div>
        )}
        <div className="ads-id-lenses">
          {(group ? group.lenses : []).map((l) => {
            const on = keys.includes(l.key);
            const full = !on && used >= max;
            const src = lensImage(l);
            const img = src && !broken[l.key] ? src : null;
            return (
              <button key={l.key} type="button" className={`ads-id-lens${on ? ' is-on' : ''}`} aria-pressed={on}
                      disabled={waiting || full} onClick={() => toggle(l.key)}
                      title={full ? `You can pick ${max}. Remove one first` : `${l.label}: ${l.hint}`}>
                <span className="ads-id-lensart" aria-hidden="true">
                  {img ? <img src={img} alt="" loading="lazy" onError={() => setBroken((b) => ({ ...b, [l.key]: true }))} />
                    : lensSwatch(l.key).map((c, i) => <i key={i} style={{ background: c }} />)}
                </span>
                <span className="ads-id-lensb"><b>{l.label}</b><small>{l.hint}</small></span>
                {on && <span className="ads-id-tick" aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>
        <div className="ads-id-chosen">
          <span className="ads-id-label">Chosen · {used} of {max}</span>
          {keys.map((k) => (
            <span className="ads-id-tok" key={k}>{(byKey[k] && byKey[k].label) || k}
              <button type="button" disabled={waiting} onClick={() => toggle(k)} aria-label={`Remove ${(byKey[k] && byKey[k].label) || k}`}>×</button>
            </span>
          ))}
          {sel.custom && <span className="ads-id-tok">{sel.custom}</span>}
          {!used && <small className="ads-dim">None yet. That’s fine.</small>}
        </div>
        <div className="ads-id-field is-wide">
          <label htmlFor="ads-id-custom">Your own look<small> · optional: an era, a place, a form or a feeling</small></label>
          <input id="ads-id-custom" className="ads-id-input" type="text" maxLength={80} value={custom}
                 placeholder="e.g. a Victorian music hall, a midnight market"
                 disabled={waiting || (!sel.custom && used >= max)}
                 onChange={(e) => setCustom(e.target.value)} onBlur={saveCustom}
                 onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
        </div>
      </div>
    </div>
  );
}
