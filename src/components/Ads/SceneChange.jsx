// src/components/Ads/SceneChange.jsx
// Changing one scene after the advert is filmed (scene-change contract, 17 Dec 2026).
// On a filmed advert (stage shot or finished) a scene can still change, in three ways:
//   Correct the picture   POST …/scenes/<n>/fix {note}       202, a drawing job
//   Draw it again         POST …/scenes/<n>/redraw {note?}   202, a drawing job
//   Change what happens   PATCH …/scenes/<n>/action {action} 200 (at most 600 characters; 400 bad_action when empty)
// Undo and Approve work as before filming. After a change the scene's clip.changed is true: the
// old clip still plays and the film is untouched until a new take of that scene is filmed
// (POST …/scenes/<n>/reshoot). The take needs the scene approved with its picture ready (else 409
// not_ready), so Film a new take is only offered then. When the take is in, changed is false again.

import React, { useEffect, useRef, useState } from 'react';
import { adsApproveScene, adsError, adsFixScene, adsRedrawScene, adsReshoot, adsSceneAction, adsUndoScene } from './adsApi';
import { running } from './SceneParts';
import useAdChange from './useAdChange';
import { EndTools } from './EndParts';

export const MAX_NOTE = 600;
export const changedNow = (sc) => !!(sc && sc.clip && sc.clip.changed);
export const takeReady = (sc) => !!(sc && sc.approved && sc.picture && sc.picture.status === 'ready');
// May a filmed advert's scenes change now? Not while anything is being made (a drawing, a take, the finish).
export const canChange = (ad) => !!ad && ['shot', 'finished'].includes(ad.stage) && !running(ad);
export const CHANGED_SAYS = 'Changed: shoot a new take to see it';
export const APPROVE_FIRST = 'Approve this scene’s new picture first, then shoot its new take.';

const WAYS = [
  { key: 'fix', label: 'Correct the picture', says: 'Changes only what your note says. The rest of the picture stays.' },
  { key: 'redraw', label: 'Draw it again', says: 'A fresh picture from the scene’s words, with your note if you add one.' },
  { key: 'action', label: 'Change what happens', says: 'What happens in this scene. The new take is shot from it.' },
];

// The panel: three ways to change the scene, then Undo and Approve.
export function ChangeScene({ ad, sc, setAd, open: startOpen = false }) {
  const [open, setOpen] = useState(startOpen);
  const [way, setWay] = useState('fix');
  const [note, setNote] = useState('');
  const [action, setAction] = useState(sc.action || sc.what || '');
  const [done, setDone] = useState(null);
  const { busy, notes, run } = useAdChange(setAd);
  const p = sc.picture || {};
  const drawing = p.status === 'drawing';
  const stop = !canChange(ad) || !!busy || drawing;
  const said = note.trim();
  const act = action.trim();
  useEffect(() => { if (!open) setAction(sc.action || sc.what || ''); }, [open, sc.action, sc.what]);

  const finish = (line) => { setNote(''); setDone(line); };
  const fix = () => run('fix', async () => { const r = await adsFixScene(ad.id, sc.n, said); finish(null); return r; },
    'The fix couldn’t be started. Please try again.');
  const redraw = () => run('redraw', async () => { const r = await adsRedrawScene(ad.id, sc.n, said || undefined); finish(null); return r; },
    'The picture couldn’t be drawn again. Please try again.');
  const saveAction = () => run('action', async () => { const r = await adsSceneAction(ad.id, sc.n, act); finish('Saved. Shoot a new take to see it.'); return r; },
    'That couldn’t be saved. Please try again.');
  const undo = () => run('undo', () => adsUndoScene(ad.id, sc.n), 'That couldn’t be undone. Please try again.');
  const approve = () => run('ok', () => adsApproveScene(ad.id, sc.n), 'That couldn’t be approved. Please try again.');
  const problem = notes.fix || notes.redraw || notes.action || notes.undo || notes.ok;
  const w = WAYS.find((x) => x.key === way);

  return (
    <div className={`ads-sc-change${open ? ' is-open' : ''}`}>
      {!open ? (
        <button type="button" className="ads-button" onClick={() => { setOpen(true); setDone(null); }} disabled={!canChange(ad)}>
          Change this scene
        </button>
      ) : (
        <>
          <div className="ads-sc-head">
            <b>Change this scene</b>
            <button type="button" className="ads-link" onClick={() => setOpen(false)} disabled={!!busy}>Hide</button>
          </div>
          <div className="ads-sc-ways" role="radiogroup" aria-label="How should it change?">
            {WAYS.map((x) => (
              <button key={x.key} type="button" role="radio" aria-checked={way === x.key} className={way === x.key ? 'is-on' : undefined}
                      onClick={() => { setWay(x.key); setDone(null); }} disabled={!!busy}>{x.label}</button>
            ))}
          </div>
          <p className="ads-dim ads-sb-small">{w.says}</p>
          {way === 'action' ? (
            <>
              <label className="ads-sr" htmlFor={`ads-sc-act-${sc.n}`}>What happens in scene {sc.n}</label>
              <textarea id={`ads-sc-act-${sc.n}`} className="ads-sb-textarea" value={action} maxLength={MAX_NOTE} rows={4}
                        onChange={(e) => setAction(e.target.value)} disabled={stop} />
              <div className="ads-line">
                <button type="button" className="ads-button is-go" onClick={saveAction}
                        disabled={stop || !act || act === (sc.action || sc.what || '').trim()}>
                  {busy === 'action' ? 'Saving…' : 'Save what happens'}
                </button>
                <span className="ads-dim ads-sb-small">{action.length} / {MAX_NOTE}</span>
              </div>
            </>
          ) : (
            <>
              <label className="ads-sr" htmlFor={`ads-sc-note-${sc.n}`}>{way === 'fix' ? 'What should change?' : 'A note (optional)'}</label>
              <textarea id={`ads-sc-note-${sc.n}`} className="ads-sb-textarea" value={note} maxLength={MAX_NOTE} rows={3}
                        placeholder={way === 'fix' ? 'e.g. brighter morning light, keep the shelf' : 'Optional: what the new picture should have'}
                        onChange={(e) => setNote(e.target.value)} disabled={stop} />
              <div className="ads-line">
                {way === 'fix' ? (
                  <button type="button" className="ads-button is-go" onClick={fix} disabled={stop || !said || p.status !== 'ready'}
                          title={!said ? 'Say what should change first' : undefined}>
                    {busy === 'fix' ? 'Starting…' : 'Correct the picture'}
                  </button>
                ) : (
                  <button type="button" className="ads-button is-go" onClick={redraw} disabled={stop}>
                    {busy === 'redraw' ? 'Starting…' : 'Draw it again'}
                  </button>
                )}
                <span className="ads-dim ads-sb-small">Free. The advert stays as it is until the new take.</span>
              </div>
              {way === 'fix' && <EndTools ad={ad} sc={sc} setAd={setAd} disabled={stop} />}
            </>
          )}
        </>
      )}
      {(p.versions > 1 || (p.status === 'ready' && !sc.approved)) && (
        <div className="ads-line ads-sc-after">
          {p.status === 'ready' && !sc.approved && (
            <button type="button" className="ads-button ads-sb-approve is-sm" onClick={approve} disabled={stop}>
              {busy === 'ok' ? 'Saving…' : 'Approve the new picture'}
            </button>
          )}
          {p.versions > 1 && (
            <button type="button" className="ads-button is-sm" onClick={undo} disabled={stop}>{busy === 'undo' ? 'Going back…' : 'Undo last change'}</button>
          )}
        </div>
      )}
      {drawing && <span className="ads-sb-busy" role="status"><i className="ads-sb-spin" aria-hidden="true" />Drawing the new picture…</span>}
      {done && !drawing && !problem && <span className="ads-sc-done" role="status">{done}</span>}
      {problem && <div className="ads-alert" role="alert">{problem}</div>}
    </div>
  );
}

// Film a new take of one changed scene, from anywhere (the assistant's applied card): asked once,
// a people_new answer asks again with its own sentence.
export function FilmTakeButton({ ad, sc, setAd, className = 'ads-button is-go is-sm' }) {
  const [people, setPeople] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  if (!sc || !changedNow(sc)) return null;
  const left = ad.reshoots_left || 0;
  const send = async (confirm) => {
    setBusy(true); setError(null);
    try {
      const r = await adsReshoot(ad.id, sc.n, confirm);
      if (r && r.ad) setAd(r.ad);
      if (live.current) setPeople(null);
    } catch (e) {
      const body = (e && e.response && e.response.data) || {};
      if (!live.current) return;
      if (body.code === 'people_new') setPeople(body.error || adsError(e));
      else setError(adsError(e, 'The new take couldn’t be started. Please try again.'));
    } finally {
      if (live.current) setBusy(false);
    }
  };
  const filming = sc.clip && sc.clip.status === 'filming';
  if (filming) return <span className="ads-sb-busy" role="status"><i className="ads-sb-spin" aria-hidden="true" />Shooting the new take…</span>;
  return (
    <div className="ads-sc-take">
      {people ? (
        <div className="ads-sb-warnbox" role="alert">
          <span>{people}</span>
          <div className="ads-line">
            <button type="button" className="ads-button is-go is-sm" onClick={() => send(true)} disabled={busy}>{busy ? 'Starting…' : 'Yes, go ahead'}</button>
            <button type="button" className="ads-button is-sm" onClick={() => setPeople(null)} disabled={busy}>Not now</button>
          </div>
        </div>
      ) : takeReady(sc) ? (
        <button type="button" className={className} onClick={() => send(false)} disabled={busy || running(ad) || left <= 0}>
          {busy ? 'Starting…' : `Shoot a new take of scene ${sc.n}`}
        </button>
      ) : (
        <span className="ads-dim ads-sb-small">{sc.picture && sc.picture.status === 'drawing' ? 'The new picture is being drawn.' : APPROVE_FIRST}</span>
      )}
      {left <= 0 && <span className="ads-dim ads-sb-small">This advert has had all its new takes.</span>}
      {error && <span className="ads-as-cn" role="alert">{error}</span>}
    </div>
  );
}
