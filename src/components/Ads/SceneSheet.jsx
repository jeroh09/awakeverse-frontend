// src/components/Ads/SceneSheet.jsx
// One scene shown large, to correct it (contract section 7). Fix it: an edit of this picture that
// changes only what the note says. Draw it again: a new picture from the scene's words (the note
// is optional). Undo: back to the picture before. Each new picture unapproves the scene, and a
// failed change keeps the picture it had, with the reason in its note. Nothing here is filmed.
// "Use one of my pictures" puts one of the advert's checked pictures on the scene: into its drawn
// picture or as the whole picture (DropMenu, 17 Dec); the logo only goes into a drawn picture.
// "Ask the assistant" closes the sheet and starts a message about this scene.
// The scene is read from the advert each time, so a picture that lands while open shows at once.
// Once filmed (U6): the clip plays here with its controls (or the picture), and "Make a new take"
// films that scene again, then the film is joined again (17 Dec; it was the scene's whole call): free, counted
// by reshoots_left. If the 24 hours to keep the people have passed, the server answers 409
// people_new; its sentence is shown, and "Yes, go ahead" sends the take again with
// confirm_new_people. A label or screen shot never asks.
// Change a filmed scene (17 Dec, scene-change contract): Change this scene opens three ways to
// change it (SceneChange). A changed scene says so, keeps its old clip, and its new take waits for
// the new picture to be approved (409 not_ready otherwise): only that scene is filmed again.

import React, { useEffect, useRef, useState } from 'react';
import AdsSheet from './AdsSheet';
import DropMenu, { needsMenu } from './DropMenu';
import { adsApproveScene, adsError, adsFixScene, adsRedrawScene, adsReshoot, adsSceneFromUpload, adsUnapproveScene, adsUndoScene } from './adsApi';
import { filmed as isFilmed, filmingBegun } from './adsStages';
import { KIND, ScenePicture, drawingNow, running } from './SceneParts';
import { APPROVE_FIRST, CHANGED_SAYS, ChangeScene, changedNow, takeReady } from './SceneChange';
import { EndTools, endDrawing } from './EndParts';
import useAdChange from './useAdChange';

const MAX_NOTE = 600;

// The clip, with its controls; the picture beside it on a tab. A clip that won't play shows the picture.
function ClipOrPicture({ sc }) {
  const clip = sc.clip || {};
  const has = !!clip.url && clip.status === 'ready';
  const [show, setShow] = useState(has ? 'clip' : 'picture');
  const [broken, setBroken] = useState(false);
  useEffect(() => { if (!has) setShow('picture'); }, [has]);
  const p = sc.picture || {};
  return (
    <>
      {has && (
        <div className="ads-sb-pick" role="group" aria-label="Show">
          <button type="button" aria-pressed={show === 'clip'} onClick={() => setShow('clip')}>The clip</button>
          <button type="button" aria-pressed={show === 'picture'} onClick={() => setShow('picture')}>The picture</button>
        </div>
      )}
      <div className="ads-sb-shpic">
        {show === 'clip' && has && !broken
          ? <video src={clip.url} poster={p.url || p.small_url || undefined} controls playsInline loop
                   aria-label={`Scene ${sc.n}: the clip`} onError={() => setBroken(true)} />
          : <ScenePicture sc={sc} big />}
        {show === 'clip' && broken && <span className="ads-sb-veil is-calm">The clip can’t be played here</span>}
        {clip.status === 'filming' && <span className="ads-sb-veil" role="status"><i className="ads-sb-spin" aria-hidden="true" />Shooting…</span>}
      </div>
    </>
  );
}

// A new take of the scene: asked once, then sent; a people_new answer asks again.
function NewTake({ ad, sc, setAd, first }) {
  const [asking, setAsking] = useState(false);
  const [people, setPeople] = useState(null);   // the server's people_new sentence
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  const left = ad.reshoots_left || 0;
  const now = running(ad);
  const filmingThis = !!(sc.clip && sc.clip.status === 'filming');
  const send = async (confirm) => {
    setBusy(true); setError(null);
    try {
      const r = await adsReshoot(ad.id, sc.n, confirm);
      if (r && r.ad) setAd(r.ad);
      if (live.current) { setAsking(false); setPeople(null); }
    } catch (e) {
      const body = (e && e.response && e.response.data) || {};
      if (!live.current) return;
      if (body.code === 'people_new') { setPeople(body.error || adsError(e)); setAsking(false); }
      else setError(adsError(e, 'The new take couldn’t be started. Please try again.'));
    } finally {
      if (live.current) setBusy(false);
    }
  };
  const changed = changedNow(sc);
  const waitApprove = changed && !takeReady(sc);
  const says = changed
    ? `A new take shoots scene ${sc.n} again with its change, then the advert is joined again. It’s free, and the old clip stays until the new one is in.`
    : `A new take shoots scene ${sc.n} again with the same picture, then the advert is joined again. It’s free, and the finished advert is made again afterwards.`;
  return (
    <div className={`ads-sb-take${first ? ' is-first' : ''}`}>
      <b>{changed ? 'Shoot a new take' : 'New take'}</b>
      <p className="ads-dim ads-sb-small">{says}</p>
      {filmingThis ? (
        <span className="ads-sb-busy" role="status"><i className="ads-sb-spin" aria-hidden="true" />Making the new take…</span>
      ) : people ? (
        <div className="ads-sb-warnbox" role="alert">
          <span>{people}</span>
          <div className="ads-line">
            <button type="button" className="ads-button is-go is-sm" onClick={() => send(true)} disabled={busy}>{busy ? 'Starting…' : 'Yes, go ahead'}</button>
            <button type="button" className="ads-button is-sm" onClick={() => setPeople(null)} disabled={busy}>Not now</button>
          </div>
        </div>
      ) : asking ? (
        <div className="ads-sb-askbox" role="group" aria-label="Make a new take?">
          <span>{left === 1 ? 'This is the last new take for this advert.' : `${left - 1} new takes will be left after this one.`}</span>
          <div className="ads-line">
            <button type="button" className="ads-button is-go is-sm" onClick={() => send(false)} disabled={busy}>{busy ? 'Starting…' : 'Make the new take'}</button>
            <button type="button" className="ads-button is-sm" onClick={() => setAsking(false)} disabled={busy}>Not now</button>
          </div>
        </div>
      ) : (
        <div className="ads-line">
          <button type="button" className="ads-button is-go" onClick={() => setAsking(true)} disabled={left <= 0 || now || waitApprove}>
            {changed ? 'Shoot a new take' : 'Make a new take'}
          </button>
          <span className="ads-dim ads-sb-small">
            {left <= 0 ? 'This advert has had all its new takes.' : now ? 'Wait for what is being made now.' : waitApprove ? APPROVE_FIRST : `${left} left`}
          </span>
        </div>
      )}
      {error && <div className="ads-alert" role="alert">{error}</div>}
    </div>
  );
}

export default function SceneSheet({ ad, n, setAd, onClose, onAsk, take = false, change = false }) {
  const sc = (ad.scenes || []).find((x) => x.n === n);
  const [note, setNote] = useState('');
  const [mine, setMine] = useState(false);
  const [asking, setAsking] = useState(null);   // the picture whose DropMenu is open
  const { busy, notes, run } = useAdChange(setAd);
  if (!sc) return null;
  const p = sc.picture || {};
  const kind = KIND[sc.kind] || KIND.montage;
  const locked = filmingBegun(ad);
  const drawing = drawingNow(ad);
  const ready = p.status === 'ready' || (p.status === 'failed' && !!p.url);
  const stop = locked || drawing || !!busy || ad.scenes_stale;
  const said = note.trim();
  const own = (ad.uploads || []).filter((u) => ['ready', 'painted'].includes(u.status) && u.role !== 'auto' && u.url);
  const repainting = (ad.uploads || []).find((u) => u.place_on === n && u.status === 'checking');

  const fix = () => run('fix', async () => { const r = await adsFixScene(ad.id, n, said); setNote(''); return r; },
    'The fix couldn’t be started. Please try again.');
  const redraw = () => run('redraw', async () => { const r = await adsRedrawScene(ad.id, n, said || undefined); setNote(''); return r; },
    'The picture couldn’t be drawn again. Please try again.');
  const undo = () => run('undo', () => adsUndoScene(ad.id, n), 'That couldn’t be undone. Please try again.');
  const approve = () => run('ok', () => (sc.approved ? adsUnapproveScene(ad.id, n) : adsApproveScene(ad.id, n)),
    'That couldn’t be changed. Please try again.');
  const sendMine = (u, opts) => run('mine', async () => { const r = await adsSceneFromUpload(ad.id, n, u.id, opts); setMine(false); setAsking(null); return r; },
    'That picture couldn’t be used. Please try again.');
  const takeMine = (u) => (needsMenu(sc) ? setAsking(u) : sendMine(u, { mode: 'replace' }));
  const said409 = notes.fix || notes.redraw || notes.undo || notes.ok || notes.mine;

  return (
    <AdsSheet title={`Scene ${n}`} onClose={onClose} labelId="ads-sb-sheet-title" className="ads-sb-sheet">
      <div className="ads-sb-sh">
        <div className="ads-sb-shpics">
          <ClipOrPicture sc={sc} />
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
          {p.note && (!locked || isFilmed(ad)) && <div className={p.status === 'failed' ? 'ads-alert' : 'ads-note'} role="status">{p.note}</div>}
          {sc.clip && sc.clip.reason && <div className="ads-note" role="status">{sc.clip.reason}</div>}
          {locked ? (
            isFilmed(ad)
              ? (
                <>
                  {changedNow(sc) && <div className="ads-sc-badge is-wide" role="status">{CHANGED_SAYS}</div>}
                  <ChangeScene ad={ad} sc={sc} setAd={setAd} open={change} />
                  <NewTake ad={ad} sc={sc} setAd={setAd} first={take} />
                  <button type="button" className="ads-link ads-sc-ask" onClick={() => onAsk(n)}>Ask the assistant about this scene</button>
                </>
              )
              : <div className="ads-note">The scenes are fixed while the advert is shot.</div>
          ) : (
            <>
              {ad.scenes_stale && (
                <div className="ads-alert" role="alert">
                  {(ad.scenes_changed || []).includes(sc.n)
                    ? 'This scene changed in the script. Plan the scenes again: the others keep their pictures.'
                    : 'The script changed. Plan the scenes again before changing a picture.'}
                </div>
              )}
              <label className="ads-sb-label" htmlFor="ads-sb-note">What should change?</label>
              <textarea id="ads-sb-note" className="ads-sb-textarea" value={note} maxLength={MAX_NOTE} rows={3}
                        placeholder="e.g. brighter morning light, keep the shelf"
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
              <p className="ads-dim ads-sb-small">Fix changes only what your note says. Draw again starts fresh.</p>
              <EndTools ad={ad} sc={sc} setAd={setAd} disabled={stop} />
              {own.length > 0 && (
                <div className="ads-sb-mine">
                  <button type="button" className="ads-link" aria-expanded={mine} onClick={() => setMine((m) => !m)} disabled={stop}>
                    {mine ? 'Hide my pictures' : 'Use one of my pictures'}
                  </button>
                  {mine && asking && (
                    <DropMenu up={asking} n={n} busy={busy === 'mine'} className="is-inline" onCancel={() => setAsking(null)}
                              onInsert={({ where, as }) => sendMine(asking, { mode: 'insert', ...(where ? { where } : {}), ...(as ? { as } : {}) })}
                              onReplace={() => sendMine(asking, { mode: 'replace' })} />
                  )}
                  {mine && !asking && (
                    <div className="ads-sb-minerow">
                      {own.filter((u) => u.role !== 'logo' || needsMenu(sc)).map((u) => (
                        <button key={u.id} type="button" onClick={() => takeMine(u)} disabled={stop || !!repainting} aria-label={`Use ${u.name || 'this picture'} for scene ${n}`}
                                title={u.needs_paint ? 'Its people are repainted painterly first' : undefined}>
                          <img src={u.small_url || u.url} alt="" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {repainting && <div className="ads-note" role="status">Repainting the people in {repainting.name || 'your picture'} for this scene…</div>}
              {said409 && <div className="ads-alert" role="alert">{said409}</div>}
              <div className="ads-sb-shfoot">
                <button type="button" className="ads-link" onClick={() => onAsk(n)}>Ask the assistant about this scene</button>
                <button type="button" className={`ads-button${sc.approved ? '' : ' ads-sb-approve'}`} onClick={approve}
                        disabled={locked || !!busy || !ready || p.status !== 'ready' || (!sc.approved && endDrawing(sc))}
                        title={!sc.approved && endDrawing(sc) ? 'Its end picture is still being drawn' : undefined}>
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
