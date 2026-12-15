// src/components/Ads/SceneSheet.jsx
// One scene shown large, to correct it (contract section 7). Fix it: an edit of this picture that
// changes only what the note says. Draw it again: a new picture from the scene's words (the note
// is optional). Undo: back to the picture before. Each new picture unapproves the scene, and a
// failed change keeps the picture it had, with the reason in its note. Nothing here is filmed.
// "Use one of my pictures" puts one of the advert's checked pictures (not the logo) on the scene.
// "Ask the assistant" closes the sheet and starts a message about this scene.
// The scene is read from the advert each time, so a picture that lands while open shows at once.

import React, { useState } from 'react';
import AdsSheet from './AdsSheet';
import { adsApproveScene, adsFixScene, adsRedrawScene, adsSceneFromUpload, adsUnapproveScene, adsUndoScene } from './adsApi';
import { filmingBegun } from './adsStages';
import { KIND, ScenePicture, drawingNow } from './SceneParts';
import useAdChange from './useAdChange';

const MAX_NOTE = 600;

export default function SceneSheet({ ad, n, setAd, onClose, onAsk }) {
  const sc = (ad.scenes || []).find((x) => x.n === n);
  const [note, setNote] = useState('');
  const [mine, setMine] = useState(false);
  const { busy, notes, run } = useAdChange(setAd);
  if (!sc) return null;
  const p = sc.picture || {};
  const kind = KIND[sc.kind] || KIND.montage;
  const locked = filmingBegun(ad);
  const drawing = drawingNow(ad);
  const ready = p.status === 'ready' || (p.status === 'failed' && !!p.url);
  const stop = locked || drawing || !!busy || ad.scenes_stale;
  const said = note.trim();
  const own = (ad.uploads || []).filter((u) => ['ready', 'painted'].includes(u.status) && u.role !== 'logo' && u.url);

  const fix = () => run('fix', async () => { const r = await adsFixScene(ad.id, n, said); setNote(''); return r; },
    'The fix couldn’t be started. Please try again.');
  const redraw = () => run('redraw', async () => { const r = await adsRedrawScene(ad.id, n, said || undefined); setNote(''); return r; },
    'The picture couldn’t be drawn again. Please try again.');
  const undo = () => run('undo', () => adsUndoScene(ad.id, n), 'That couldn’t be undone. Please try again.');
  const approve = () => run('ok', () => (sc.approved ? adsUnapproveScene(ad.id, n) : adsApproveScene(ad.id, n)),
    'That couldn’t be changed. Please try again.');
  const takeMine = (u) => run('mine', async () => { const r = await adsSceneFromUpload(ad.id, n, u.id); setMine(false); return r; },
    'That picture couldn’t be used. Please try again.');
  const said409 = notes.fix || notes.redraw || notes.undo || notes.ok || notes.mine;

  return (
    <AdsSheet title={`Scene ${n}`} onClose={onClose} labelId="ads-sb-sheet-title" className="ads-sb-sheet">
      <div className="ads-sb-sh">
        <div className="ads-sb-shpics">
          <div className="ads-sb-shpic"><ScenePicture sc={sc} big /></div>
          {p.end_url && p.status === 'ready' && (
            <div className="ads-sb-end">
              <img src={p.end_url} alt={`Scene ${n}: where the push-in ends`} />
              <span>The push-in ends here</span>
            </div>
          )}
        </div>
        <div className="ads-sb-shside">
          <div className="ads-line">
            <span className={`ads-tag tone-${kind.tone}`}>{kind.label}</span>
            {sc.seconds ? <span className="ads-tag">{sc.seconds} s</span> : null}
            {sc.approved && <span className="ads-tag tone-aqua">✓ Approved</span>}
            {p.versions > 1 && <span className="ads-tag">Drawn {p.versions}×</span>}
          </div>
          <p className="ads-sb-shwhat">{sc.what}</p>
          <p className="ads-dim ads-sb-small">{kind.says}</p>
          {sc.line && sc.line.text && <div className="ads-sb-line"><b>{sc.line.name || sc.line.speaker}</b>{sc.line.text}</div>}
          {p.note && <div className={p.status === 'failed' ? 'ads-alert' : 'ads-note'} role="status">{p.note}</div>}
          {locked ? (
            <div className="ads-note">The scenes are fixed once filming has begun.</div>
          ) : (
            <>
              {ad.scenes_stale && <div className="ads-alert" role="alert">The script changed. Plan the scenes again before changing a picture.</div>}
              <label className="ads-sb-label" htmlFor="ads-sb-note">What should change?</label>
              <textarea id="ads-sb-note" className="ads-sb-textarea" value={note} maxLength={MAX_NOTE} rows={3}
                        placeholder="Say what must change and what must stay. For example: brighter morning light, keep the shelf as it is."
                        onChange={(e) => setNote(e.target.value)} disabled={stop} />
              <div className="ads-line">
                <button type="button" className="ads-button is-go" onClick={fix} disabled={stop || !said || p.status !== 'ready'}
                        title={!said ? 'Say what should change first' : undefined}>
                  {busy === 'fix' ? 'Starting…' : 'Fix it'}
                </button>
                <button type="button" className="ads-button" onClick={redraw} disabled={stop}>
                  {busy === 'redraw' ? 'Starting…' : 'Draw it again'}
                </button>
                {p.versions > 1 && (
                  <button type="button" className="ads-button" onClick={undo} disabled={stop}>{busy === 'undo' ? 'Going back…' : 'Undo last change'}</button>
                )}
              </div>
              <p className="ads-dim ads-sb-small">A fix keeps the picture and changes only what your note says. Drawing again starts fresh. Nothing is filmed.</p>
              {own.length > 0 && (
                <div className="ads-sb-mine">
                  <button type="button" className="ads-link" aria-expanded={mine} onClick={() => setMine((m) => !m)} disabled={stop}>
                    {mine ? 'Hide my pictures' : 'Use one of my pictures'}
                  </button>
                  {mine && (
                    <div className="ads-sb-minerow">
                      {own.map((u) => (
                        <button key={u.id} type="button" onClick={() => takeMine(u)} disabled={stop} aria-label={`Use ${u.name || 'this picture'} for scene ${n}`}>
                          <img src={u.small_url || u.url} alt="" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {said409 && <div className="ads-alert" role="alert">{said409}</div>}
              <div className="ads-sb-shfoot">
                <button type="button" className="ads-link" onClick={() => onAsk(n)}>Ask the assistant about this scene</button>
                <button type="button" className={`ads-button${sc.approved ? '' : ' ads-sb-approve'}`} onClick={approve}
                        disabled={locked || !!busy || !ready || p.status !== 'ready'}>
                  {busy === 'ok' ? 'Saving…' : sc.approved ? 'Not yet' : 'Approve'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </AdsSheet>
  );
}
