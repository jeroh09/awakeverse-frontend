// src/components/Ads/KitParts.jsx
// The pieces the Brand kit page is made of. Every field saves itself: text when you leave the
// field (or press Enter on a one-line field), a colour a moment after you stop moving the picker,
// a choice or a switch at once.

import React, { useEffect, useRef, useState } from 'react';

// A stable id for a label and its field (works on any React version).
let lastId = 0;
function useLocalId() {
  const id = useRef(null);
  if (id.current === null) { lastId += 1; id.current = `ads-bk-${lastId}`; }
  return id.current;
}

const HEX = /^#[0-9A-Fa-f]{6}$/;
export const isHex = (v) => HEX.test(String(v || ''));

// One category of the kit: a card with a ring in its colour.
export function KitSection({ tone, title, hint, wide = false, children, aside = null }) {
  const id = useLocalId();
  return (
    <div className={`ads-bk-sec tone-${tone}${wide ? ' is-wide' : ''}`} role="group" aria-labelledby={id}>
      <div className="ads-bk-sechead">
        <span className="ads-bk-dot" aria-hidden="true" />
        <h2 id={id}>{title}</h2>
        {aside}
      </div>
      {hint && <p className="ads-bk-hint">{hint}</p>}
      {children}
    </div>
  );
}

// A text field that saves when you leave it, if it changed.
export function KitText({ label, value, onSave, multiline = false, maxLength = 160, placeholder = '', hint = null, big = false }) {
  const id = useLocalId();
  const [draft, setDraft] = useState(value || '');
  const editing = useRef(false);
  useEffect(() => { if (!editing.current) setDraft(value || ''); }, [value]);
  const save = () => {
    editing.current = false;
    const next = draft.trim();
    if (next !== (value || '').trim()) onSave(next);
    else setDraft(value || '');
  };
  const common = {
    id, value: draft, maxLength, placeholder,
    className: `ads-bk-input${big ? ' is-big' : ''}`,
    onFocus: () => { editing.current = true; },
    onChange: (e) => setDraft(e.target.value),
    onBlur: save,
  };
  return (
    <div className="ads-bk-field">
      <label htmlFor={id} className={big ? 'ads-bk-sr' : 'ads-bk-label'}>{label}</label>
      {multiline
        ? <textarea rows={3} {...common} />
        : <input type="text" {...common} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setDraft(value || ''); editing.current = false; } }} />}
      {hint && <small className="ads-bk-small">{hint}</small>}
    </div>
  );
}

// A colour: the picker and its #RRGGBB, kept in step. The picker saves a moment after it stops
// moving; the typed one when you leave the field, if it is a colour.
export function KitColour({ label, value, onSave, onClear = null, note = null }) {
  const id = useLocalId();
  const [draft, setDraft] = useState(value || '');
  const [bad, setBad] = useState(false);
  const timer = useRef(null);
  useEffect(() => { setDraft(value || ''); setBad(false); }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const fromPicker = (v) => {
    setDraft(v.toUpperCase()); setBad(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { if (v.toUpperCase() !== String(value || '').toUpperCase()) onSave(v.toUpperCase()); }, 450);
  };
  const fromText = () => {
    let v = draft.trim();
    if (v && !v.startsWith('#')) v = `#${v}`;
    if (!v || v.toUpperCase() === String(value || '').toUpperCase()) { setDraft(value || ''); setBad(false); return; }
    if (!isHex(v)) { setBad(true); return; }
    onSave(v.toUpperCase());
  };
  return (
    <div className="ads-bk-field">
      <label htmlFor={id} className="ads-bk-label">{label}</label>
      <div className="ads-bk-colour">
        <input type="color" aria-label={`${label}: pick`} value={isHex(draft) ? draft : (value || '#000000')}
               onChange={(e) => fromPicker(e.target.value)} />
        <input id={id} type="text" className="ads-bk-input is-hex" value={draft} placeholder="None" maxLength={7}
               aria-invalid={bad || undefined} onChange={(e) => { setDraft(e.target.value); setBad(false); }} onBlur={fromText}
               onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
        {onClear && value && <button type="button" className="ads-link" onClick={onClear}>Clear</button>}
      </div>
      {bad && <small className="ads-bk-small is-bad" role="alert">Use a colour like #1F3A2E.</small>}
      {!bad && note && <small className="ads-bk-small">{note}</small>}
    </div>
  );
}

// One of a few choices, each with a line saying what it does.
export function KitChoice({ legend, options, value, onChange }) {
  const name = useLocalId();
  return (
    <fieldset className="ads-bk-choice">
      <legend className="ads-bk-label">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className={`ads-bk-option${value === o.value ? ' is-on' : ''}`}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span><b>{o.label}</b>{o.text && <small>{o.text}</small>}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function KitSwitch({ label, checked, onChange }) {
  return (
    <label className="ads-bk-switch">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="ads-bk-knob" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

// The logo: shown on a chequered ground when it has see-through parts, its own colours offered as
// the brand colour, and an upload that first asks that it is the user's to use.
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const LOGO_MAX = 5 * 1024 * 1024;
export function KitLogo({ logo, onUpload, onRemove, onUseColour }) {
  const [mine, setMine] = useState(false);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const file = useRef(null);
  const chosen = async (f) => {
    if (!f) return;
    if (!LOGO_TYPES.includes(f.type)) { setProblem('Use a PNG, JPEG or WebP.'); return; }
    if (f.size > LOGO_MAX) { setProblem('That file is bigger than 5 MB.'); return; }
    setProblem(null); setBusy(true);
    try { await onUpload(f); } finally { setBusy(false); if (file.current) file.current.value = ''; }
  };
  return (
    <div className="ads-bk-logo">
      <div className={`ads-bk-logobox${logo && logo.alpha ? ' is-clear' : ''}`}>
        {logo && logo.url ? <img src={logo.url} alt="Your logo" /> : <span className="ads-dim">No logo yet. The end card shows your name&rsquo;s initials.</span>}
      </div>
      {logo && Array.isArray(logo.colors) && logo.colors.length > 0 && (
        <div className="ads-bk-logocols">
          <small className="ads-bk-small">Colours in your logo:</small>
          {logo.colors.map((c) => (
            <button key={c} type="button" className="ads-bk-swatch" style={{ '--sw': c }} onClick={() => onUseColour(c)}
                    title={`Use ${c} as the brand colour`} aria-label={`Use ${c} as the brand colour`} />
          ))}
        </div>
      )}
      <label className="ads-bk-check">
        <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
        <span>This logo is ours to use.</span>
      </label>
      <div className="ads-line">
        <input ref={file} type="file" accept={LOGO_TYPES.join(',')} hidden onChange={(e) => chosen(e.target.files && e.target.files[0])}
               data-testid="ads-bk-logo-file" />
        <button type="button" className="ads-button is-sm" disabled={!mine || busy} onClick={() => file.current && file.current.click()}>
          {busy ? 'Saving…' : logo ? 'Change the logo' : 'Add a logo'}
        </button>
        {logo && <button type="button" className="ads-link" onClick={onRemove} disabled={busy}>Remove</button>}
      </div>
      <small className="ads-bk-small">PNG, JPEG or WebP, 5 MB at most. A PNG with a see-through background looks best.</small>
      {problem && <small className="ads-bk-small is-bad" role="alert">{problem}</small>}
    </div>
  );
}
