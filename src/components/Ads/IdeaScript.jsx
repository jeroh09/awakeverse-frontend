// src/components/Ads/IdeaScript.jsx
// The idea door, step 4: the script for the chosen idea. Copied from the old Ad setup: the
// timeline (one segment per VISUAL: block, then the studio's end card), the script with each kind
// of line styled, and a note for a rewrite. Edit opens the script as a sheet the user changes by hand
// (ScriptPaper, 17 Dec); the assistant still offers its changes as cards. Then the scenes are planned.

import React, { useState } from 'react';
import { Band } from './IdeaCards';
import ScriptPaper from './ScriptPaper';

// The script's VISUAL: blocks, for the timeline (labels only: the real timings come with the plan).
export const visualBeats = (script) => String(script || '').split('\n')
  .map((l) => l.trim()).filter((l) => /^VISUAL:/i.test(l))
  .map((l) => l.replace(/^VISUAL:\s*/i, '').split(/[.;:]/)[0].trim()).filter(Boolean);

const HEADER = /^(TITLE|FORMAT|PACING|WORLD|CHARACTERS|LOCATIONS):/;
export function ScriptLine({ line }) {
  const t = line.trim();
  if (HEADER.test(t)) {
    const i = t.indexOf(':');
    return <div><span className="ads-id-sch">{t.slice(0, i + 1)}</span>{t.slice(i + 1)}</div>;
  }
  if (/^\[.*\]/.test(t)) return <div className="ads-id-sct">{line}</div>;
  if (/^VISUAL:/i.test(t)) return <div><span className="ads-id-scv">VISUAL:</span>{t.slice(7)}</div>;
  if (t && t === t.toUpperCase() && /[A-Z]/.test(t) && t.length < 48) return <div className="ads-id-scs">{line}</div>;
  if (/^[A-Z][A-Z .'-]+(?: \(V\.O\.\))?:/.test(t)) {
    const i = t.indexOf(':');
    return <div><span className="ads-id-scs">{t.slice(0, i + 1)}</span>{t.slice(i + 1)}</div>;
  }
  return <div>{line || ' '}</div>;
}

export default function IdeaScript({ ad, setAd, concept, index = 0, busy, note, setNote, onWrite, onChange, onDirty = () => {}, locked = false }) {
  const [editing, setEditing] = useState(false);
  const script = ad.script || '';
  const length = ad.length || 15;
  const endCard = ad.end_card_seconds || 3;
  const film = ad.film_seconds || length - endCard;
  const beats = visualBeats(script);
  if (!concept) return <p className="ads-dim">Choose an idea first.</p>;
  return (
    <div className="ads-id-step">
      <div className="ads-id-pickd">
        <Band i={index} className="ads-id-pickart" />
        <span><b>{concept.title}</b><small>{concept.hook}</small></span>
        {onChange && <button type="button" className="ads-link" disabled={!!busy} onClick={onChange}>Change idea</button>}
      </div>
      {busy === 'script' ? (
        <div className="ads-id-skelin is-tall" aria-busy="true" aria-label="Writing the script" />
      ) : script ? (
        <>
          <div className="ads-id-timeline">
            <div className="ads-id-tl">
              <div className="ads-id-tlfilm" style={{ flex: film }}>
                {(beats.length ? beats : ['The advert']).map((b, i) => <span className="ads-id-seg" key={i} title={b}><b>{b}</b></span>)}
              </div>
              <span className="ads-id-seg is-card" style={{ flex: endCard }} title="Drawn by the studio after the advert"><b>End card</b></span>
            </div>
            <div className="ads-id-tlcap" aria-hidden="true">
              <span style={{ flex: film }}>0 s</span>
              <span className="ads-id-tlend" style={{ flex: endCard }}><span>{film} s</span><span>{length} s</span></span>
            </div>
          </div>
          {editing && !locked ? (
            <ScriptPaper ad={ad} setAd={setAd} onDirty={onDirty} onSaved={() => setEditing(false)}
                         onCancel={() => { setEditing(false); onDirty(false); }} />
          ) : (
            <div className="ads-id-script" aria-label="The script">
              {script.split('\n').map((l, i) => <ScriptLine line={l} key={i} />)}
            </div>
          )}
        </>
      ) : (
        <div className="ads-id-box">
          <p className="ads-dim">{film} seconds of advert, then a {endCard}-second end card with your logo and offer. Add a note first if you like.</p>
        </div>
      )}
      <div className="ads-id-noterow">
        <label className="ads-bk-sr" htmlFor="ads-id-snote">A note for the script</label>
        <input id="ads-id-snote" className="ads-id-input" type="text" maxLength={600} value={note}
               placeholder={script ? 'A note for a rewrite, e.g. make the line funnier' : 'Optional note, e.g. no dialogue, a narrator only'}
               onChange={(e) => setNote(e.target.value)} />
        {script && !busy && !locked && !editing && setAd && (
          <button type="button" className="ads-button is-sm" onClick={() => setEditing(true)}>Edit</button>
        )}
        {script && (
          <button type="button" className="ads-button is-sm" disabled={!!busy || editing} onClick={onWrite}>
            {busy === 'script' ? 'Writing…' : 'Rewrite'}
          </button>
        )}
      </div>
      {script && <small className="ads-dim">Edit it yourself, or ask the assistant: it offers each change as a card.</small>}
    </div>
  );
}
