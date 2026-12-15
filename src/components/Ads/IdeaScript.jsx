// src/components/Ads/IdeaScript.jsx
// The idea door, step 4: the script for the chosen idea. Copied from the old Ad setup: the
// timeline (one segment per VISUAL: block, then the studio's end card), the script with each kind
// of line styled, and a note for a rewrite. Changes after that go through the assistant (script
// cards), like any other door; then the scenes are planned.

import React from 'react';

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

export default function IdeaScript({ ad, concept, busy, note, setNote, onWrite }) {
  const script = ad.script || '';
  const length = ad.length || 15;
  const endCard = ad.end_card_seconds || 3;
  const film = ad.film_seconds || length - endCard;
  const beats = visualBeats(script);
  if (!concept) return <div className="ads-tk-box"><p className="ads-dim">Choose an idea first.</p></div>;
  return (
    <div className="ads-id-step">
      <div className="ads-tk-box">
        <h2>{concept.title}</h2>
        <p className="ads-tk-lead">{film} seconds of film, then the studio’s {endCard}-second end card with your logo, offer and call to action.</p>
        {busy === 'script' ? (
          <div className="ads-id-skelin is-tall" aria-busy="true" aria-label="Writing the script" />
        ) : script ? (
          <>
            <div className="ads-id-timeline">
              <span className="ads-id-label">Timeline · {length} s</span>
              <div className="ads-id-tl">
                <div className="ads-id-tlfilm" style={{ flex: film }}>
                  {(beats.length ? beats : ['The film']).map((b, i) => <span className="ads-id-seg" key={i} title={b}><b>{b}</b></span>)}
                </div>
                <span className="ads-id-seg is-card" style={{ flex: endCard }} title="Drawn by the studio after the film"><b>End card</b></span>
              </div>
              <div className="ads-id-tlcap" aria-hidden="true">
                <span style={{ flex: film }}>0 s</span>
                <span className="ads-id-tlend" style={{ flex: endCard }}><span>{film} s</span><span>{length} s</span></span>
              </div>
            </div>
            <div className="ads-id-script" aria-label="The script">
              {script.split('\n').map((l, i) => <ScriptLine line={l} key={i} />)}
            </div>
          </>
        ) : (
          <div className="ads-id-pitch">
            <span className="ads-id-hook">{concept.hook}</span>
            <p>{concept.story}</p>
          </div>
        )}
        <div className="ads-id-noterow">
          <label className="ads-bk-sr" htmlFor="ads-id-snote">A note for the script</label>
          <input id="ads-id-snote" className="ads-id-input" type="text" maxLength={600} value={note}
                 placeholder={script ? 'A note for a rewrite, e.g. make the line funnier' : 'Optional note, e.g. no dialogue, a narrator only'}
                 onChange={(e) => setNote(e.target.value)} />
          {script && (
            <button type="button" className="ads-button is-sm" disabled={!!busy} onClick={onWrite}>
              {busy === 'script' ? 'Writing…' : 'Rewrite'}
            </button>
          )}
        </div>
        {script && <small className="ads-dim">For smaller changes, ask the assistant: it offers each change as a card to apply.</small>}
      </div>
    </div>
  );
}
