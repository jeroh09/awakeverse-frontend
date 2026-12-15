// src/components/Ads/SceneBoard.jsx
// The scene board (contract section 7): every scene of the advert as a card on a wall, each with
// its picture to approve. Drawing is free; nothing is filmed until Shoot, in the dock under the
// wall (ShootDock). A card opens the scene large (SceneSheet) to fix it, draw it again, go back,
// use one of the user's own pictures, or ask the assistant about it. The assistant stays on the
// right (owner, 14 Dec): the board is only the board.
// Every change answers the whole advert; while pictures are drawn the advert is polled every
// second (useAd), so each card turns ready as its picture lands.
// Filmed (U6): the clips play on the cards (on hover; with controls in the sheet), the whole film
// can be watched, and a card's New take opens its scene to film it again (contract section 9).

import React, { useState } from 'react';
import AdsSheet from './AdsSheet';
import { adsCancelJob, adsDrawScenes, adsPlanScenes, adsApproveScene, adsUnapproveScene } from './adsApi';
import { filmed as isFilmed, filmingBegun } from './adsStages';
import { KIND, SceneClip, ScenePicture, drawingNow, keptUntil } from './SceneParts';
import SceneSheet from './SceneSheet';
import ShootDock from './ShootDock';
import useAdChange from './useAdChange';

const CLIP_SAYS = { filming: 'Filming…', ready: 'Filmed', failed: 'Not filmed', refused: 'Not filmed' };

function SceneCard({ ad, sc, locked, busy, note, onOpen, onApprove, onUnapprove, onDraw, onTake }) {
  const p = sc.picture || {};
  const done = isFilmed(ad);
  const kind = KIND[sc.kind] || KIND.montage;
  const ready = p.status === 'ready';
  const drawing = drawingNow(ad);
  const clip = sc.clip || {};
  return (
    <div className={`ads-sb-card${sc.approved ? ' is-ok' : ''}${p.status === 'failed' ? ' is-warn' : ''}`}>
      <button type="button" className="ads-sb-thumb" onClick={() => onOpen(sc.n)} aria-label={`Open scene ${sc.n}`}>
        {done || clip.status === 'ready' ? <SceneClip sc={sc} /> : <ScenePicture sc={sc} />}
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
        {clip.reason && <span className="ads-sb-note">{clip.reason}</span>}
        {locked ? (
          <div className="ads-sb-acts is-filmed">
            {clip.status && clip.status !== 'waiting'
              ? <span className={`ads-sb-clip is-${clip.status}`}>{CLIP_SAYS[clip.status] || clip.status}</span>
              : <span className="ads-sb-clip">Waiting to be filmed</span>}
            {done && clip.status !== 'filming' && (
              <button type="button" className="ads-sb-act ads-sb-take" onClick={() => onTake(sc.n)} disabled={!(ad.reshoots_left > 0)}>New take</button>
            )}
          </div>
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

// The whole film, to watch (outputs.film_url).
function FilmSheet({ ad, onClose }) {
  const [broken, setBroken] = useState(false);
  const url = ad.outputs && ad.outputs.film_url;
  return (
    <AdsSheet title="The film" onClose={onClose} labelId="ads-sb-film-title" className="ads-sb-filmsheet">
      <div className={`ads-sb-film is-${(ad.ratio || '9:16').replace(':', 'x')}`}>
        {broken || !url
          ? <div className="ads-note">The film can’t be played here just now. Try again in a moment.</div>
          : <video src={url} poster={(ad.outputs && ad.outputs.thumbnail_url) || undefined} controls playsInline onError={() => setBroken(true)} />}
      </div>
      <p className="ads-dim ads-sb-small">The film as it was shot. The finished advert adds the end card, captions and label.</p>
    </AdsSheet>
  );
}

// What to say about the people's 24 hours (contract section 8), once something is filmed.
function peopleSaid(ad) {
  if (!ad.people_kept_until || ad.people === 'none') return null;
  const until = Date.parse(ad.people_kept_until);
  if (until > Date.now()) return `The people are kept until ${keptUntil(ad.people_kept_until)}. A new take before then keeps the same people.`;
  return ad.people === 'full' ? 'The 24 hours to keep the people have passed. A new take with people in it will bring new people.' : null;
}

export default function SceneBoard({ ad, setAd, onTold = () => {}, onAsk = () => {}, onFinish = () => {} }) {
  const [open, setOpen] = useState(null);   // the scene shown large
  const [take, setTake] = useState(false);  // opened for a new take
  const [film, setFilm] = useState(false);  // the whole film, playing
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
  const done = isFilmed(ad);
  const people = filmingBegun(ad) ? peopleSaid(ad) : null;
  const openScene = (n, forTake = false) => { setTake(forTake); setOpen(n); };

  const topNote = notes.plan || notes.draw || notes.stop;
  return (
    <div className="ads-sb">
      <div className="ads-sb-top">
        <div className="ads-sb-head">
          <h2>Your scenes</h2>
          <span className="ads-dim">
            {done
              ? (ad.reshoots_left > 0
                ? `Filmed. A new take of a scene is free: ${ad.reshoots_left} left.`
                : 'Filmed. This advert has had all its new takes.')
              : locked ? 'The scenes are fixed while the advert is filmed.' : 'Approve every picture, then shoot. Drawing pictures is free.'}
          </span>
        </div>
        {done && ad.outputs && ad.outputs.film_url && (
          <button type="button" className="ads-button is-sm" onClick={() => setFilm(true)}>▶ Watch the film</button>
        )}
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
      {people && <div className="ads-note ads-sb-people">{people}</div>}
      {scenes.length === 0
        ? <div className="ads-place"><b>No scenes yet</b><span>Plan the scenes from the chat or the script first.</span></div>
        : (
          <div className="ads-sb-wall">
            {scenes.map((sc) => (
              <SceneCard key={sc.n} ad={ad} sc={sc} locked={locked} busy={busy === `sc${sc.n}` || busy === `draw${sc.n}`}
                         note={notes[`sc${sc.n}`] || notes[`draw${sc.n}`]} onOpen={(n) => openScene(n)} onTake={(n) => openScene(n, true)}
                         onApprove={approve} onUnapprove={unapprove} onDraw={(n) => draw([n])} />
            ))}
          </div>
        )}
      <ShootDock ad={ad} setAd={setAd} onFinish={onFinish} />
      {open != null && scenes.some((sc) => sc.n === open) && (
        <SceneSheet ad={ad} n={open} setAd={setAd} onClose={() => setOpen(null)} onAsk={ask} take={take} />
      )}
      {film && <FilmSheet ad={ad} onClose={() => setFilm(false)} />}
    </div>
  );
}
