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
// "Your pictures" (attach contract section 5): a tray of the user's checked pictures, ideas from
// the chat included. Only the user puts one on a scene: drag it onto a card, or "Use on scene N".
// A picture with people in it is repainted painterly first (202): it shows Repainting… and lands
// on its scene when done.
// How it's cut (cuts contract, 16 Dec): each card has its seconds, edited in place, and a card that
// can flow on from the one before has a join toggle (cut ✂ / flow ↝) on its left edge.
// One command bar (owner, 17 Dec, layout A): the step the advert is on (with the track), the Cut
// menu, the shot timeline, the seconds, "Your pictures" and Draw / Stop / Watch the film are one
// pill row above four wide cards; more rows of cards scroll inside the board.
// A filmed scene can still change (scene-change contract, 17 Dec): its card has Change (the sheet's
// Change this scene), a changed scene says so on its picture, and its new take is offered once its
// new picture is approved (Approve first, on the card, when it isn't).
// Start and end pictures (18 Dec): in the story, flowing and freeform cuts a moment with its own end
// shows start → end side by side, and one that flows on says "→ flows into scene N+1".

import React, { useCallback, useState } from 'react';
import AdsSheet from './AdsSheet';
import { adsCancelJob, adsDrawScenes, adsPlanScenes, adsApproveScene, adsSceneFromUpload, adsUnapproveScene } from './adsApi';
import { ROLE_WORD } from './AttachParts';
import { cutStyleLabel, filmed as isFilmed, filmingBegun, plannedOf, secs } from './adsStages';
import { KIND, SceneClip, ScenePicture, drawingNow, keptUntil } from './SceneParts';
import SceneSheet from './SceneSheet';
import DropMenu, { needsMenu } from './DropMenu';
import ShootDock from './ShootDock';
import CutPanel, { JoinToggle, OverLine, ShotSeconds, TimingStrip, setTiming } from './CutParts';
import { BarMenu } from './CommandBar';
import useAdChange from './useAdChange';
import { CHANGED_SAYS, canChange, changedNow, takeReady } from './SceneChange';
import { EndPicture, FlowsInto, endDrawing, endMissing, ownEnd } from './EndParts';

// The board's stale line names the scenes whose words changed (script-edit contract, 17 Dec).
export function staleWhat(ad) {
  const ch = (ad && ad.scenes_changed) || [];
  return ch.length ? `Scene${ch.length > 1 ? 's' : ''} ${ch.join(', ')} changed in the script.` : 'The script changed.';
}

const TRAY_DRAG = 'application/x-ads-upload';   // a tray picture being dragged onto a scene card
const CLIP_SAYS = { filming: 'Shooting…', ready: 'Shot', failed: 'Not shot', refused: 'Not shot' };

function SceneCard({ ad, sc, i, locked, busy, timeBusy = false, note, onOpen, onTime, onApprove, onUnapprove, onDraw, onTake, onChange = () => {}, onDropPicture = null, drop = null }) {
  const [over, setOver] = useState(false);
  const p = sc.picture || {};
  const done = isFilmed(ad);
  const kind = KIND[sc.kind] || KIND.montage;
  const ready = p.status === 'ready';
  const drawing = drawingNow(ad);
  const clip = sc.clip || {};
  const changed = done && changedNow(sc);
  const pair = !locked && ownEnd(sc) && !!sc.end;
  const endBusy = endDrawing(sc);
  return (
    <div className="ads-sb-cell">
      <JoinToggle ad={ad} i={i} locked={locked} busy={timeBusy} onSet={onTime} />
      <div className={`ads-sb-card${sc.approved ? ' is-ok' : ''}${p.status === 'failed' ? ' is-warn' : ''}${over ? ' is-drop' : ''}`}
           onDragOver={onDropPicture ? (e) => { if (Array.from(e.dataTransfer.types || []).includes(TRAY_DRAG)) { e.preventDefault(); setOver(true); } } : undefined}
           onDragLeave={onDropPicture ? () => setOver(false) : undefined}
           onDrop={onDropPicture ? (e) => { const uid = e.dataTransfer.getData(TRAY_DRAG); setOver(false); if (uid) { e.preventDefault(); onDropPicture(uid, sc.n); } } : undefined}>
        <button type="button" className="ads-sb-thumb" onClick={() => onOpen(sc.n)} aria-label={`Open scene ${sc.n}`}>
          {(done || clip.status === 'ready') && p.status !== 'drawing' ? <SceneClip sc={sc} />
            : pair ? (
              <span className="ads-sb-pair">
                <span className="ads-sb-half"><ScenePicture sc={sc} /></span>
                <i className="ads-sb-arrow" aria-hidden="true">→</i>
                <span className="ads-sb-half is-end"><EndPicture sc={sc} /></span>
              </span>
            ) : <ScenePicture sc={sc} />}
          <span className="ads-sb-n">{sc.n}</span>
          <span className={`ads-sb-kind tone-${kind.tone}`}>{kind.label}</span>
          {sc.approved && <span className="ads-sb-seal" aria-label="Approved"><b aria-hidden="true">✓</b><span aria-hidden="true">Approved</span></span>}
          {changed
            ? <span className="ads-sb-changed" title={CHANGED_SAYS}>Changed: shoot a new take</span>
            : p.versions > 1 && <span className="ads-sb-drawn">Drawn {p.versions}×</span>}
        </button>
        <div className="ads-sb-body">
          <div className="ads-sb-whatrow">
            <p className="ads-sb-what" title={sc.what}>{sc.what}</p>
            <ShotSeconds ad={ad} sc={sc} locked={locked} busy={timeBusy} onSet={onTime} />
          </div>
          {!locked && <FlowsInto sc={sc} />}
          {pair && sc.end_picture.status === 'failed' && sc.end_picture.note && <span className="ads-sb-note">{sc.end_picture.note}</span>}
          {sc.line && sc.line.text && (
            <div className="ads-sb-line"><b>{sc.line.name || sc.line.speaker}</b>{sc.line.text}</div>
          )}
          {clip.reason && <span className="ads-sb-note">{clip.reason}</span>}
          {locked ? (
            <div className="ads-sb-acts is-filmed">
              {changed ? null : clip.status && clip.status !== 'waiting'
                ? <span className={`ads-sb-clip is-${clip.status}`}>{CLIP_SAYS[clip.status] || clip.status}</span>
                : <span className="ads-sb-clip">Waiting to be shot</span>}
              {done && clip.status !== 'filming' && (
                <span className="ads-sb-filmacts">
                  <button type="button" className="ads-sb-act ads-sb-retake" onClick={() => onChange(sc.n)} disabled={!canChange(ad)}
                          title="Change this scene" aria-label={`Change scene ${sc.n}`}>Change</button>
                  {!changed ? (
                    <button type="button" className="ads-sb-act ads-sb-retake" onClick={() => onTake(sc.n)} disabled={!(ad.reshoots_left > 0)}>New take</button>
                  ) : takeReady(sc) ? (
                    <button type="button" className="ads-sb-act ads-sb-retake is-go" onClick={() => onTake(sc.n)} disabled={!(ad.reshoots_left > 0)}>Shoot new take</button>
                  ) : p.status === 'ready' ? (
                    <button type="button" className="ads-sb-act ads-sb-retake is-ok" onClick={() => onApprove(sc.n)} disabled={busy || !canChange(ad)}
                            title="Approve this scene’s new picture first, then shoot its new take.">Approve</button>
                  ) : null}
                </span>
              )}
            </div>
          ) : (
            <div className="ads-sb-acts">
              {ready && !sc.approved && (
                <button type="button" className="ads-sb-act is-ok" disabled={busy || endBusy} onClick={() => onApprove(sc.n)}
                        title={endBusy ? 'Its end picture is still being drawn' : undefined}>Approve</button>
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
        {drop && (
          <DropMenu up={drop.up} n={sc.n} busy={drop.busy} onCancel={drop.onCancel}
                    onInsert={drop.onInsert} onReplace={drop.onReplace} />
        )}
        </div>
      </div>
    </div>
  );
}

// The whole film, to watch (outputs.film_url).
function FilmSheet({ ad, onClose }) {
  const [broken, setBroken] = useState(false);
  const url = ad.outputs && ad.outputs.film_url;
  return (
    <AdsSheet title="The advert" onClose={onClose} labelId="ads-sb-film-title" className="ads-sb-filmsheet">
      <div className={`ads-sb-film is-${(ad.ratio || '9:16').replace(':', 'x')}`}>
        {broken || !url
          ? <div className="ads-note">The advert can’t be played here just now. Try again in a moment.</div>
          : <video src={url} poster={(ad.outputs && ad.outputs.thumbnail_url) || undefined} controls playsInline onError={() => setBroken(true)} />}
      </div>
      <p className="ads-dim ads-sb-small">The advert as shot, before the end card and captions.</p>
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

// ── "Your pictures": the user's own checked pictures, to put on a scene ──
// The logo is here too since 17 Dec: it can be put into a drawn picture (on a sign, a cup), never used whole.
export const trayPictures = (ad) => (ad.uploads || []).filter((u) => (
  (['ready', 'painted'].includes(u.status) && u.role !== 'auto' && (u.small_url || u.url))
  || (u.status === 'checking' && u.place_on != null)));
function PictureTray({ ad, scenes, disabled, busy, note, onPlace, onDragged = () => {} }) {
  const pics = trayPictures(ad);
  if (!pics.length) return null;
  return (
    <div className="ads-sb-tray" role="region" aria-label="Your pictures">
      <div className="ads-sb-trayhead">
        <b>Your pictures</b>
        <span className="ads-dim">Drag one onto a scene, or choose its scene. Pictures with people are repainted painterly first.</span>
      </div>
      <div className="ads-sb-trayrow">
        {pics.map((u) => {
          const placing = u.status === 'checking';
          return (
            <div key={u.id} className={`ads-sb-traypic${placing ? ' is-placing' : ''}`} draggable={!disabled && !placing}
                 onDragStart={(e) => { e.dataTransfer.setData(TRAY_DRAG, u.id); e.dataTransfer.effectAllowed = 'copy'; setTimeout(onDragged, 0); }}>
              <span className="ads-sb-trayth">
                {u.small_url || u.url ? <img src={u.small_url || u.url} alt="" /> : null}
                {placing && <span className="ads-tk-spin" aria-hidden="true" />}
              </span>
              <span className="ads-sb-traytag">{ROLE_WORD[u.role] || u.role}{u.needs_paint ? ' · people' : ''}</span>
              {placing
                ? <small role="status">Repainting for scene {u.place_on}…</small>
                : (
                  <select value="" disabled={disabled || busy === `put${u.id}`} aria-label={`Use ${u.name || 'this picture'} on a scene`}
                          onChange={(e) => { if (e.target.value) onPlace(u.id, Number(e.target.value)); }}>
                    <option value="">{busy === `put${u.id}` ? 'Placing…' : 'Use on scene…'}</option>
                    {scenes.map((sc) => <option key={sc.n} value={sc.n}>Scene {sc.n}</option>)}
                  </select>
                )}
              {u.status === 'painted' && u.note && <small className="ads-sb-painted">{u.note}</small>}
              {note(u.id) && <small className="ads-sb-note" role="alert">{note(u.id)}</small>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function SceneBoard({ ad, setAd, onTold = () => {}, onAsk = () => {}, onFinish = () => {}, stepMenu = null }) {
  const [open, setOpen] = useState(null);   // the scene shown large
  const [take, setTake] = useState(false);  // opened for a new take
  const [change, setChange] = useState(false);  // opened to change a filmed scene
  const [film, setFilm] = useState(false);  // the whole film, playing
  const [menu, setMenuState] = useState(null);   // the command bar's open menu: step, cut or pics
  const setMenu = useCallback((m) => setMenuState(m), []);
  const { busy, notes, run } = useAdChange(setAd);
  const time = setTiming(run, ad);
  const scenes = ad.scenes || [];
  const locked = filmingBegun(ad);
  const drawing = drawingNow(ad);
  const undrawn = scenes.filter((sc) => !sc.picture || sc.picture.status === 'waiting' || (sc.picture.status === 'failed' && !sc.picture.url) || endMissing(sc));
  const drawnNow = drawing ? scenes.filter((sc) => sc.picture && sc.picture.status === 'drawing').length + scenes.filter(endDrawing).length : 0;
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
  const openScene = (n, forTake = false, forChange = false) => { setTake(forTake); setChange(forChange); setOpen(n); };
  // A drop or "Use on scene…": a drawn, normal moment asks where (DropMenu); anything else takes it whole.
  const [dropAt, setDropAt] = useState(null);   // { uid, n }: the menu open on scene n
  const send = (uid, n, opts) => run(`put${uid}`, () => adsSceneFromUpload(ad.id, n, uid, opts), 'That picture couldn’t be put on the scene. Please try again.');
  const [dropNote, setDropNote] = useState(null);
  const place = (uid, n) => {
    const sc = scenes.find((x) => x.n === n);
    const up = (ad.uploads || []).find((u) => u.id === uid);
    setDropNote(null);
    if (needsMenu(sc)) { setMenu(null); setDropAt({ uid, n }); return; }   // the bar's menu closes, so the card's menu shows
    if (up && up.role === 'logo') { setDropNote({ n, text: 'The logo goes into a drawn picture. Draw this scene first.' }); return; }
    send(uid, n, { mode: 'replace' });
  };
  const dropFor = (sc) => {
    if (!dropAt || dropAt.n !== sc.n) return null;
    const up = (ad.uploads || []).find((u) => u.id === dropAt.uid);
    const close = () => setDropAt(null);
    return {
      up, busy: busy === `put${dropAt.uid}`, onCancel: close,
      onInsert: ({ where, as }) => { close(); send(dropAt.uid, sc.n, { mode: 'insert', ...(where ? { where } : {}), ...(as ? { as } : {}) }); },
      onReplace: () => { close(); send(dropAt.uid, sc.n, { mode: 'replace' }); },
    };
  };
  const placing = (ad.uploads || []).some((u) => u.status === 'checking' && u.place_on != null);
  const trayOff = locked || drawing || ad.scenes_stale || placing || (!!busy && /^put/.test(busy));

  const topNote = notes.plan || notes.draw || notes.stop;
  const status = done
    ? (ad.reshoots_left > 0
      ? `Shot. A new take of a scene is free: ${ad.reshoots_left} left.`
      : 'Shot. This advert has had all its new takes.')
    : locked ? 'The scenes are fixed while the advert is shot.' : 'Approve every picture, then shoot. Drawing is free.';
  const est = ad.estimate || {};
  const most = Number(est.max_film_seconds) || 0;
  const planned = plannedOf(ad);
  const tray = !locked && scenes.length > 0 ? trayPictures(ad) : [];
  return (
    <div className="ads-sb">
      <h2 className="ads-sr">Your scenes</h2>
      <div className="ads-cmd" role="toolbar" aria-label="The board’s tools">
        {stepMenu && stepMenu({ open: menu === 'step', onOpen: setMenu, status })}
        {scenes.length > 0 && (
          <BarMenu id="cut" open={menu === 'cut'} onOpen={setMenu} wide
                   label={<><span className="ads-cmd-k">Cut</span>{cutStyleLabel(ad)}</>}>
            <CutPanel ad={ad} setAd={setAd} locked={locked} />
          </BarMenu>
        )}
        {scenes.length > 0 && <TimingStrip ad={ad} />}
        {scenes.length > 0 && (
          <span className={`ads-cmd-secs${most > 0 && planned > most ? ' is-over' : ''}`} title="The shots, against the advert’s seconds">
            <b>{secs(planned)}</b> / {secs(est.film_seconds || ad.film_seconds)}
          </span>
        )}
        {tray.length > 0 && (
          <BarMenu id="pics" open={menu === 'pics'} onOpen={setMenu} align="end" wide
                   label={<><span className="ads-cmd-stack" aria-hidden="true">{tray.slice(0, 3).map((u) => <img key={u.id} src={u.small_url || u.url} alt="" />)}</span>Your pictures {tray.length}</>}>
            <PictureTray ad={ad} scenes={scenes} disabled={trayOff} busy={busy} note={(uid) => notes[`put${uid}`]} onPlace={place} onDragged={() => setMenu(null)} />
          </BarMenu>
        )}
        <div className="ads-cmd-acts">
          {done && ad.outputs && ad.outputs.film_url && (
            <button type="button" className="ads-button is-sm" onClick={() => setFilm(true)}>▶ Watch the advert</button>
          )}
          {!locked && (drawing ? (
            <>
              <span className="ads-sb-busy" role="status"><i className="ads-sb-spin" aria-hidden="true" />
                {stopping ? 'Stopping after this picture…' : `Drawing ${drawnNow} picture${drawnNow === 1 ? '' : 's'}…`}</span>
              <button type="button" className="ads-button is-sm" onClick={stop} disabled={busy === 'stop' || stopping}>Stop</button>
            </>
          ) : undrawn.length > 0 && !ad.scenes_stale ? (
            <button type="button" className="ads-button is-go is-sm" onClick={() => draw(null)} disabled={!!busy}>
              {busy === 'draw' ? 'Starting…' : undrawn.length === scenes.length ? 'Draw the pictures' : `Draw the other ${undrawn.length}`}
            </button>
          ) : null)}
        </div>
      </div>
      <OverLine ad={ad} locked={locked} />
      {ad.scenes_stale && !locked && (
        <div className="ads-sb-stale" role="alert">
          <span>{staleWhat(ad)} Plan again; the other scenes keep their pictures.</span>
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
            {scenes.map((sc, i) => (
              <SceneCard key={sc.n} ad={ad} sc={sc} i={i} locked={locked} busy={busy === `sc${sc.n}` || busy === `draw${sc.n}`}
                         timeBusy={!!busy && /^time/.test(busy)} onTime={time}
                         note={notes[`sc${sc.n}`] || notes[`draw${sc.n}`] || notes[`time${sc.n}`] || (dropNote && dropNote.n === sc.n ? dropNote.text : null)} onOpen={(n) => openScene(n)} onTake={(n) => openScene(n, true)} onChange={(n) => openScene(n, false, true)}
                         onApprove={approve} onUnapprove={unapprove} onDraw={(n) => draw([n])}
                         onDropPicture={trayOff ? null : place} drop={trayOff ? null : dropFor(sc)} />
            ))}
          </div>
        )}
      <ShootDock ad={ad} setAd={setAd} onFinish={onFinish} />
      {open != null && scenes.some((sc) => sc.n === open) && (
        <SceneSheet ad={ad} n={open} setAd={setAd} onClose={() => setOpen(null)} onAsk={ask} take={take} change={change} />
      )}
      {film && <FilmSheet ad={ad} onClose={() => setFilm(false)} />}
    </div>
  );
}
