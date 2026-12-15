// src/components/Ads/SceneBoard.jsx
// The scene board (contract section 7): every scene of the advert as a card on a wall, each with
// its picture to approve. Drawing is free; nothing is filmed until Shoot, in the dock under the
// wall (ShootDock). A card opens the scene large (SceneSheet) to fix it, draw it again, go back,
// use one of the user's own pictures, or ask the assistant about it. The assistant stays on the
// right (owner, 14 Dec): the board is only the board.
// Every change answers the whole advert; while pictures are drawn the advert is polled every
// second (useAd), so each card turns ready as its picture lands.

import React, { useState } from 'react';
import { adsCancelJob, adsDrawScenes, adsPlanScenes, adsApproveScene, adsUnapproveScene } from './adsApi';
import { filmingBegun } from './adsStages';
import { KIND, ScenePicture, drawingNow } from './SceneParts';
import SceneSheet from './SceneSheet';
import ShootDock from './ShootDock';
import useAdChange from './useAdChange';

const CLIP_SAYS = { filming: 'Filming…', ready: 'Filmed', failed: 'Not filmed', refused: 'Not filmed' };

function SceneCard({ ad, sc, locked, busy, note, onOpen, onApprove, onUnapprove, onDraw }) {
  const p = sc.picture || {};
  const kind = KIND[sc.kind] || KIND.montage;
  const ready = p.status === 'ready';
  const drawing = drawingNow(ad);
  const clip = sc.clip || {};
  return (
    <div className={`ads-sb-card${sc.approved ? ' is-ok' : ''}${p.status === 'failed' ? ' is-warn' : ''}`}>
      <button type="button" className="ads-sb-thumb" onClick={() => onOpen(sc.n)} aria-label={`Open scene ${sc.n}`}>
        <ScenePicture sc={sc} />
        <span className="ads-sb-n">{sc.n}</span>
        <span className={`ads-sb-kind tone-${kind.tone}`}>{kind.label}</span>
        {sc.approved && <span className="ads-sb-seal" aria-label="Approved"><b aria-hidden="true">✓</b><span aria-hidden="true">Approved</span></span>}
        {p.versions > 1 && <span className="ads-sb-drawn">Drawn {p.versions}×</span>}
      </button>
      <div className="ads-sb-body">
        <p className="ads-sb-what" title={sc.what}>{sc.what}</p>
        {sc.line && sc.line.text && (
          <div className="ads-sb-line"><b>{sc.line.name || sc.line.speaker}</b>{sc.line.text}</div>
        )}
        {locked ? (
          clip.status && clip.status !== 'waiting'
            ? <span className={`ads-sb-clip is-${clip.status}`}>{CLIP_SAYS[clip.status] || clip.status}</span>
            : <span className="ads-sb-clip">Waiting to be filmed</span>
        ) : (
          <div className="ads-sb-acts">
            {ready && !sc.approved && (
              <button type="button" className="ads-sb-act is-ok" disabled={busy} onClick={() => onApprove(sc.n)}>Approve</button>
            )}
            {ready && sc.approved && (
              <button type="button" className="ads-sb-act" disabled={busy} onClick={() => onUnapprove(sc.n)}>Not yet</button>
            )}
            {ready && <button type="button" className="ads-sb-act" onClick={() => onOpen(sc.n)}>Fix</button>}
            {(p.status === 'waiting' || (p.status === 'failed' && !p.url)) && (
              <button type="button" className="ads-sb-act" disabled={busy || drawing || ad.scenes_stale} onClick={() => onDraw(sc.n)}>
                {p.status === 'failed' ? 'Draw again' : 'Draw this one'}
              </button>
            )}
            {p.status === 'failed' && p.url && <button type="button" className="ads-sb-act" onClick={() => onOpen(sc.n)}>Look</button>}
            {p.status === 'drawing' && <span className="ads-sb-wait">Drawing…</span>}
          </div>
        )}
        {note && <span className="ads-sb-note" role="alert">{note}</span>}
      </div>
    </div>
  );
}

export default function SceneBoard({ ad, setAd, onTold = () => {}, onAsk = () => {} }) {
  const [open, setOpen] = useState(null);   // the scene shown large
  const { busy, notes, run } = useAdChange(setAd);
  const scenes = ad.scenes || [];
  const locked = filmingBegun(ad);
  const drawing = drawingNow(ad);
  const undrawn = scenes.filter((sc) => !sc.picture || sc.picture.status === 'waiting' || (sc.picture.status === 'failed' && !sc.picture.url));
  const drawnNow = drawing ? scenes.filter((sc) => sc.picture && sc.picture.status === 'drawing').length : 0;
  const stopping = drawing && ad.job.status === 'processing' && /stopping/i.test(ad.job.message || '');

  const plan = () => run('plan', async () => {
    const r = await adsPlanScenes(ad.id);
    onTold((r && r.told) || []);
    return r;
  }, 'The scenes couldn’t be planned again. Please try again.');
  const draw = (list) => run(list ? `draw${list[0]}` : 'draw', () => adsDrawScenes(ad.id, list), 'The pictures couldn’t be started. Please try again.');
  const stop = () => run('stop', () => adsCancelJob(ad.id), 'That couldn’t be stopped. Please try again.');
  const approve = (n) => run(`sc${n}`, () => adsApproveScene(ad.id, n), 'That scene couldn’t be approved. Please try again.');
  const unapprove = (n) => run(`sc${n}`, () => adsUnapproveScene(ad.id, n), 'That couldn’t be changed. Please try again.');
  const ask = (n) => { setOpen(null); onAsk(n); };

  const topNote = notes.plan || notes.draw || notes.stop;
  return (
    <div className="ads-sb">
      <div className="ads-sb-top">
        <div className="ads-sb-head">
          <h2>Your scenes</h2>
          <span className="ads-dim">
            {locked ? 'The scenes are fixed while the advert is filmed.' : 'Approve every picture, then shoot. Drawing pictures is free.'}
          </span>
        </div>
        {!locked && (
          <div className="ads-line">
            {drawing ? (
              <>
                <span className="ads-sb-busy" role="status"><i className="ads-sb-spin" aria-hidden="true" />
                  {stopping ? 'Stopping after this picture…' : `Drawing ${drawnNow} picture${drawnNow === 1 ? '' : 's'}…`}</span>
                <button type="button" className="ads-button is-sm" onClick={stop} disabled={busy === 'stop' || stopping}>Stop</button>
              </>
            ) : undrawn.length > 0 && !ad.scenes_stale ? (
              <button type="button" className="ads-button is-go" onClick={() => draw(null)} disabled={!!busy}>
                {busy === 'draw' ? 'Starting…' : undrawn.length === scenes.length ? 'Draw the pictures' : `Draw the other ${undrawn.length}`}
              </button>
            ) : null}
          </div>
        )}
      </div>
      {ad.scenes_stale && !locked && (
        <div className="ads-sb-stale" role="alert">
          <span>The script changed since these scenes were planned. Plan them again: scenes that didn’t change keep their pictures.</span>
          <button type="button" className="ads-button is-sm is-go" onClick={plan} disabled={!!busy || drawing}>
            {busy === 'plan' ? 'Planning…' : 'Plan the scenes again'}
          </button>
        </div>
      )}
      {topNote && <div className="ads-alert" role="alert">{topNote}</div>}
      {scenes.length === 0
        ? <div className="ads-place"><b>No scenes yet</b><span>Plan the scenes from the chat or the script first.</span></div>
        : (
          <div className="ads-sb-wall">
            {scenes.map((sc) => (
              <SceneCard key={sc.n} ad={ad} sc={sc} locked={locked} busy={busy === `sc${sc.n}` || busy === `draw${sc.n}`}
                         note={notes[`sc${sc.n}`] || notes[`draw${sc.n}`]} onOpen={setOpen}
                         onApprove={approve} onUnapprove={unapprove} onDraw={(n) => draw([n])} />
            ))}
          </div>
        )}
      <ShootDock ad={ad} setAd={setAd} />
      {open != null && scenes.some((sc) => sc.n === open) && (
        <SceneSheet ad={ad} n={open} setAd={setAd} onClose={() => setOpen(null)} onAsk={ask} />
      )}
    </div>
  );
}
