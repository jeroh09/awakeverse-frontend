// src/components/Ads/EndParts.jsx
// Start and end pictures (merged ads set, 18 Dec 2026, section 1). In the story, flowing and
// freeform cuts every moment is shot from a start picture to an end picture; fast is unchanged.
// Each scene has:
//   end          how the moment ends, in words ("" = it ends as it starts)
//   end_picture  { status: waiting | drawing | ready | failed, url, small_url, note, versions }
//   ends_on      "next" (it flows into the next scene's picture), "own" (its own end picture) or null
// The card shows start → end side by side (or "→ flows into scene N+1"); the scene's sheet has
// How it ends (PATCH …/end, which draws nothing) and the end picture's own Correct and Draw again
// (fix / redraw with which: "end"). Undo on the start picture brings back the end drawn with it.

import React, { useEffect, useState } from 'react';
import { adsFixScene, adsRedrawScene, adsSceneEnd } from './adsApi';
import useAdChange from './useAdChange';

export const END_STYLES = ['story', 'flowing', 'freeform'];
export const MAX_END = 600;
export const endsAllowed = (ad) => !!ad && END_STYLES.includes(ad.cut_style);
export const ownEnd = (sc) => !!sc && sc.ends_on === 'own' && !!sc.end_picture;
export const endDrawing = (sc) => ownEnd(sc) && sc.end_picture.status === 'drawing';
// A scene whose end picture still has to be drawn (Draw draws any end that is missing).
export const endMissing = (sc) => ownEnd(sc) && (sc.end_picture.status === 'waiting' || (sc.end_picture.status === 'failed' && !sc.end_picture.url));

// The end picture in its states, as ScenePicture does the start.
export function EndPicture({ sc, big = false }) {
  const p = sc.end_picture || {};
  const url = big ? (p.url || p.small_url) : (p.small_url || p.url);
  return (
    <>
      {url
        ? <img src={url} alt={`Scene ${sc.n}, how it ends: ${sc.end}`} className={p.status === 'drawing' ? 'is-dim' : undefined} />
        : <span className="ads-sb-empty" aria-hidden="true" />}
      {p.status === 'drawing' && (
        <span className="ads-sb-veil" role="status"><i className="ads-sb-spin" aria-hidden="true" />{url ? 'Drawing the end again…' : 'Drawing the end…'}</span>
      )}
      {p.status === 'waiting' && !url && <span className="ads-sb-veil is-calm">End not drawn yet</span>}
      {p.status === 'failed' && <span className="ads-sb-veil is-warn">{url ? 'The change didn’t work' : 'The end couldn’t be drawn'}</span>}
    </>
  );
}

// On a card: the end half beside the start, or where the moment flows to.
export function FlowsInto({ sc }) {
  if (sc.ends_on !== 'next') return null;
  return <span className="ads-end-flows">→ flows into scene {sc.n + 1}</span>;
}

// In the scene's sheet (and in Change this scene once shot): how it ends, and the end picture's tools.
export function EndTools({ ad, sc, setAd, disabled = false }) {
  const [end, setEnd] = useState(sc.end || '');
  const [note, setNote] = useState('');
  const { busy, notes, run } = useAdChange(setAd);
  useEffect(() => { setEnd(sc.end || ''); }, [sc.n, sc.end]);
  if (!endsAllowed(ad) || sc.kind !== 'montage') return null;
  const p = sc.end_picture || {};
  const own = ownEnd(sc);
  const drawing = p.status === 'drawing';
  const stop = disabled || !!busy || drawing;
  const said = note.trim();
  const changedEnd = end.trim() !== (sc.end || '').trim();

  const save = () => run('end', () => adsSceneEnd(ad.id, sc.n, end.trim()), 'How it ends couldn’t be saved. Please try again.');
  const fix = () => run('endfix', async () => { const r = await adsFixScene(ad.id, sc.n, said, { which: 'end' }); setNote(''); return r; },
    'The end picture couldn’t be corrected. Please try again.');
  const redraw = () => run('endredraw', async () => { const r = await adsRedrawScene(ad.id, sc.n, said || undefined, { which: 'end' }); setNote(''); return r; },
    'The end picture couldn’t be drawn. Please try again.');
  const problem = notes.end || notes.endfix || notes.endredraw;

  return (
    <div className="ads-end-tools" role="group" aria-label={`Scene ${sc.n}: how it ends`}>
      <b className="ads-sb-label">How it ends</b>
      {sc.ends_on === 'next' && <p className="ads-dim ads-sb-small">It flows into scene {sc.n + 1}: the moment ends on that scene’s picture.</p>}
      <label className="ads-sr" htmlFor={`ads-end-${sc.n}`}>How scene {sc.n} ends</label>
      <textarea id={`ads-end-${sc.n}`} className="ads-sb-textarea ads-end-text" rows={2} maxLength={MAX_END} value={end}
                placeholder="e.g. she lifts the cup to her lips. Leave empty to end as it starts."
                onChange={(e) => setEnd(e.target.value)} disabled={disabled || !!busy} />
      <div className="ads-line">
        <button type="button" className="ads-button is-sm" onClick={save} disabled={disabled || !!busy || !changedEnd}>
          {busy === 'end' ? 'Saving…' : end.trim() ? 'Save how it ends' : 'Clear the end'}
        </button>
        <span className="ads-dim ads-sb-small">Saving draws nothing.</span>
      </div>
      {own && (
        <div className="ads-end-pic">
          <span className="ads-end-th"><EndPicture sc={sc} big /></span>
          <div className="ads-end-side">
            {p.note && <span className={p.status === 'failed' ? 'ads-sb-note' : 'ads-dim ads-sb-small'} role="status">{p.note}</span>}
            {p.status === 'ready' && (
              <>
                <label className="ads-sr" htmlFor={`ads-endnote-${sc.n}`}>What should change in the end picture?</label>
                <input id={`ads-endnote-${sc.n}`} className="ads-id-input" type="text" maxLength={MAX_END} value={note}
                       placeholder="What should change in the end picture?" onChange={(e) => setNote(e.target.value)} disabled={stop} />
              </>
            )}
            <div className="ads-line">
              {p.status === 'ready' && (
                <button type="button" className="ads-button is-sm is-go" onClick={fix} disabled={stop || !said}>
                  {busy === 'endfix' ? 'Starting…' : 'Correct'}
                </button>
              )}
              <button type="button" className="ads-button is-sm" onClick={redraw} disabled={stop}>
                {busy === 'endredraw' ? 'Starting…' : p.url ? 'Draw again' : 'Draw the end picture'}
              </button>
            </div>
          </div>
        </div>
      )}
      {problem && <div className="ads-alert" role="alert">{problem}</div>}
    </div>
  );
}
