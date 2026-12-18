// src/components/Film/Storyboard.jsx
// Left panel: the storyboard. One surface, several data states (review → cast
// review → render → edit), plus an animated empty state before any script exists.
// Layout (Option D, 2026-10-15): a one-row header the height of the Writers' Room
// header · the stage (soft grid = a working surface) · an action dock the height
// of the Writers' Room composer. Rendered/final beats play INLINE in their card;
// the finished film plays in an in-panel overlay.
//
// LOAD-BEARING INVENTORY — everything below must survive any restyle. If you move
// one of these, move it; never drop it.
//   Header ...... stage label + read-only facts (cast/places or shots, style,
//                 frame, length). Length is NOT editable here (Writers' Room owns it).
//   Notice ...... "Edit not applied: …" / "Previously on: …" + dismiss (onDismissNotice).
//   Stage chain . blocked → ContentBlockCard (adults-only, verbatim backend message)
//                 cast_rendering → CastBuilding (progressive portraits)
//                 plate_review → Cast zone (Edit look / Redraw / Use your own photo
//                   → ConsentModal → hidden file input) + Places zone (Change look /
//                   Original, LOCATION_REVIEW; null when the switch is off)
//                 empty → EmptyStoryboard
//                 otherwise → "Sketching the cast" pill + shot grid. In a finished
//                   series episode the grid opens with RecapSlot ("Previously on", shot
//                   00): off → Add recap opens RecapDrawer (clips ≤3, last moment fixed,
//                   narrator / No narrator) and only its Add recap builds; on → mosaic,
//                   plays inline, Edit recap / Remove; unavailable → server reason.
//                   Cell keeps: plain recap cell (fallback), locked preview cells,
//                   merged-clip per-line Edit, Regenerate / Duplicate / Cut, regen spinner.
//   Dock ........ ONE action per stage: Make the film (review → onGenerate,
//                 plate_review → onApproveCast) with the cost + "N short"; render
//                 progress + Stop after shot (onStop); preview → Finish your film
//                 (onFinish); finished → Start a series (canPromote) / Export /
//                 Play film; editBusy → the live edit label.
//   Overlays .... film player (Play film), edit-busy scrim, consent modal.
//   PICTURE-FIRST (2026-12-06, step 1; only for a film that carries a picture-first record):
//     Stage chain . scene_review → the scene grid, three across as today's (SceneCell: the picture, its
//                   assistant's remark, the Director's words); a click opens SceneViewer (look only).
//                   render + pfMaking → the same grid while the scenes are drawn / shot.
//     Dock ........ scene_review → Cancel (asks first, onCancelReview) / Shoot the film
//                   (onApproveCast); pfMaking → Live bar from the job's own progress (no
//                   "N of M": the clips arrive together) + Stop (onStop).
//   PF_LIVE_CLIPS (2026-12-12; backend switch PF_LIVE_CLIPS, picture_first v1.17): while a picture-first
//     film is shot, each scene's clip arrives the moment it is made (the live `beats`).
//     Stage chain . the scene tile plays its clip (SceneClip: a play button on the picture; the
//                   picture stays the tile's face) and says "Shot".
//     Dock ........ "N of M shot"; when all are in: "Putting your film together", or at 1080
//                   "Finishing your film at 1080".

import React, { useRef, useState, useCallback, useEffect } from 'react';
import {
  IconPlay, IconRegenerate, IconCut, IconDuplicate, IconGrip, IconStop,
  IconSoftened, IconVisual, IconCheck, IconUpload, KIND_ICON, IconSeries, IconClock, IconBot,
} from './filmIcons';
import './AdStoryboard.css';
import AdFinish, { endCardLabel, aiLabelLabel, adFinishState } from './AdFinish';
// Redraw reuses the regenerate glyph (a redraw IS a regenerate, user-facing name).
const IconRedraw = IconRegenerate;

const pad = n => String(n).padStart(2, '0');

// The film's frame shape → a CSS aspect-ratio. 1:1 films must show square tiles (pf_square,
// 18 Dec): the meta may say "1:1", "1/1", "1x1" or "square"; anything unknown stays 16 / 9.
export function arValueOf(ar) {
  const s = String(ar || '').toLowerCase().replace(/\s+/g, '').replace(/[x/]/, ':');
  if (s === 'square') return '1 / 1';
  return { '9:16': '9 / 16', '1:1': '1 / 1', '16:9': '16 / 9' }[s] || '16 / 9';
}

// PF_LIVE_CLIPS (2026-12-12): show a scene's clip on its tile while the film is still being shot, and
// count the scenes shot in the dock. It only acts when clips do arrive early (the backend's
// PF_LIVE_CLIPS); until one has, the dock makes no promise either way. false = this file as before.
const PF_LIVE_CLIPS_UI_ON = true;

// Friendly style labels. Backend "stylized_real" and "realistic" are the same
// thing and both read as "Realistic" in the UX.
const STYLE_LABEL = { stylized_real: 'Realistic', realistic: 'Realistic', anime: 'Anime', cartoon: 'Cartoon', comic_book: 'Comic' };
const styleLabel = (s) => STYLE_LABEL[s] || String(s || '').replace('_', ' ');

function EmptyStoryboard() {
  return (
    <div className="film-empty">
      <div className="film-filmstrip">
        <span className="film-sweep" />
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className="film-frame" style={{ animationDelay: `${(i * 0.18).toFixed(2)}s` }}>
            <span className="film-frame-dot tl" /><span className="film-frame-dot tr" />
            <span className="film-frame-dot bl" /><span className="film-frame-dot br" />
            <IconPlay s={16} />
          </div>
        ))}
      </div>
      <h3>The reel's loaded. Nothing's shot yet.</h3>
      <p>Talk it through with the director on the right — once the script locks, every frame here fills in live.</p>
    </div>
  );
}

function Thumb({ beat, stageState }) {
  const { index, kind, seconds, clipUrl, status } = beat;
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const Kico = KIND_ICON[kind] || IconVisual;

  const play = useCallback((e) => {
    e.stopPropagation();
    const v = videoRef.current;
    if (!v) return;
    // The src carries #t=0.1 so Safari/WebKit paints a real first frame as the
    // poster (preload="metadata" alone leaves it blank on macOS). That fragment
    // can leave the playhead at 0.1s, so rewind to 0 before playing.
    try { if (v.currentTime > 0) v.currentTime = 0; } catch (_) {}
    v.play().then(() => setPlaying(true)).catch(() => {});
  }, []);

  const N = <span className="film-n">{pad(index)}</span>;
  const Dur = <span className="film-dur">{seconds}s</span>;
  // Safari/WebKit shows a blank poster for <video preload="metadata"> until it's
  // told to seek — appending #t=0.1 makes it decode and paint that frame, so the
  // thumbnail shows on macOS the way it already does on Windows/Chrome. Works on
  // existing clips (no re-render needed). play() rewinds to 0 first.
  const posterSrc = clipUrl ? `${clipUrl}#t=0.1` : clipUrl;

  // review: plan placeholder (never a clip)
  if (stageState === 'review') {
    return <div className="film-thumb film-thumb--plan">{N}<Kico s={20} /><span className="film-chip">Plan</span>{Dur}</div>;
  }

  // render: per-beat status
  if (stageState === 'render') {
    if (status === 'rendering') {
      return <div className="film-thumb film-thumb--rendering">{N}<span className="film-spin" /><span className="film-chip">Rendering…</span>{Dur}</div>;
    }
    if (status === 'done' && clipUrl) {
      return (
        <div className="film-thumb film-thumb--preview">
          <video ref={videoRef} className="film-thumb-vid" src={posterSrc} playsInline preload="metadata"
                 controls={playing} onEnded={() => setPlaying(false)} />
          {N}
          {!playing && <button className="film-play" onClick={play} aria-label="Play preview" title="Play this shot"><IconPlay s={16} /></button>}
          {!playing && <span className="film-chip">Preview</span>}
          {!playing && Dur}
        </div>
      );
    }
    return <div className="film-thumb film-thumb--queued">{N}<Kico s={20} /><span className="film-chip">Queued</span>{Dur}</div>;
  }

  // edit: final clip, plays inline
  return (
    <div className="film-thumb film-thumb--final">
      {clipUrl && <video ref={videoRef} className="film-thumb-vid" src={posterSrc} playsInline preload="metadata"
                         controls={playing} onEnded={() => setPlaying(false)} />}
      {N}
      {clipUrl && !playing && <button className="film-play" onClick={play} aria-label="Play shot" title="Play this shot"><IconPlay s={16} /></button>}
      {!playing && <span className="film-chip">Final</span>}
      {!playing && Dur}
    </div>
  );
}

// PICTURE-FIRST step 3 (finished film): `pfTake` given → the first control is "New take" (a
// fresh take of THIS scene from its pictures) instead of today's Regenerate; `pfChip` = a
// word on the tile when the scene's picture changed after its clip was shot — the control
// then reads "Shoot" (the same request: this scene's clip, from its pictures as they are now).
function Cell({ beat, stageState, selected, regenBusy, onSelect, onRegenerate, onDuplicate, onCut,
               onEditLine, onRemoveRecap, pfTake = null, pfChip = null }) {
  const { index, kind, speaker, caption, softened } = beat;
  const kindLabel = kind.replace('_', ' ');
  // "PREVIOUSLY ON" (SERIES_RECAP): the recap is cut from the previous episode — it can't
  // be regenerated, duplicated or cut like a shot; the recap bar above controls it.
  if (kind === 'recap') {
    const narration = (beat.raw && beat.raw.recap && beat.raw.recap.narration) || '';
    return (
      <article className="film-cell film-cell--recap" title="Previously on — built from the last episode; change it with the bar above">
        <Thumb beat={beat} stageState={stageState} />
        <div className="film-cfoot">
          <div className="film-cfoot-row"><span className="film-badge film-badge--recap">Previously on</span></div>
          <div className="film-cap">{narration || 'A recap of the last episode before this one starts.'}</div>
          {stageState === 'edit' && onRemoveRecap && (
            <div className="film-cell-ctrls" onClick={e => e.stopPropagation()}>
              <button className="film-ctrl" onClick={onRemoveRecap}
                      title="Take the recap off — the episode starts straight away">Remove recap</button>
            </div>
          )}
        </div>
      </article>
    );
  }
  const subLines = beat.subLines || [];
  // PREVIEW WALL: a locked cell is a teaser of the un-rendered plan — caption
  // and kind visible, no thumb, no controls, not selectable. The pull is the
  // user's own next scene, sitting right there.
  if (beat.status === 'locked') {
    return (
      <article className="film-cell is-locked" aria-disabled="true">
        <div className="film-lockthumb"><span className="film-lockicon">🔒</span>
          <span className="film-locksecs">{beat.seconds}s</span></div>
        <div className="film-cfoot">
          <div className="film-cfoot-row">
            <span className={`film-badge film-badge--${kind}`}>{kindLabel}</span>
          </div>
          <div className="film-cap film-cap--locked">
            {speaker ? <><span className="film-spk">{speaker}:</span> “{caption}”</> : caption}
          </div>
        </div>
      </article>
    );
  }
  return (
    <article className={`film-cell${selected ? ' is-sel' : ''}`} onClick={() => onSelect(index)}
             title={pfTake ? 'Click to see this scene\'s picture — correct it, or shoot it again' : undefined}>
      <Thumb beat={beat} stageState={stageState} />
      {pfChip && <span className="film-pf-chip">{pfChip}</span>}
      <div className="film-cfoot">
        <div className="film-cfoot-row">
          <span className={`film-badge film-badge--${kind}`}>{kindLabel}</span>
          {softened && <span className="film-soft"><IconSoftened s={12} /> Softened</span>}
        </div>
        {subLines.length ? (
          // MERGED CLIP — one row per line; each line can be edited on its own.
          <div className="film-lines">
            {subLines.map((l, i) => (
              <div className="film-line" key={l.sourceIndex}>
                <span className="film-line-txt">{l.speaker && <span className="film-spk">{l.speaker}:</span>} “{l.text}”</span>
                {stageState === 'edit' && onEditLine && (
                  <button className="film-line-edit" onClick={(e) => { e.stopPropagation(); onEditLine(index, l.sourceIndex, i + 1); }}
                          title={`Edit line ${i + 1} on its own — the clip splits into one shot per line`}>Edit</button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="film-cap">
            {speaker ? <><span className="film-spk">{speaker}:</span> “{caption}”</> : caption}
          </div>
        )}
        {stageState === 'edit' && (
          <div className="film-cell-ctrls" onClick={e => e.stopPropagation()}>
            <button
              className="film-ctrl film-ctrl--regen"
              disabled={regenBusy}
              onClick={() => (pfTake ? pfTake(index) : onRegenerate(index))}
              title={pfTake ? (pfChip ? 'Shoot this scene from its new picture — only this scene is shot'
                                      : 'Shoot this scene again from the same pictures — a new take')
                     : subLines.length ? 'Make fresh takes of this clip — its lines are re-rendered as separate shots'
                                       : 'Make a fresh take of this shot — same script, new render'}
            >
              {regenBusy ? <span className="film-ctrl-spin" /> : <IconRegenerate s={13} />}
              {regenBusy ? 'Regenerating…' : pfTake ? (pfChip ? 'Shoot' : 'New take') : 'Regenerate'}
            </button>
            <button className="film-ctrl" onClick={() => onDuplicate(index)} title="Repeat this shot straight after itself"><IconDuplicate s={13} /> Duplicate</button>
            <button className="film-ctrl film-ctrl--cut" onClick={() => onCut(index)} title="Remove this shot from the film — the rest stay as they are"><IconCut s={13} /> Cut</button>
            <span className="film-grip" title="Drag to reorder"><IconGrip s={15} /></span>
          </div>
        )}
      </div>
    </article>
  );
}

// ── Small glyphs for the header facts and card pills (stroke icons, same weight
// as filmIcons). Local so this file doesn't depend on new filmIcons exports.
const Glyph = ({ s = 13, children }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
       strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const GUser = (p) => <Glyph {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></Glyph>;
const GPin = (p) => <Glyph {...p}><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></Glyph>;
const GFilm = (p) => <Glyph {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 5v14M17 5v14M3 12h18" /></Glyph>;
const GPalette = (p) => <Glyph {...p}><path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8z" /><circle cx="7.5" cy="11" r="1" /><circle cx="11" cy="7" r="1" /><circle cx="16" cy="8" r="1" /></Glyph>;
const GLock = (p) => <Glyph {...p}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Glyph>;
const GEdit = (p) => <Glyph {...p}><path d="M4 20h4L19 9l-4-4L4 16z" /></Glyph>;
// The frame glyph draws the film's own shape: tall for 9:16, square, wide for 16:9.
const GFrame = ({ ar = '9:16', s = 13 }) => {
  const box = ar === '16:9' ? { x: 3, y: 7.5, w: 18, h: 9 } : ar === '1:1' ? { x: 5, y: 5, w: 14, h: 14 } : { x: 7.5, y: 3, w: 9, h: 18 };
  return <Glyph s={s}><rect x={box.x} y={box.y} width={box.w} height={box.h} rx="2" /></Glyph>;
};

// ── A section of the review stage that scrolls INSIDE itself (owner, 2026-10-15:
// two columns, as many rows as needed, vertical scroll only — never sideways).
// Cast and Places each get one, so both stay on screen however many there are.
// "Scroll for more" + a fade appear only while there is more below.
// NOTE: a <div>, never a <section> — landing.css styles bare `section` globally
// (100vh, 60px padding, centred flex) and it leaks into any section in the app.
function Zone({ title, sub, grow = 1, children }) {
  const ref = useRef(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setMore(
      el.scrollHeight > el.clientHeight + 2 && el.scrollTop + el.clientHeight < el.scrollHeight - 2);
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    if (ro) { ro.observe(el); if (el.firstElementChild) ro.observe(el.firstElementChild); }
    return () => { el.removeEventListener('scroll', update); if (ro) ro.disconnect(); };
  }, []);
  return (
    <div className="film-zone" style={{ flexGrow: grow }}>
      <div className="film-zone-h">
        <h3>{title}</h3>
        {sub && <span className="film-zone-sub">{sub}</span>}
        {more && <span className="film-zone-more" aria-hidden="true">Scroll for more ↓</span>}
      </div>
      <div ref={ref} className={`film-zone-scroll${more ? ' has-more' : ''}`}>
        <div className="film-g2">{children}</div>
      </div>
    </div>
  );
}

// ── Meet the cast — the review pause (stageState === 'plate_review') ──────────
// User-facing language throughout: "cast" not "character plates", "Redraw" not
// "regenerate", "make the film" not "render". Compact two-per-row card: portrait,
// name, two-line look, and Edit look / Redraw / Use your own photo. "Edit look"
// opens the description INSIDE the card (it works inside the scrolling zone, where
// a popover would be clipped). "Use your own photo" opens the consent gate first.
function CastMember({ name, info, busy, onRedraw, onUpload }) {
  const [desc, setDesc] = useState(info.description || '');
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState(null);
  const uploaded = info.source === 'upload';
  const recurring = !!info.recurring;   // series-aware: a locked, reused character
  // ADVERTISING MODE (2026-10-19): a photoreal ad's people are described in words —
  // no face is drawn (Seedance takes no realistic face images). The card shows the
  // written look; Edit look → Save stores the words. No Redraw, no own photo.
  const textOnly = !!info.text_only;
  const redraw = async (fromEditor) => {
    setErr(null);
    const r = await onRedraw(name, desc);
    if (r && r.error) setErr(r.error);
    else if (fromEditor) setEditing(false);
  };
  return (
    <article className={`film-cc${recurring ? ' is-locked' : ''}${editing ? ' is-editing' : ''}${busy ? ' is-busy' : ''}${textOnly ? ' is-text' : ''}`}>
      {!textOnly && (
        <div className="film-cc-img">
          {info.plate_url
            ? <img src={info.plate_url} alt={name} />
            : <div className="film-cc-empty" />}
          {busy && <div className="film-cc-veil" aria-label="Drawing…"><span className="film-spin film-spin--sm" /></div>}
        </div>
      )}
      <div className="film-cc-body">
        <div className="film-cc-name">
          <span className="film-cc-nm">{name}</span>
          {textOnly
            ? <span className="film-pill film-cc-wordpill" title="Photoreal ads describe people in words, so no face is drawn">In words</span>
            : recurring
            ? <span className="film-pill film-pill--series"><GLock s={9} /> Series</span>
            : uploaded && <span className="film-pill film-pill--photo">Your photo</span>}
        </div>
        {editing ? (
          <div className="film-cc-edit">
            <textarea className="film-cc-input" value={desc} spellCheck={false} autoFocus
              aria-label={`How ${name} looks`} placeholder="Describe how they look…"
              onChange={e => setDesc(e.target.value)} />
            {err && <div className="film-place-err" role="alert">{err}</div>}
            <div className="film-cc-row">
              <button className="film-sbtn" disabled={busy}
                onClick={() => { setDesc(info.description || ''); setErr(null); setEditing(false); }}
                title={textOnly ? 'Close without saving' : 'Close without redrawing'}>Cancel</button>
              {textOnly ? (
                <button className="film-sbtn film-sbtn--pri" disabled={busy || !desc.trim()} onClick={() => redraw(true)}
                  title="Save how they look — the ad uses these words">
                  {busy ? 'Saving…' : 'Save'}
                </button>
              ) : (
                <button className="film-sbtn film-sbtn--pri" disabled={busy || !desc.trim()} onClick={() => redraw(true)}
                  title="Draw this character again from the description above">
                  <IconRedraw s={12} /> Redraw
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <p className="film-cc-desc" title={desc}>{desc}</p>
            {err && <div className="film-place-err" role="alert">{err}</div>}
            <div className="film-cc-acts">
              {recurring ? (
                // Locked: returning cast keeps its canonical look so it stays identical
                // across episodes. No per-episode redraw (that would diverge them);
                // change a series character's look from My Series → Refresh look.
                <span className="film-cc-lockline">Same look in every episode</span>
              ) : textOnly ? (
                <button className="film-sbtn film-sbtn--grow" disabled={busy} onClick={() => setEditing(true)}
                  title="Change how they look, in words">
                  <GEdit s={12} /> Edit look
                </button>
              ) : (
                <>
                  <button className="film-sbtn film-sbtn--grow" disabled={busy} onClick={() => setEditing(true)}
                    title="Change how they look, then redraw">
                    <GEdit s={12} /> Edit look
                  </button>
                  <button className="film-sbtn" disabled={busy} onClick={() => redraw(false)}
                    title="Draw this character again from their description" aria-label={`Redraw ${name}`}>
                    <IconRedraw s={12} />
                  </button>
                  <button className="film-sbtn" disabled={busy} onClick={() => onUpload(name)}
                    title="Turn your own photo into this character, redrawn in the film's style"
                    aria-label={`Use your own photo for ${name}`}>
                    <IconUpload s={12} />
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  );
}

// ── Places — the film's locations at cast review (LOCATION_REVIEW, 2026-10-14) ──
// Painted right after the cast. The user can change how a place LOOKS (decor,
// materials, colours, wear, furniture style); its layout, doors and the things the
// scenes use (the "Kept" chips) stay where they are, and so do light / time /
// weather and how busy it is. Series locations are locked. Redraw only (no uploads).
const placeLabel = (name = '') => name.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  .replace(/\b\w/g, c => c.toUpperCase());

// Place plates are painted in the FILM's frame shape, so the thumbnail column is
// sized to that shape (a 9:16 place is narrow and tall, a 16:9 one wide).
const placeThumbW = (arValue) => (arValue === '9 / 16' ? 64 : arValue === '1 / 1' ? 84 : 112);

function PlaceCard({ name, info, busy, onRedraw, onRevert, arValue }) {
  const [look, setLook] = useState('');
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState(null);
  const recurring = !!info.recurring;
  const feats = Array.isArray(info.features) ? info.features : [];
  const go = async (fn) => {
    setErr(null);
    const r = await fn();
    if (r && r.error) setErr(r.error);
    else { setLook(''); setEditing(false); }
  };
  return (
    <article className={`film-pc${recurring ? ' is-locked' : ''}${editing ? ' is-editing' : ''}${busy ? ' is-busy' : ''}`}
             style={{ gridTemplateColumns: `${placeThumbW(arValue)}px minmax(0, 1fr)` }}>
      <div className="film-pc-img" style={{ aspectRatio: arValue }}>
        {info.plate_url
          ? <img src={info.plate_url} alt={placeLabel(name)} />
          : <div className="film-cc-empty" />}
        {busy && <div className="film-cc-veil" aria-label="Repainting…"><span className="film-spin film-spin--sm" /></div>}
      </div>
      <div className="film-cc-body">
        <div className="film-cc-name">
          <span className="film-cc-nm" title={info.description || ''}>{placeLabel(name)}</span>
          {recurring
            ? <span className="film-pill film-pill--series"><GLock s={9} /> Series</span>
            : info.edited && <span className="film-pill film-pill--photo">Redrawn</span>}
        </div>
        {feats.length > 0 && (
          <div className="film-pc-kept" title="The scenes use these, so they stay where they are">
            <small>Kept</small>
            {feats.map(f => <span key={f}>{f}</span>)}
          </div>
        )}
        {err && <div className="film-place-err" role="alert">{err}</div>}
        {editing ? (
          <div className="film-cc-edit">
            <textarea className="film-cc-input" value={look} spellCheck={false} maxLength={300} autoFocus
              aria-label={`How ${placeLabel(name)} should look`}
              placeholder="How should it look? e.g. run-down and dim, peeling paint, worn leather stools"
              onChange={e => setLook(e.target.value)} />
            <div className="film-cc-row">
              <button className="film-sbtn" disabled={busy}
                onClick={() => { setEditing(false); setLook(''); setErr(null); }}
                title="Close without repainting">Cancel</button>
              <button className="film-sbtn film-sbtn--pri" disabled={busy || !look.trim()}
                onClick={() => go(() => onRedraw(name, look.trim()))}
                title="Repaint this place with the new look — its layout, doors and the things the scenes use stay put">
                <IconRedraw s={12} /> Redraw
              </button>
            </div>
          </div>
        ) : (
          <div className="film-cc-acts">
            {recurring ? (
              <span className="film-cc-lockline">Same in every episode</span>
            ) : (
              <>
                <button className="film-sbtn film-sbtn--grow" disabled={busy} onClick={() => setEditing(true)}
                  title="Repaint this place with a new look — its layout, doors and the things the scenes use stay put">
                  <GEdit s={12} /> Change look
                </button>
                {info.edited && (
                  <button className="film-sbtn" disabled={busy} onClick={() => go(() => onRevert(name))}
                    title="Go back to the place as it was first drawn">
                    Original
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function PlacesZone({ places, status, onRedraw, onRevert, arValue }) {
  const [busy, setBusy] = useState(null);
  const list = places ? Object.entries(places) : [];
  if (status === 'failed' || (!list.length && status !== 'building')) return null;
  const run = async (name, fn) => { setBusy(name); try { return await fn(); } finally { setBusy(null); } };
  const building = status === 'building' && !list.length;
  return (
    <Zone title="Places" grow={2}
          sub={building ? 'Painting the places…'
            : `${list.length} place${list.length === 1 ? '' : 's'} · layout and props stay put when you redraw`}>
      {building
        ? [0, 1].map(i => (
            <article key={i} className="film-pc film-pc--skel"
                     style={{ gridTemplateColumns: `${placeThumbW(arValue)}px minmax(0, 1fr)` }}>
              <div className="film-pc-img" style={{ aspectRatio: arValue }}>
                <span className="film-cast-skel-shine" aria-hidden="true" />
              </div>
              <div className="film-cc-body">
                <span className="film-cast-skel-line film-cast-skel-line--title" aria-hidden="true" />
                <span className="film-cast-skel-line" aria-hidden="true" />
              </div>
            </article>
          ))
        : list.map(([name, info]) => (
            <PlaceCard key={name} name={name} info={info} busy={busy === name} arValue={arValue}
              onRedraw={(n, l) => run(n, () => onRedraw(n, l))}
              onRevert={(n) => run(n, () => onRevert(n))} />
          ))}
    </Zone>
  );
}

// ── Photoreal adults-only block (stageState === 'blocked') ────────────────────
// content_jobs.plan_film_for_job gates BEFORE any plate spend: a character that
// reads as a minor on the Veo/photoreal pathway hard-stops the plan, writes
//   beats_manifest = { block: { reason:'minor_photoreal', characters, message } }
// and fails the job (which also refunds the reservation, so nothing is charged).
// Without this card the blocked plan fell through to <EmptyStoryboard /> and the
// user saw an empty grid with no reason — the gate worked, the explanation did
// not. Amber, not red: this is a choice to make, not a failure to mourn.
// Scoped to photoreal only (the VEO_STYLES set); Seedance styles are untouched.
//
// COPY OWNERSHIP: `message` is the backend's own wording (content_jobs `_msg`) and
// already carries both ways forward, so it is rendered VERBATIM and never
// rewritten here. The hint below adds only what the backend does NOT say — that
// nothing was charged — and falls back to a full explanation only when no message
// arrives at all.
//
// Shape is confirmed (`characters` is a list of plain name strings), but object
// forms and missing keys are tolerated: a block must never crash the stage.
function ContentBlockCard({ block, videoStyle, isAd = false }) {
  // ADVERTISING MODE: the same card for an advert says "advert" and points to the Ad room.
  const noun = isAd ? 'advert' : 'film';
  const who = (Array.isArray(block.characters) ? block.characters : [])
    .map(c => (typeof c === 'string' ? c : (c && (c.name || c.character)) || ''))
    .map(s => String(s).trim())
    .filter(Boolean);
  const isMinor = block.reason === 'minor_photoreal';
  const styleName = videoStyle ? styleLabel(videoStyle) : 'photorealistic';
  const StyleName = styleName.charAt(0).toUpperCase() + styleName.slice(1);  // sentence-initial
  return (
    <div className="film-blockcard" role="alert">
      <span className="film-blockcard-badge">Adults only</span>
      <h3>{isMinor
        ? (videoStyle ? `This ${noun} can’t be made in ${StyleName}`
                      : `This ${noun} can’t be made photorealistically`)
        : `This ${noun} can’t be made as written`}</h3>
      <p className="film-blockcard-msg">
        {block.message || (isMinor
          ? `${StyleName} ${noun}s are adults-only, and ${who.length === 1 ? 'a character reads' : 'some characters read'} as a minor. `
            + 'Age them up in the script, or switch to a stylized style to keep them as they are.'
          : 'Something in this script can’t be filmed as written.')}
      </p>
      {who.length > 0 && (
        <div className="film-blockcard-who">
          {who.map((name, i) => (
            <span key={`${name}-${i}`} className="film-blockcard-chip">{name}</span>
          ))}
        </div>
      )}
      <p className="film-blockcard-hint">
        We stopped before making anything, so you haven’t been charged — edit the script
        in the {isAd ? <>Ad&nbsp;room</> : <>Writers&nbsp;Room</>} and build again whenever you’re ready.
      </p>
    </div>
  );
}

// ── A failed film (stageState === 'failed', 2026-12-18, pf_square) ────────────
// Jobs 14541 and 14462 were refused and refunded, and the storyboard went blank with the
// cast gone: it read as lost work. Now the card says why, in the job's own words and in full,
// and what was on screen stays under it, dimmed. Styled like the adults-only card.
// `failure` = useFilmJob's { scenes, message, refunded, length: { seconds, at1080 } | null }.
// Buttons: Try again / Change the film. A length stop instead offers what fixes it: at 1080,
// "Make it at 720" and "Shorten it"; otherwise only "Shorten it" (720 would not help there).
// A button shows only when the container hands over its handler.
function FailedFilmCard({ failure, isAd = false, onTryAgain, onChangeFilm, onMakeAt720, onShorten }) {
  const noun = isAd ? 'advert' : 'film';
  const title = failure.scenes ? 'We couldn’t draw the scenes' : `We couldn’t make the ${noun}`;
  const len = failure.length;
  const shorten = onShorten || onChangeFilm;
  return (
    <div className="film-blockcard film-blockcard--failed" role="alert">
      <span className="film-blockcard-badge">Stopped</span>
      <h3>{title}</h3>
      <p className="film-blockcard-msg">{failure.message}</p>
      {failure.refunded && <p className="film-blockcard-hint">Your credits have been returned.</p>}
      <div className="film-failcard-acts">
        {len ? (<>
          {len.at1080 && onMakeAt720 && (
            <button type="button" className="film-btn film-btn--primary" onClick={onMakeAt720}>Make it at 720</button>
          )}
          {shorten && (
            <button type="button" className={`film-btn${len.at1080 && onMakeAt720 ? '' : ' film-btn--primary'}`}
                    onClick={shorten}>Shorten it</button>
          )}
        </>) : (<>
          {onTryAgain && (
            <button type="button" className="film-btn film-btn--primary" onClick={onTryAgain}>Try again</button>
          )}
          {onChangeFilm && (
            <button type="button" className="film-btn" onClick={onChangeFilm}>{`Change the ${noun}`}</button>
          )}
        </>)}
      </div>
    </div>
  );
}

// What the failed job had on screen, dimmed and read-only: the cast's pictures and the
// scenes drawn so far, in the film's own frame shape.
function FailedKept({ castList, scenes, gridStyle }) {
  const faces = castList.filter(([, info]) => info && (info.plate_url || info.text_only));
  const drawn = scenes.filter(s => s && s.url);
  if (!faces.length && !drawn.length) return null;
  return (
    <div className="film-failkept" aria-label="What was made before it stopped">
      {faces.length > 0 && (
        <div className="film-failkept-cast">
          {faces.map(([name, info]) => (
            <figure key={name} className="film-failkept-face">
              {info.plate_url ? <img src={info.plate_url} alt={name} /> : <span className="film-failkept-txt">{name.slice(0, 1)}</span>}
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {drawn.length > 0 && (
        <div className="film-grid film-grid--pf" style={gridStyle}>
          {drawn.map(sc => <SceneCell key={`kept-${sc.index}`} scene={sc} making={null} beat={null} />)}
        </div>
      )}
    </div>
  );
}

// ── Building your cast — the render pause (castPhase === 'cast_rendering') ─────
// Placeholder slots that show WHERE (and, once names are known, WHO) is being
// drawn, so the wait reads as progress. Uses the same .film-cc card and the same
// scrolling Zone as Meet the cast, so a finished portrait drops into the exact
// slot it will keep — each slot swaps to the real image the moment its plate_url
// exists (progressive); with no cast list yet we show 4 generic slots. The
// "no need to click again" message now lives in the dock (the dock and this grid
// read the same castPhase, so they never disagree). Presentational only.
function CastBuilding({ castList }) {
  const slots = castList.length > 0 ? castList : [[null, null], [null, null], [null, null], [null, null]];
  return (
    <Zone title="Cast" grow={3}
          sub={castList.length ? `Drawing ${castList.length} character${castList.length === 1 ? '' : 's'}…` : 'Drawing your characters…'}>
      {slots.map(([name, info], i) => {
        const ready = !!(info && info.plate_url);
        return (
          <article key={name || `slot-${i}`} className={`film-cc film-cc--skel${ready ? ' is-ready' : ''}`}>
            <div className="film-cc-img">
              {ready ? (
                <img src={info.plate_url} alt={name || ''} />
              ) : (
                <>
                  <svg className="film-cast-skel-sil" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="12" cy="8.5" r="4" />
                    <path d="M4.5 20.5c0-3.6 3.4-5.8 7.5-5.8s7.5 2.2 7.5 5.8z" />
                  </svg>
                  <span className="film-cast-skel-shine" aria-hidden="true" />
                </>
              )}
            </div>
            <div className="film-cc-body">
              {name
                ? <div className="film-cc-name"><span className="film-cc-nm">{name}</span></div>
                : <span className="film-cast-skel-line film-cast-skel-line--title" aria-hidden="true" />}
              {!ready && (
                <>
                  <span className="film-cast-skel-line" aria-hidden="true" />
                  <span className="film-cast-skel-line film-cast-skel-line--short" aria-hidden="true" />
                </>
              )}
            </div>
          </article>
        );
      })}
    </Zone>
  );
}

function ConsentModal({ onAgree, onCancel }) {
  const [agreed, setAgreed] = useState(false);
  return (
    <div className="film-modal-scrim" onClick={onCancel}>
      <div className="film-modal" onClick={e => e.stopPropagation()}>
        <div className="film-modal-k">Before you upload</div>
        <h2 className="film-modal-h">Use your own images</h2>
        <p className="film-modal-p">You can turn a photo into a character. Every image you upload is
          redrawn in the film's style — it becomes a painted character, not a photo of a real person.</p>
        <div className="film-modal-terms">
          By continuing you confirm you <b>own or have permission to use</b> each image you upload,
          and that it doesn't show anyone who hasn't agreed to appear. You're responsible for the
          images you provide.
        </div>
        <label className="film-modal-check">
          <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
          <span>I understand, and I have the right to use the images I upload.</span>
        </label>
        <div className="film-modal-foot">
          <button className="film-btn film-btn--ghost" onClick={onCancel} title="Close without uploading">Cancel</button>
          <button className="film-btn film-btn--primary" disabled={!agreed} onClick={onAgree}
                  title={agreed ? 'Record your agreement and choose a photo' : 'Tick the box first'}>Agree &amp; continue</button>
        </div>
      </div>
    </div>
  );
}

/* ── "PREVIOUSLY ON" — the cold-open slot (2026-10-15, Option A; SERIES_RECAP=1) ──
   Series episodes, finished films. The recap is shot 00: the first card in the grid,
   right where it plays. It replaces the old purple RecapBar above the grid AND the
   separate recap cell inside it — one card for one feature.
     · off          → an empty film-leader slot: "Add recap" opens the clip picker
                      FIRST; nothing is built until the user confirms (POST /recap
                      only fires from the drawer's "Add recap").
     · on           → the recap itself: the chosen clips as a mosaic ending on the
                      last moment, plays inline, Edit recap / Remove.
     · unavailable  → the server's reason, greyed, no button.
   The drawer (RecapDrawer) spans the grid under the first row: up to three clips
   (the previous episode's final beat always closes it and can't be unpicked), the
   narrator voice or "No narrator", and Add / Rebuild — Rebuild only after a change.
   Building, removing or rebuilding re-cuts the film on THIS job like any edit
   (busy overlay + poll; one job at a time); errors arrive as the
   "Previously on: …" notice. Not counted in the episode's length. ── */
const MAX_RECAP_CLIPS = 3;

const recapVoiceLabel = (recap, id) => {
  if (!id || id === 'none') return id === 'none' ? 'No narrator' : null;
  const v = ((recap && recap.voices) || []).find(x => x.id === id);
  return v ? v.label : null;
};

function RecapSlot({ recap, beat, busy, open, onOpen, onRemove }) {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const prev = recap.previous_episode || {};
  const epName = prev.ordinal ? `Episode ${prev.ordinal}` : 'the last episode';

  if (!recap.on) {
    const na = !recap.available;
    return (
      <article className={`film-recap film-recap--off${na ? ' is-na' : ''}${open ? ' is-open' : ''}`}
               aria-label="Previously on">
        <div className="film-recap-leader">
          <span className="film-recap-ring" aria-hidden="true"><b>3</b></span>
          <h4>Previously on</h4>
          {na ? (
            <>
              <p>{recap.reason || `Needs ${epName} finished in full before it can be recapped.`}</p>
              <small>Unlocks once {epName} is finished</small>
            </>
          ) : (
            <>
              <p>Open with a 10–20s recap of {epName}, ending on its last moment.</p>
              <button type="button" className="film-sbtn film-sbtn--pri" disabled={busy || open} onClick={onOpen}
                      title={`Choose which moments of ${epName} the recap shows — nothing is made until you confirm`}>
                + Add recap
              </button>
              <small>Not counted in this episode's length</small>
            </>
          )}
        </div>
      </article>
    );
  }

  // ON — the mosaic of what the recap shows (picked clips + the closing moment).
  const cands = recap.candidates || [];
  const byIndex = new Map(cands.map(c => [c.index, c]));
  const cur = recap.current || {};
  const picked = (cur.montage || []).map(i => byIndex.get(i)).filter(Boolean).slice(0, MAX_RECAP_CLIPS);
  const cliff = cands.find(c => c.cliffhanger);
  const tiles = [...picked];
  while (tiles.length < MAX_RECAP_CLIPS) tiles.push(null);
  const clipUrl = beat && beat.clipUrl;
  const secs = beat && beat.seconds;
  const narration = (beat && beat.raw && beat.raw.recap && beat.raw.recap.narration) || '';
  const voice = recapVoiceLabel(recap, cur.voice_id);
  const play = (e) => {
    e.stopPropagation();
    const v = videoRef.current;
    if (!v) return;
    try { v.currentTime = 0; } catch (_) {}
    v.play().then(() => setPlaying(true)).catch(() => {});
  };
  return (
    <article className={`film-recap film-recap--on${open ? ' is-open' : ''}`} aria-label="Previously on">
      <div className="film-recap-mosaic">
        {tiles.map((c, i) => (
          <div key={c ? c.index : `empty-${i}`} className="film-recap-tile"
               style={c && c.poster_url ? { backgroundImage: `url(${c.poster_url})` } : undefined} />
        ))}
        <div className="film-recap-tile is-cliff"
             style={cliff && cliff.poster_url ? { backgroundImage: `url(${cliff.poster_url})` } : undefined}>
          <span>Ends here</span>
        </div>
        <span className="film-recap-sprocket is-l" aria-hidden="true" />
        <span className="film-recap-sprocket is-r" aria-hidden="true" />
        <span className="film-n">00</span>
        {clipUrl && (
          <video ref={videoRef} className={`film-recap-vid${playing ? ' is-on' : ''}`} src={`${clipUrl}#t=0.1`}
                 playsInline preload="metadata" controls={playing} onEnded={() => setPlaying(false)} />
        )}
        {clipUrl && !playing && (
          <button type="button" className="film-play film-recap-play" onClick={play}
                  aria-label="Play the recap" title="Play the recap"><IconPlay s={16} /></button>
        )}
        {!playing && (
          <div className="film-recap-title">
            <b>Previously on</b>
            <span>{epName}{secs ? ` · ~${secs}s` : ''}</span>
          </div>
        )}
      </div>
      <div className="film-cfoot">
        <div className="film-cfoot-row">
          <span className="film-badge film-badge--recap">Recap{voice ? ` · ${voice}` : ''}</span>
        </div>
        <div className="film-cap">{narration || `A short recap of ${epName} before this one starts.`}</div>
        <div className="film-cell-ctrls">
          <button type="button" className={`film-ctrl${open ? ' is-on' : ''}`} disabled={busy || open} onClick={onOpen}
                  title="Change which moments it shows, or the narrator">Edit recap</button>
          <button type="button" className="film-ctrl film-ctrl--cut" disabled={busy} onClick={onRemove}
                  title="Take the recap off — the episode starts straight away">Remove</button>
        </div>
      </div>
    </article>
  );
}

function RecapDrawer({ recap, picks, voice, busy, onToggle, onVoice, onCancel, onApply }) {
  const prev = recap.previous_episode || {};
  const epName = prev.ordinal ? `Episode ${prev.ordinal}` : 'the last episode';
  const cur = recap.current || {};
  const isAdd = !recap.on;
  const changed = isAdd || (cur.voice_id || '') !== (voice || '')
    || JSON.stringify(cur.montage || []) !== JSON.stringify(picks);
  const voices = recap.voices || [];
  const cands = recap.candidates || [];
  return (
    <div className="film-recap-drawer" role="group" aria-label="Previously on — choose clips and narrator">
      <div className="film-recap-dmain">
        <div className="film-zone-h">
          <h3>Clips from {epName}</h3>
          <span className="film-zone-sub">
            {picks.length} of {MAX_RECAP_CLIPS} picked · the last moment always closes it
          </span>
        </div>
        <div className="film-recap-clips">
          {cands.map(c => {
            const on = c.cliffhanger || picks.includes(c.index);
            const n = picks.indexOf(c.index) + 1;
            const full = !on && picks.length >= MAX_RECAP_CLIPS;
            return (
              <button type="button" key={c.index} disabled={c.cliffhanger || busy}
                      className={`film-recap-clip${on ? ' is-on' : ''}${c.cliffhanger ? ' is-cliff' : ''}${full ? ' is-full' : ''}`}
                      onClick={() => onToggle(c.index)}
                      style={c.poster_url ? { backgroundImage: `url(${c.poster_url})` } : undefined}
                      aria-pressed={c.cliffhanger ? undefined : on}
                      title={c.cliffhanger ? `The last moment of ${epName} — the recap always ends on it`
                             : on ? 'In the recap — click to leave it out'
                             : full ? `Up to ${MAX_RECAP_CLIPS} clips — remove one first` : 'Add this moment to the recap'}>
                {!c.cliffhanger && <i aria-hidden="true">{on ? n : ''}</i>}
                <span>{c.cliffhanger ? 'Ends on this' : (c.line || c.visual || `Shot ${c.index}`)}</span>
              </button>
            );
          })}
          {!cands.length && <p className="film-recap-none">The recap uses the last moment of {epName}.</p>}
        </div>
      </div>
      <div className="film-recap-dside">
        <label className="film-recap-lbl" htmlFor="film-recap-voice">Narrator</label>
        <select id="film-recap-voice" className="film-recap-voice" value={voice} disabled={busy}
                onChange={(e) => onVoice(e.target.value)} title="Who narrates the recap">
          {voices.map(v => (
            <option key={v.id} value={v.id}>{v.label}{v.id === recap.default_voice ? ' (default)' : ''}</option>
          ))}
          <option value="none">No narrator</option>
        </select>
        <small>~10–20s before Episode {(prev.ordinal || 0) + 1}'s first shot. Not counted in its length.</small>
        <div className="film-cc-row">
          <button type="button" className="film-sbtn" disabled={busy} onClick={onCancel}
                  title="Close without changing anything">Cancel</button>
          <button type="button" className="film-sbtn film-sbtn--pri" disabled={busy || !changed} onClick={onApply}
                  title={isAdd ? 'Make the recap with these clips and this voice'
                         : changed ? 'Rebuild the recap with these clips and this voice' : 'Change a clip or the voice first'}>
            {isAdd ? 'Add recap' : 'Rebuild recap'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── ADVERTISING MODE (2026-10-19) — the storyboard for an ad ────────────────────
// Before anything is planned, an ad's storyboard shows its script as PLAN cards (one per
// VISUAL: block, with the line spoken over it), then the END CARD the studio composes
// (logo, offer, call to action, disclosure — never filmed). The end card also closes
// the grid in the later stages. Nothing here spends money; "Review cast" is the same
// action as the Ad room's button, and is greyed while ad renders are switched off.
export function parseAdPlan(script) {
  const lines = String(script || '').split('\n').map(l => l.trim());
  const beats = [];
  let cur = null, speaker = null;
  const close = () => { if (cur) beats.push(cur); cur = null; speaker = null; };
  lines.forEach((l) => {
    if (/^VISUAL:/i.test(l)) { close(); cur = { visual: l.replace(/^VISUAL:\s*/i, ''), speaker: '', line: '', vo: false }; return; }
    if (!cur || !l || /^\[/.test(l)) { if (/^\[FADE/i.test(l)) close(); return; }
    if (l === l.toUpperCase() && /[A-Z]/.test(l) && l.length < 48 && !cur.line) {
      speaker = l.replace(/\s*\(.*\)\s*$/, '').trim(); cur.vo = /\((V\.?O\.?|O\.?S\.?)\)/i.test(l); return;
    }
    if (speaker && !cur.line) { cur.speaker = speaker; cur.line = l; return; }
    if (!speaker) cur.visual = `${cur.visual} ${l}`.trim();
  });
  close();
  return beats.map((b, i) => ({
    index: i + 1,
    kind: b.line ? (b.vo ? 'vo_broll' : 'dialogue') : 'pure_visual',
    speaker: b.speaker, line: b.line, visual: b.visual,
  }));
}

function AdPlanCell({ beat }) {
  const Kico = KIND_ICON[beat.kind] || IconVisual;
  return (
    <article className="film-cell sb-ad-plan" title="Planned from the script — nothing is made yet">
      <div className="film-thumb film-thumb--plan"><span className="film-n">{pad(beat.index)}</span><Kico s={20} /><span className="film-chip">Plan</span></div>
      <div className="film-cfoot">
        <div className="film-cfoot-row"><span className={`film-badge film-badge--${beat.kind}`}>{beat.kind.replace('_', ' ')}</span></div>
        <div className="film-cap">{beat.visual}</div>
        {beat.line && <div className="film-cap sb-ad-line"><span className="film-spk">{beat.speaker}:</span> “{beat.line}”</div>}
      </div>
    </article>
  );
}

function AdEndCard({ ad, onOpen = null }) {
  // STEP 4 part 1 (AD_COMPOSE): the cell shows the saved finish choices and opens the picker.
  const f = ad.composeOpen ? ad.finish : null;
  const open = onOpen ? {
    role: 'button', tabIndex: 0, onClick: onOpen,
    onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } },
  } : {};
  const brandStyle = f ? { '--sb-ec-brand': f.brand_color, '--sb-ec-ink': f.ink || '#FFFFFF' } : undefined;
  return (
    <article className={`film-cell sb-ad-endcard${onOpen ? ' is-open' : ''}${f && f.end_card === 'slate' ? ' is-slate' : ''}`}
             style={brandStyle} {...open}
             title={onOpen ? 'Choose the end card, AI label, captions and brand colour'
                           : 'Drawn by the studio over the end of the film — not filmed'}>
      <div className="film-thumb sb-ad-endcard-th">
        {ad.endCard ? <span className="film-dur">{ad.endCard}s</span> : null}
        {onOpen ? <span className="sb-ad-ec-design" aria-hidden="true">Design ›</span> : null}
        <div className="sb-ad-ec">
          {ad.logo ? <img className="sb-ad-ec-logo" src={ad.logo.url} alt="" /> : null}
          {!ad.logo || !f || f.show_name !== false ? <b>{ad.brand || 'Your brand'}</b> : null}
          {ad.offer && <small>{ad.offer}</small>}
          {ad.cta ? <span className="sb-ad-ec-cta">{ad.cta}</span> : null}
        </div>
      </div>
      <div className="film-cfoot">
        <div className="film-cfoot-row"><span className="film-badge sb-ad-badge">End card</span>
          {f && <span className="sb-ad-ec-sw" aria-hidden="true" />}</div>
        <div className="film-cap">{f
          ? `${endCardLabel(f.end_card)} · AI label: ${aiLabelLabel(f.ai_label).toLowerCase()} · captions ${f.captions ? 'on' : 'off'}`
          : 'Added by the studio: logo, offer, call to action and the AI label.'}</div>
      </div>
    </article>
  );
}

// ── PICTURE-FIRST (2026-12-06, step 1) — the scenes of a picture-first film ──────────
// Picture-first draws every scene's picture BEFORE any clip is shot, and (with the pause
// on) waits for the user's yes. `scenes` = one cell per Director's shot, as the backend
// writes it (picture_first.scene_cells): {index, picture, url, end_picture, end_url, kind,
// place, verdict, big[], small[], notes[], stale, …}. Step 1 is LOOK ONLY: the scene grid
// (three across), a viewer to see one scene large, and the yes / no. Correcting a picture
// is step 2. None of this renders for a film with no picture-first record.
const sceneNotes = (sc) => (sc && Array.isArray(sc.notes) ? sc.notes.filter(n => n && !n.reverted) : []);
const sceneBig = (sc) => (sc && Array.isArray(sc.big) ? sc.big.filter(Boolean) : []);
const sceneNeedsLook = (sc) => !!(sc && sc.url && (sc.stale || sceneBig(sc).length
  || sc.verdict === 'FAIL' || sc.verdict === 'REFUSED'));
const STALE_LINE = 'Built on a picture corrected since. It still shows the old scene.';

// One scene's state in a word, and the remark to show under it. The picture checker is "the
// assistant" on screen (owner, 7 Dec). It informs; it never blocks — a flagged scene can
// still be approved.
function sceneStatus(sc, making) {
  if (!sc || !sc.url) return { key: 'wait', label: making === 'drawing' ? 'Being drawn' : 'Not drawn' };
  const big = sceneBig(sc);
  if (sc.stale) return { key: 'stale', label: 'Redraw this', find: STALE_LINE };
  if (sceneNeedsLook(sc)) {
    return { key: 'look', label: 'Look at this',
             find: big.length ? `${big[0]}${big.length > 1 ? ` (+${big.length - 1} more)` : ''}` : '' };
  }
  const n = sceneNotes(sc).length;
  if (n) return { key: 'note', label: `Corrected · ${n} note${n === 1 ? '' : 's'}` };
  if (sc.verdict === 'PASS') return { key: 'ok', label: 'Checked' };
  return { key: 'wait', label: 'Not checked' };
}

// The tile's picture: the small copy when the backend made one (thumb_url), else the picture
// itself — which is a large file, so the tile says "Loading…" until it is in (it used to be
// blank meanwhile; owner, 7 Dec).
function ScenePicture({ scene }) {
  const src = scene.thumb_url || scene.url;
  const [state, setState] = useState('loading');           // loading | in | failed
  useEffect(() => { setState('loading'); }, [src]);
  const ref = useRef(null);
  useEffect(() => { const i = ref.current; if (i && i.complete && i.naturalWidth > 0) setState('in'); }, [src]);
  return (<>
    <img ref={ref} className={`film-scene-img${state === 'in' ? ' is-in' : ''}`} src={src} alt={`Scene ${scene.index}`}
         loading="lazy" onLoad={() => setState('in')} onError={() => setState('failed')} />
    {state !== 'in' && (
      <span className={`film-scene-load${state === 'failed' ? ' is-failed' : ''}`}>
        {state === 'failed' ? 'Picture did not load — click to view' : 'Loading the picture…'}
      </span>
    )}
  </>);
}

// PF_LIVE_CLIPS: a scene's clip on its tile. The picture stays the tile's face (it is what the clip
// opens on); a play button sits on it, and the clip is fetched only when it is pressed. A click
// anywhere else on the tile still opens the scene's picture.
function SceneClip({ clip, index }) {
  const ref = useRef(null);
  const [state, setState] = useState('idle');             // idle | loading | playing
  useEffect(() => { setState('idle'); }, [clip.url]);
  const stay = (e) => e.stopPropagation();                // the tile's own click / keys open the picture
  const play = (e) => {
    e.stopPropagation();
    const v = ref.current;
    if (!v || state !== 'idle') return;
    setState('loading');
    try { if (v.currentTime > 0) v.currentTime = 0; } catch (_) {}
    let p = null;
    try { p = v.play(); } catch (_) { setState('idle'); return; }
    if (p && typeof p.then === 'function') p.then(() => setState('playing')).catch(() => setState('idle'));
    else setState('playing');
  };
  return (<>
    <video ref={ref} className={`film-thumb-vid film-scene-vid${state === 'playing' ? ' is-on' : ''}`} src={clip.url}
           playsInline preload="none" controls={state === 'playing'} onClick={stay} onKeyDown={stay}
           onEnded={() => setState('idle')} />
    {state !== 'playing' && (
      <button type="button" className="film-play film-scene-play" onClick={play} onKeyDown={stay}
              aria-label={`Play the clip of scene ${index}`} title="Play this scene's clip">
        {state === 'loading' ? <span className="film-spin film-spin--sm" /> : <IconPlay s={16} />}
      </button>
    )}
  </>);
}

function SceneCell({ scene, beat, making, onOpen, busy = false, clip = null }) {
  const st = busy ? { key: 'wait', label: 'Being corrected' } : sceneStatus(scene, making);
  const kind = (beat && beat.kind) || 'pure_visual';
  const speaker = (beat && beat.speaker) || '';
  const caption = (beat && beat.caption) || '';
  const canOpen = !!(scene.url && onOpen);
  const open = canOpen ? () => onOpen(scene.index) : undefined;
  return (
    <article className={`film-cell film-scene${canOpen ? '' : ' is-locked'}`}
             onClick={open} role={canOpen ? 'button' : undefined} tabIndex={canOpen ? 0 : undefined}
             onKeyDown={canOpen ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } } : undefined}
             title={canOpen ? 'Click to view this scene' : undefined}>
      <div className={`film-thumb film-thumb--scene${scene.url ? '' : ' is-wait'}`}>
        {scene.url
          ? <ScenePicture scene={scene} />
          : <IconVisual s={20} />}
        {clip && scene.url && <SceneClip clip={clip} index={scene.index} />}
        {canOpen && <span className="film-scene-view" aria-hidden="true">Click to view</span>}
        <span className="film-n">{pad(scene.index)}</span>
        {scene.url && scene.end_url && (
          <span className="film-scene-end" title="This shot ends on a picture of its own">+ end picture</span>
        )}
        {beat && beat.seconds ? <span className="film-dur">{beat.seconds}s</span> : null}
      </div>
      <div className="film-cfoot">
        <div className="film-cfoot-row">
          <span className={`film-badge film-badge--${kind}`}>{kind.replace('_', ' ')}</span>
          <span className={`film-scene-pill is-${st.key}`}>{st.label}</span>
          {clip && <span className="film-scene-pill is-shot" title="This scene's clip is made">Shot</span>}
        </div>
        {caption && (
          <div className="film-cap">
            {speaker ? <><span className="film-spk">{speaker}:</span> “{caption}”</> : caption}
          </div>
        )}
        {st.find && <div className="film-scene-find"><IconBot s={13} /><span>{st.find}</span></div>}
      </div>
    </article>
  );
}

// One scene, large: the picture it opens on (and the one it ends on, when it has one), the
// Director's words for the shot, what the assistant saw, and the user's notes so far.
// STEP 2 (2026-12-07): at the scenes' review the viewer also CORRECTS the picture it shows
// (onCorrect given): a note box and Fix it / Draw it again / Undo last correction. The
// request names the scene and which of its two pictures is on screen. One change at a
// time: while one runs (`busy`) every control waits. A refused change comes back as
// `notice` ("Edit not applied: …") and the note stays in the box for another try; an
// applied one clears it. Nothing here shoots a clip.
const CORRECTING = { fix: 'Correcting this picture…', redraw: 'Drawing it again…', undo: 'Putting the earlier picture back…' };

// STEP 3 (2026-12-07): on a FINISHED film (`film` given: { beatOf(sceneIndex) → the beat's
// number or null, onAsk(beatIndex, ask), outOfDate: how many scenes' clips are older than
// their picture }) the same controls correct the PICTURE ONLY (shoot: false) — the picture
// is looked at before any clip is made, as at the review. Then "Shoot this scene" makes
// THIS scene's clip from its pictures as they are now — one scene at a time, never every
// changed scene at once (owner, 7 Dec 15:50: "users must shoot only that scene not the entire
// thing"; the backend's `reshoot` on one beat, checked by the backend window 17:55). "New
// take" is the same request on a scene whose picture has not changed.
// STEP 4: a shot with no clip says why (`refusal`), and what was changed to get a clip
// made (`changed`), in the backend's own plain sentences.
function SceneViewer({ scenes, beats, index, onIndex, onClose, review, film = null,
                       onCorrect = null, busy = null, notice = null, onDismissNotice = null }) {
  const drawn = scenes.filter(s => s && s.url);
  const pos = drawn.findIndex(s => s.index === index);
  const sc = pos >= 0 ? drawn[pos] : null;
  const [which, setWhich] = useState('start');
  useEffect(() => { setWhich('start'); }, [index]);
  // the notes being written, one per picture ("scene:start" / "scene:end"), so walking the
  // scenes does not lose one. `sentRef` = the key of the correction now running.
  const [drafts, setDrafts] = useState({});
  const sentRef = useRef(null);
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) {                        // the correction came back
      const k = sentRef.current; sentRef.current = null;
      if (k && !notice) setDrafts(d => { const n = { ...d }; delete n[k]; return n; });   // applied → that note is done
    }
    wasBusy.current = !!busy;
  }, [busy, notice]);
  const go = (d) => { if (pos >= 0 && drawn.length) onIndex(drawn[(pos + d + drawn.length) % drawn.length].index); };
  // Esc closes, the arrow keys walk the scenes. The handler reads the latest go / onClose
  // through a ref, so it is bound once.
  const keyRef = useRef(null);
  keyRef.current = { go, onClose };
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '')) return;
      if (e.key === 'Escape') keyRef.current.onClose();
      else if (e.key === 'ArrowLeft') keyRef.current.go(-1);
      else if (e.key === 'ArrowRight') keyRef.current.go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!sc) return null;
  const beat = (beats || []).find(b => b.index === sc.index) || null;
  const big = sceneBig(sc);
  const small = Array.isArray(sc.small) ? sc.small.filter(Boolean) : [];
  const allNotes = sceneNotes(sc);
  const hasEnd = !!sc.end_url;
  const atEnd = which === 'end' && hasEnd;
  const st = sceneStatus(sc, null);
  const clean = !sc.stale && !big.length && !small.length;
  // the notes of the picture ON SCREEN (picture_first v1.14 names the picture on each note;
  // a note without a name, from an older record, is shown for both pictures of the shot)
  const shownName = atEnd ? sc.end_picture : sc.picture;
  const notes = allNotes.filter(n => !n.picture || n.picture === shownName);
  const beatIdx = film ? film.beatOf(sc.index) : null;          // the beat of this scene in the user's cut
  const inFilm = !!(film && beatIdx != null);
  const canCorrect = review ? !!onCorrect : !!(inFilm && film.onAsk);
  const draftKey = `${sc.index}:${atEnd ? 'end' : 'start'}`;
  const draft = drafts[draftKey] || '';
  const busyHere = !!(busy && (busy.index == null || busy.index === sc.index));
  const send = (mode) => {
    if (!canCorrect || busy) return;
    const text = draft.trim();
    if (mode === 'fix' && !text) return;
    sentRef.current = draftKey;
    const ask = { mode, note: mode === 'undo' ? '' : text, picture: atEnd ? 'end' : 'start' };
    if (review) onCorrect(sc.index, ask);
    else film.onAsk(beatIdx, { ...ask, shoot: false });          // the picture only; the clip waits for "Shoot"
  };
  const changed = Array.isArray(sc.changed) ? sc.changed.filter(Boolean) : [];
  return (
    <div className="film-sv" role="dialog" aria-label={`Scene ${pad(sc.index)}`}>
      <div className="film-sv-head">
        <button type="button" className="film-sbtn" onClick={onClose} title="Back to every scene (Esc)">← All scenes</button>
        <b className="film-sv-title">Scene {pad(sc.index)}<small> · {pos + 1} of {drawn.length}</small></b>
        {sc.place && <span className="film-sv-place">{placeLabel(sc.place)}</span>}
        <span className="film-sv-grow" />
        <button type="button" className="film-sbtn film-sv-nav" onClick={() => go(-1)}
                aria-label="Previous scene" title="Previous scene (←)">‹</button>
        <button type="button" className="film-sbtn film-sv-nav" onClick={() => go(1)}
                aria-label="Next scene" title="Next scene (→)">›</button>
      </div>
      <div className="film-sv-body">
        <div className="film-sv-pic">
          <div className="film-sv-frame">
            <img src={atEnd ? sc.end_url : sc.url}
                 alt={atEnd ? `Scene ${sc.index}: the picture it ends on` : `Scene ${sc.index}: the picture it opens on`} />
            {busyHere && (
              <div className="film-sv-busy" role="status">
                <div className="film-spin" /><span>{busy.label || CORRECTING[busy.mode] || CORRECTING.fix}</span>
              </div>
            )}
          </div>
          {hasEnd && (
            <div className="film-sv-seg" role="group" aria-label="Which picture of this shot">
              <button type="button" className={atEnd ? '' : 'is-on'} aria-pressed={!atEnd}
                      onClick={() => setWhich('start')} title="The picture this shot opens on">Opens on</button>
              <button type="button" className={atEnd ? 'is-on' : ''} aria-pressed={atEnd}
                      onClick={() => setWhich('end')} title="The picture this shot ends on">Ends on</button>
            </div>
          )}
        </div>
        <div className="film-sv-side">
          {notice && !busy && (canCorrect || film) && (
            <div className="film-sv-notice" role="status">
              <div><b>Not changed.</b> {notice.slice(notice.indexOf(':') + 1).trim()}
                <span>{review ? ' This scene is as it was. Your note is still in the box.' : ' Your film is as it was.'}</span></div>
              {onDismissNotice && (
                <button type="button" className="film-notice-x" onClick={onDismissNotice}
                        aria-label="Dismiss" title="Dismiss">×</button>
              )}
            </div>
          )}
          {beat && (beat.visual || beat.caption) && (
            <div className="film-sv-block">
              <h4>In the script</h4>
              {beat.visual && <p>{beat.visual}</p>}
              {beat.caption && beat.caption !== beat.visual && (
                <p>{beat.speaker ? <><span className="film-spk">{beat.speaker}:</span> “{beat.caption}”</> : beat.caption}</p>
              )}
            </div>
          )}
          <div className="film-sv-block">
            <div className="film-sv-bh">
              <h4 className="film-sv-bot"><span className="film-sv-botmark"><IconBot s={14} /></span>What the assistant saw</h4>
              <span className={`film-scene-pill is-${st.key}`}>{st.label}</span>
            </div>
            {sc.stale && <p className="film-sv-warn">{STALE_LINE}</p>}
            {big.map((t, i) => <p key={`b${i}`} className="film-sv-warn">{t}</p>)}
            {small.map((t, i) => <p key={`s${i}`} className="film-sv-small">Smaller: {t}</p>)}
            {clean && <p>{sc.verdict ? 'It found nothing wrong in this picture.' : 'This picture was not checked.'}</p>}
            <small>The assistant only informs. You decide.</small>
          </div>
          {sc.refusal && (
            <div className="film-sv-block film-sv-refusal">
              <h4>No clip for this shot</h4>
              {sc.refusal.reason && <p className="film-sv-warn">{sc.refusal.reason}</p>}
              {sc.refusal.tried && <p>{sc.refusal.tried}</p>}
              {sc.refusal.do && <p>{sc.refusal.do}</p>}
              {film && !inFilm && <small>This shot is not in your film, so it cannot be shot again from here.</small>}
            </div>
          )}
          {changed.length > 0 && (
            <div className="film-sv-block">
              <h4>Changed to get this clip made</h4>
              {changed.map((c, i) => (
                <p key={`c${i}`}>
                  {c.said || (c.what === 'line' ? 'A line was spoken in other words.'
                            : c.what === 'sound' ? 'The clip was made without generated sound.'
                            : 'The faces in its pictures were repainted.')}
                  {c.was && c.now && <span className="film-sv-small"><br />Written: “{c.was}”<br />Spoken: “{c.now}”</span>}
                </p>
              ))}
            </div>
          )}
          {film && !inFilm && !sc.refusal && (
            <p className="film-sv-foot">This shot is not in your film (it was cut), so it is only shown here.</p>
          )}
          {inFilm && sc.clip_out_of_date && (
            <div className="film-sv-block film-sv-ood">
              <h4>Not shot yet</h4>
              <p>This scene has a new picture. Its clip in the film still shows the earlier one.</p>
              <div className="film-sv-acts">
                <button type="button" className="film-btn film-btn--primary film-sv-btn" disabled={!!busy}
                        onClick={() => { if (!busy) film.onAsk(beatIdx, { mode: 'reshoot' }); }}
                        title="Make this scene's clip from its picture as it is now, and put it into the film — only this scene is shot">
                  Shoot this scene
                </button>
              </div>
              <small>Only this scene is shot.{film.outOfDate > 1 ? ' The other scenes with a new picture wait until you shoot them.' : ''}</small>
            </div>
          )}
          {canCorrect && (
            <div className="film-sv-block film-sv-fix">
              <h4>Correct this picture{hasEnd && <small> · the one it {atEnd ? 'ends on' : 'opens on'}</small>}</h4>
              <textarea className="film-sv-note" rows={3} maxLength={600} value={draft} disabled={!!busy}
                        aria-label="Your note for this picture"
                        placeholder="What should change? Say what must stay, too — e.g. “Remove the extra cup on the table. Keep the people and the room as they are.”"
                        onChange={(e) => { const v = e.target.value; setDrafts(d => ({ ...d, [draftKey]: v })); }} />
              <div className="film-sv-acts">
                <button type="button" className="film-btn film-btn--primary film-sv-btn" onClick={() => send('fix')}
                        disabled={!!busy || !draft.trim()}
                        title={draft.trim() ? 'Change what your note says and keep the rest of the picture'
                                            : 'Write what to change first'}>Fix it</button>
                <button type="button" className="film-btn film-btn--ghost film-sv-btn" onClick={() => send('redraw')}
                        disabled={!!busy}
                        title="Draw this picture afresh — your note steers it, or leave the box empty">Draw it again</button>
                {notes.length > 0 && (
                  <button type="button" className="film-btn film-btn--ghost film-sv-btn" onClick={() => send('undo')}
                          disabled={!!busy}
                          title="Put the picture back as it was before your last correction">Undo last correction</button>
                )}
              </div>
              <small>{busy && !busyHere
                ? `Scene ${pad(busy.index)} is being corrected — one change at a time.`
                : film ? 'A note changes this one picture, not the story. The picture changes first — nothing is shot until you say so.'
                : 'A note changes this one picture, not the story. One change at a time works best.'}</small>
            </div>
          )}
          {inFilm && !sc.clip_out_of_date && (
            <div className="film-sv-block">
              <h4>Shoot it again</h4>
              <div className="film-sv-acts">
                <button type="button" className="film-btn film-btn--ghost film-sv-btn" disabled={!!busy}
                        onClick={() => { if (!busy) film.onAsk(beatIdx, { mode: 'reshoot' }); }}
                        title="A new take of this scene from the same pictures — the picture does not change">New take</button>
              </div>
              <small>The same pictures, shot again. Use it when the picture is right and the clip is not.</small>
            </div>
          )}
          {notes.length > 0 && (
            <div className="film-sv-block">
              <h4>Your notes on this picture</h4>
              {notes.map((n, i) => (
                <p key={`n${n.n != null ? n.n : i}`}>
                  <span className="film-scene-pill is-note">{n.mode === 'redraw' ? 'Redraw' : 'Fix'}</span>{' '}
                  {n.note || 'A fresh draw of the same scene.'}
                </p>
              ))}
            </div>
          )}
          {review && <p className="film-sv-foot">Nothing is shot until you approve the scenes.</p>}
        </div>
      </div>
    </div>
  );
}

export default function Storyboard({
  stageState = 'empty',
  contentBlock = null,               // { reason, characters, message } — photoreal gate
  castPhase = 'idle',
  beats = [],
  aspectRatio = '9:16',
  videoStyle = null,
  durationSeconds = null,             // shown read-only — the Writers' Room sets the length
  onDurationChange = null,           // still passed by the container; unused — no length picker here any more (owner, 2026-10-15)
  cost = null,
  costAffordable = null,
  balance = null,                    // credit balance — only used to say how many credits are missing
  cast = null,
  places = null,                     // LOCATION_REVIEW: review.locations, or null when off
  placesStatus = null,               // 'building' | 'ready' | 'failed'
  onRedrawPlace = null,              // (name, look) → {…entry} | {error}
  onRevertPlace = null,              // (name) → {…entry} | {error}
  planningCast = false,
  onRedrawCast = () => {},
  onUploadCastPhoto = () => {},
  onAcceptUploadConsent = () => {},
  onApproveCast = () => {},
  // PICTURE-FIRST (step 1) — all null / 0 for a film with no picture-first record
  scenes = null,                     // one cell per Director's shot (picture, the assistant's remark, notes)
  pfMaking = null,                   // 'drawing' | 'shooting' | 'working' while it is being made
  rawProgress = 0,                   // the job's own progress fraction (0–1)
  onCancelReview = null,             // () → the "no" at the scenes' pause
  sceneBusy = null,                  // step 2: the scene being corrected at the pause — { index, mode, picture }
  onCorrectScene = null,             // step 2: (sceneIndex, { mode: 'fix'|'redraw'|'undo', note, picture: 'start'|'end' })
  onSceneAsk = null,                 // step 3: (beatIndex, { mode, note, picture, shoot }) on a finished picture-first film
  onViewScene = null,                // ABOUT SCENE: (sceneIndex | null) — which scene's picture is open, for the chat's box
  selectedBeat = null,
  progress = null,
  finalUrl = null,
  editBusy = null,
  regenBusyIndex = null,
  notice = null,                     // "Edit not applied: …" — the film itself is unchanged
  onDismissNotice = () => {},
  recap = null,                      // "Previously on" options (series episodes, SERIES_RECAP) or null
  onRecap = null,                    // ({on, picks, voiceId}) → re-cut with/without the recap
  onEditLine = null,                 // (beatIndex, sourceIndex, lineNo) → edit one line of a merged clip
  onSelectBeat = () => {},
  onGenerate = () => {},
  onExport = () => {},
  onStop = () => {},
  onFinish = () => {},
  onRegenerate = () => {},
  onDuplicate = () => {},
  onCut = () => {},
  canPromote = false,
  onPromote = () => {},
  // ADVERTISING MODE (2026-10-19): `ad` = { title, hook, brand, audience, offer, cta, length,
  // ratio, filmSeconds, endCard, locked } for an ad (null for films); `adScript` = its latest
  // script; `onEditAdSetup(step)` reopens Ad setup; `onReviewCast` starts the cast review;
  // `adRenderLocked` = why ad renders can't start yet (null when they can).
  ad = null,
  adScript = null,
  onEditAdSetup = null,
  onSaveAdFinish = null,             // step 4 part 1 (AD_COMPOSE): saves the finish choices → the picker shows
  adFinish = null,                   // step 4 part 3: manifest.ad_finish of the made advert
  adFilmUrl = null,                  //   the advert's film (the picker previews on it)
  onFinishAgain = null,              //   "Try again" → finish it again
  logoApi = null,                    // brand assets: {upload, remove} → the picker's Logo section
  onReviewCast = null,
  adRenderLocked = null,
  adSkipReview = false,              // photoreal advert: no cast to check → the dock button makes the advert
  // FAILED FILM CARD (2026-12-18): useFilmJob's `failure` (null unless the job failed) and what
  // its buttons do. Try again = start the same step again; Change the film = back to the room;
  // a length stop: Make it at 720 / Shorten it (Shorten falls back to Change the film).
  failure = null,
  onTryAgain = null,
  onChangeFilm = null,
  onMakeAt720 = null,
  onShorten = null,
}) {
  const [watching, setWatching] = useState(false);
  // PICTURE-FIRST (step 1): the scene grid shows at the pause and while the film is made.
  const sceneReview = stageState === 'scene_review';
  const pfLive = stageState === 'render' && !!pfMaking;
  // a picture-first film (it carries a record → `scenes` is a list, even an empty one): at the
  // cast review its next step is the drawing of the scenes, and the button says so (owner, 7 Dec)
  const pfFilm = Array.isArray(scenes);
  // STEP 3: a FINISHED picture-first film. Its tiles are the clips, as today; a click opens
  // the scene's picture in the viewer instead of today's words editor (a redo does not change
  // a scene's words). A beat's scene = the Director's shot it was made from.
  const pfEdit = pfFilm && stageState === 'edit' && !!onSceneAsk;
  const sceneOfBeat = (b) => {
    const r = (b && b.raw) || {};
    const mf = Array.isArray(r.merged_from) ? r.merged_from : [];
    return r.source_index != null ? r.source_index : (mf.length ? mf[0] : (b ? b.index : null));
  };
  const beatOfScene = (sceneIndex) => {
    const b = beats.find(x => x.kind !== 'recap' && x.status !== 'locked' && sceneOfBeat(x) === sceneIndex);
    return b ? b.index : null;
  };
  const pfCells = pfFilm ? scenes.filter(s => s && s.index != null) : [];
  const pfSceneOf = (b) => pfCells.find(s => s.index === sceneOfBeat(b)) || null;
  // scenes in the cut whose picture changed after their clip was shot; shots with no clip
  const pfOutOfDate = pfEdit ? pfCells.filter(s => s.clip_out_of_date && beatOfScene(s.index) != null) : [];
  const pfLeftOut = pfEdit ? pfCells.filter(s => s.refusal) : [];
  const sceneGrid = sceneReview || pfLive;
  const pfScenes = Array.isArray(scenes) ? scenes.filter(s => s && s.index != null) : [];
  // PF_LIVE_CLIPS: while the film is shot, a scene's clip is in the live beats under the scene's own
  // number — or under the first scene of a clip made for several (the beat's merged_from).
  const pfShootingNow = PF_LIVE_CLIPS_UI_ON && pfLive && pfMaking === 'shooting';
  const liveClipOf = (sc) => {
    if (!pfShootingNow || !sc || sc.index == null) return null;
    const b = beats.find(x => x.index === sc.index && x.clipUrl)
      || beats.find(x => x.clipUrl && x.raw && Array.isArray(x.raw.merged_from) && x.raw.merged_from.includes(sc.index));
    return b ? { url: b.clipUrl, seconds: b.seconds } : null;
  };
  const liveToShoot = pfShootingNow ? pfScenes.filter(s => s.url).length : 0;
  const liveShot = pfShootingNow ? pfScenes.filter(s => s.url && liveClipOf(s)).length : 0;
  const liveInfo = (pfShootingNow && progress && progress.shooting) || null;   // the record's own count
  const liveOn = liveShot > 0 || !!liveInfo;              // clips do arrive one by one for this film
  const liveAllIn = liveOn && ((liveToShoot > 0 && liveShot >= liveToShoot) || !!(liveInfo && liveInfo.finishing)
    || !!(liveInfo && liveInfo.total > 0 && liveInfo.done >= liveInfo.total));
  const liveFinishing = liveAllIn && liveInfo && liveInfo.finishing ? String(liveInfo.finishing).replace(/p$/i, '') : null;
  const [viewScene, setViewScene] = useState(null);       // the scene open in the viewer
  const openBeatScene = (beatIndex) => {                   // step 3: a finished film's tile → its scene's picture
    const sc = pfSceneOf(beats.find(x => x.index === beatIndex));
    if (sc && sc.url) setViewScene(sc.index);
  };
  const [confirmCancel, setConfirmCancel] = useState(false);
  useEffect(() => { if (!sceneGrid) setViewScene(null); if (!sceneReview) setConfirmCancel(false); },
            [sceneGrid, sceneReview]);
  // ABOUT SCENE (2026-12-08): tell the chat which scene's picture is open, so its box can say
  // "About scene 03" and the assistant is told. Told again when another scene is opened (or the
  // arrows move to one), and null when the picture is closed or this storyboard leaves.
  // The latest callback is read through a ref, so a parent that hands over a new function on
  // every render cannot start a loop (told → parent re-renders → new function → told again).
  const shownScene = (sceneGrid || pfEdit) && viewScene != null ? viewScene : null;
  const onViewSceneRef = useRef(onViewScene);
  onViewSceneRef.current = onViewScene;
  useEffect(() => { const tell = onViewSceneRef.current; if (tell) tell(shownScene); }, [shownScene]);
  useEffect(() => () => { const tell = onViewSceneRef.current; if (tell) tell(null); }, []);
  const total = beats.length;
  const totalSecs = beats.reduce((a, b) => a + (b.seconds || 0), 0);

  // Cast review interactions.
  const [busyMember, setBusyMember] = useState(null);   // name currently drawing
  const [consentFor, setConsentFor] = useState(null);   // name awaiting consent before upload
  const [uploadingMember, setUploadingMember] = useState(null);  // name whose photo is uploading
  const fileInputRef = useRef(null);
  const pendingNameRef = useRef(null);   // which cast member the picked file belongs to
  const castList = cast ? Object.entries(cast) : [];
  const castTextOnly = castList.length > 0 && castList.every(([, info]) => info && info.text_only);

  // The film's frame shape drives the storyboard card proportion so the preview
  // tells the truth about the output (a 9:16 film shows tall cards, not 16:9).
  const arValue = arValueOf(aspectRatio);
  const gridStyle = { '--film-card-ar': arValue };

  // Returns the redraw result ({…plate} | {error}) so the card can show an error
  // inline and keep its editor open instead of silently closing.
  const handleRedraw = async (name, desc) => {
    setBusyMember(name);
    try { return await onRedrawCast(name, desc); } finally { setBusyMember(null); }
  };

  // "Use your own photo": consent gate first. Agreeing records consent, then opens
  // the file picker. The picked file is uploaded to storage, and its URL is handed
  // to the container's upload handler (the backend takes a photo_url, not bytes).
  const handleUploadClick = (name) => setConsentFor(name);

  const handleConsentAgree = () => {
    const name = consentFor;
    setConsentFor(null);
    pendingNameRef.current = name;
    // Record consent in parallel — do NOT await before opening the picker.
    // Browsers only allow input.click() from within the user-gesture call
    // stack; an intervening `await` (a network round-trip) detaches it and the
    // file dialog silently never opens. Consent is a fast POST that completes
    // well before the user picks a file, and the upload endpoint re-checks the
    // gate server-side regardless, so firing it alongside is safe.
    Promise.resolve(onAcceptUploadConsent()).catch(() => {});
    if (fileInputRef.current) { fileInputRef.current.value = ''; fileInputRef.current.click(); }
  };

  const handleFilePicked = async (e) => {
    const file = e.target.files && e.target.files[0];
    const name = pendingNameRef.current;
    pendingNameRef.current = null;
    if (!file || !name) return;
    setUploadingMember(name);
    setBusyMember(name);
    try {
      await onUploadCastPhoto(name, file);   // container: file → Spaces URL → stylize
    } finally {
      setUploadingMember(null);
      setBusyMember(null);
    }
  };

  // ── "Previously on" slot state (series episodes, finished films) ──
  // The drawer's picks/voice live HERE (not in the slot) because the slot and the
  // drawer are siblings in the grid. Opening seeds them from the current recap (or
  // the server's suggestions when adding); any rebuild/removal closes the drawer.
  const recapKey = recap ? `${(recap.current && recap.current.built_at) || ''}-${recap.on}` : '';
  const [recapOpen, setRecapOpen] = useState(false);
  const [recapPicks, setRecapPicks] = useState([]);
  const [recapVoice, setRecapVoice] = useState('');
  useEffect(() => { setRecapOpen(false); }, [recapKey]);
  const openRecap = () => {
    if (!recap) return;
    const cur = recap.current || {};
    const sugg = (recap.candidates || []).filter(c => c.suggested && !c.cliffhanger).map(c => c.index);
    setRecapPicks(recap.on && Array.isArray(cur.montage) ? cur.montage.slice() : sugg.slice(0, MAX_RECAP_CLIPS));
    setRecapVoice((recap.on && cur.voice_id) || recap.default_voice || ((recap.voices || [])[0] || {}).id || 'none');
    setRecapOpen(true);
  };
  const toggleRecapPick = (idx) => setRecapPicks(p => p.includes(idx) ? p.filter(x => x !== idx)
    : (p.length >= MAX_RECAP_CLIPS ? p : [...p, idx].sort((a, b) => a - b)));
  const applyRecap = () => { setRecapOpen(false); onRecap && onRecap({ on: true, picks: recapPicks, voiceId: recapVoice }); };
  const removeRecap = () => { setRecapOpen(false); onRecap && onRecap({ on: false }); };

  const sub =
    (stageState === 'failed' && failure) ? (failure.scenes ? 'stopped before the scenes were drawn' : 'stopped before it was finished')
    : sceneReview ? `${pfScenes.length} scenes · check before anything is shot`
    : pfLive ? (pfMaking === 'drawing' ? 'drawing the scenes…'
                : liveAllIn ? (liveFinishing ? `finishing the film at ${liveFinishing}…` : 'putting the film together…')
                : liveOn ? `${liveShot} of ${liveToShoot} scenes shot`
                : pfMaking === 'shooting' ? 'shooting the scenes…' : 'working on the scenes…')
    : stageState === 'plate_review' ? `${castList.length} characters · check before making the film`
    : stageState === 'review' ? `${total} shots · ~${totalSecs}s · not made yet`
    : stageState === 'render' ? (planningCast ? 'sketching the cast…' : `${(progress && progress.done) || 0}/${(progress && progress.total) || total} rendered`)
    : stageState === 'edit' ? `${total} shots · ${totalSecs}s`
    : 'no shots yet';

  // ── OPTION D — "the action dock" (owner, 2026-10-15) ────────────────────────
  // Header: one row, the SAME height as the Writers' Room header (same capsule
  // metrics), carrying the stage name and the film's facts as read-only text.
  // Length is NOT editable here — the Writers' Room sets it (owner decision).
  // Dock: one bar at the bottom, the SAME height as the Writers' Room composer,
  // holding the stage's one action. It replaces four things that used to live in
  // different places: the header button (+ "You have N" balance line), the bottom
  // "Live" progress strip, the green "Making your film…" banner, and the preview
  // wall's "Finish your film" banner. Credits already show in the top bar, so the
  // dock only shows the COST, and — when short — how many credits are missing.
  const lockedN = beats.filter(b => b.status === 'locked').length;
  const doneN = beats.length - lockedN;
  const failedStage = stageState === 'failed' && !!failure;
  const drawingCast = castPhase === 'cast_rendering' && stageState !== 'plate_review' && stageState !== 'blocked' && !failedStage;
  const placesN = places ? Object.keys(places).length : 0;
  const fmt = (n) => Number(n).toLocaleString();
  const short = costAffordable === false;
  const shortBy = (short && cost != null && balance != null) ? Math.max(0, Number(cost) - Number(balance)) : null;
  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  const adPlan = ad && stageState === 'empty' ? parseAdPlan(adScript) : [];
  // STEP 4 part 1: the finish picker (end card, AI label, captions, colour).
  const [finishOpen, setFinishOpen] = useState(false);
  const canFinish = !!(ad && ad.composeOpen && onSaveAdFinish);
  const openFinish = canFinish ? () => setFinishOpen(true) : null;
  const sampleLine = ad ? ((parseAdPlan(adScript).find(b => b.line) || {}).line || '') : '';
  const finishState = ad ? adFinishState(adFinish) : null;
  const [finishErr, setFinishErr] = useState(null);
  const tryFinishAgain = async () => {
    setFinishErr(null);
    const r = await onFinishAgain();
    if (r && r.error) setFinishErr(r.error);
  };
  const adPlanOn = adPlan.length > 0;

  const stage =
    stageState === 'blocked' ? { label: 'Can’t be made as written', tone: 'warn' }
    : failedStage ? { label: 'Stopped', tone: 'warn' }
    : editBusy ? { label: 'Changing a shot', tone: 'busy' }
    : drawingCast ? { label: 'Drawing the cast', tone: 'live' }
    : sceneReview ? { label: 'Scene review', tone: 'live' }
    : pfLive ? { label: pfMaking === 'drawing' ? 'Drawing the scenes'
                        : liveAllIn ? 'Finishing the film'
                        : pfMaking === 'shooting' ? 'Shooting the scenes' : 'Working on the scenes', tone: 'busy' }
    : stageState === 'plate_review' ? { label: 'Cast review', tone: 'live' }
    : stageState === 'review' || adPlanOn ? { label: 'Plan', tone: 'idle' }
    : stageState === 'render' ? { label: 'Rendering', tone: 'busy' }
    : stageState === 'edit' ? (lockedN ? { label: 'Preview', tone: 'busy' } : { label: 'Finished', tone: 'done' })
    : { label: 'No shots yet', tone: 'idle' };

  const castFacts = stageState === 'plate_review' || drawingCast;
  // Under a minute reads in seconds (a 10 s ad used to show "~0 min").
  const lengthLabel = ad && ad.length ? `Ad · ${ad.length}s`
    : durationSeconds ? (durationSeconds < 60 ? `${durationSeconds}s` : `~${Math.round(durationSeconds / 60)} min`) : null;

  // The cost rides inside the button that spends it; amber + "N short" when the
  // balance can't cover it (the button still fires → the 402 → the top-up card).
  const costTag = cost == null ? null : (
    <span className={`film-btn-cost${short ? ' is-short' : ''}`}>
      {short && shortBy ? `${fmt(cost)} · ${fmt(shortBy)} short` : <>{fmt(cost)} <small>credits</small></>}
    </span>
  );
  const lead = (title, small, before = null) => (
    <div className="film-dock-l">
      {before}
      <div className="film-dock-txt"><b>{title}</b>{small && <small>{small}</small>}</div>
    </div>
  );
  const faces = castList.filter(([, info]) => info && info.plate_url).slice(0, 4);
  const facesEl = faces.length ? (
    <div className="film-dock-faces" aria-hidden="true">
      {faces.map(([name, info]) => <img key={name} src={info.plate_url} alt="" />)}
    </div>
  ) : null;

  let dock = null;
  if (failedStage) {
    dock = null;   // the failed card carries its own buttons
  } else if (adPlanOn && !drawingCast && !editBusy) {
    dock = (<>
      {lead(`${adPlan.length} shot${adPlan.length === 1 ? '' : 's'} planned · ${ad.filmSeconds || '?'}s + ${ad.endCard || '?'}s end card`,
            adRenderLocked || (adSkipReview ? 'Photoreal: people are described in words, so there is no cast to check'
                                            : 'Check the cast before the ad is made'))}
      {onReviewCast && (
        <button className="film-btn film-btn--primary film-btn--dock" onClick={onReviewCast}
                disabled={!!adRenderLocked || castPhase !== 'idle'}
                title={adRenderLocked || (adSkipReview
                  ? 'Make the advert — photoreal adverts describe people in words, so there are no faces to check first. This uses credits.'
                  : 'Plan the shots and draw the cast so you can check them before the ad is made')}>
          {adSkipReview ? 'Make the advert' : 'Review cast'}
        </button>
      )}
    </>);
  } else if (stageState === 'blocked' || (stageState === 'empty' && !drawingCast)) {
    dock = null;   // the block card / empty state carry their own message
  } else if (editBusy) {
    // The stage overlay already scrims the panel and names the work; the dock
    // mirrors it so the bottom never shows a stale button underneath.
    dock = lead(editBusy, 'Every other shot stays as it is', <span className="film-spin film-spin--sm" />);
  } else if (drawingCast) {
    dock = (<>
      {lead('Drawing your cast…', 'No need to click again — your cast appears here as it’s ready',
            <span className="film-spin film-spin--sm" />)}
      <button className="film-btn film-btn--primary film-btn--dock film-btn--cost" disabled
              title="Available once your cast is ready">
        <IconCheck s={14} /> Make the film{costTag}
      </button>
    </>);
  } else if (sceneReview) {
    // PICTURE-FIRST: the pause after the pictures. The yes is the same approve as the cast
    // review's; the credits were held when the film was queued, so no cost rides the button.
    const drawnN = pfScenes.filter(s => s.url).length;
    const lookN = pfScenes.filter(sceneNeedsLook).length;
    dock = sceneBusy ? (<>
      {lead(`Correcting scene ${pad(sceneBusy.index)}…`, 'The other scenes stay as they are')}
      <div className="film-dock-acts">
        <button className="film-btn film-btn--primary film-btn--dock" disabled
                title="One change at a time — you can shoot the film as soon as this picture is back">
          <IconCheck s={14} /> Shoot the film
        </button>
      </div>
    </>) : confirmCancel ? (<>
      {lead('Cancel this film?', 'The scenes drawn for it are given up')}
      <div className="film-dock-acts">
        <button className="film-btn film-btn--ghost film-btn--dock" onClick={() => setConfirmCancel(false)}
                title="Go back to the scenes — nothing changes">Keep it</button>
        <button className="film-btn film-btn--ghost film-btn--dock film-btn--stop"
                onClick={() => { setConfirmCancel(false); if (onCancelReview) onCancelReview(); }}
                title="Cancel this film — nothing is shot">Cancel the film</button>
      </div>
    </>) : (<>
      {lead(`${drawnN} scene${drawnN === 1 ? '' : 's'} drawn${lookN ? ` · ${lookN} to look at` : ''}`,
            'Nothing is shot until you say so')}
      <div className="film-dock-acts">
        {onCancelReview && (
          <button className="film-btn film-btn--ghost film-btn--dock" onClick={() => setConfirmCancel(true)}
                  title="Stop here — nothing is shot (asks first)">Cancel</button>
        )}
        <button className="film-btn film-btn--primary film-btn--dock" onClick={onApproveCast}
                title="Approve the scenes and shoot every clip from these pictures — uses the credits already held for this film">
          <IconCheck s={14} /> Shoot the film
        </button>
      </div>
    </>);
  } else if (pfLive) {
    // PICTURE-FIRST: being made — with a percentage (owner, 7 Dec: "not just 'live'").
    // The job's own progress (assemble_film._progress) is, by stage:
    //   below 0.15       the plan is being made (no count to show yet)
    //   0.15 → 0.40      the pictures, one step per picture drawn — a TRUE percentage
    //   0.42 → 0.82      the clips: a clock that assumes 15 minutes, not a count of clips —
    //                    shown as "about N%", never above 95 while it is still shooting
    const p = Number(rawProgress) || 0;
    const drawnN = pfScenes.filter(s => s.url).length;
    let pfPct = null, pctText = '';
    if (pfMaking === 'drawing' && p >= 0.15) {
      pfPct = Math.max(0, Math.min(100, Math.round(((p - 0.15) / 0.25) * 100)));
      pctText = `${pfPct}%`;
    } else if (pfMaking === 'shooting' && p >= 0.42) {
      pfPct = Math.max(1, Math.min(95, Math.round(((p - 0.42) / 0.40) * 100)));
      pctText = `about ${pfPct}%`;
    }
    // PF_LIVE_CLIPS: once clips arrive one by one, the bar counts scenes — a true figure, not the clock.
    if (liveOn) {
      pfPct = liveToShoot ? Math.max(0, Math.min(100, Math.round((liveShot / liveToShoot) * 100))) : null;
      pctText = liveAllIn ? '' : (pfPct == null ? '' : `${pfPct}%`);
      if (liveAllIn) pfPct = 100;
    }
    const allShot = liveToShoot === 1 ? 'the scene is shot' : `all ${liveToShoot} scenes are shot`;
    const mk = pfMaking === 'drawing'
        ? [p < 0.15 ? 'Planning your scenes' : 'Drawing your scenes',
           (drawnN > 0 && drawnN < pfScenes.length ? `${drawnN} of ${pfScenes.length} drawn · ` : '')
             + 'next, you check them before anything is shot']
      : liveAllIn ? (liveFinishing ? [`Finishing your film at ${liveFinishing}`, `${allShot} · this part takes a while`]
                                   : ['Putting your film together', allShot])
      : liveOn ? ['Shooting your scenes', `${liveShot} of ${liveToShoot} shot · each clip appears on its scene as it is made`]
      : pfMaking === 'shooting' ? ['Shooting your scenes', PF_LIVE_CLIPS_UI_ON ? 'you can leave this page — it keeps going'
                                                                               : 'the clips arrive together, at the end']
      : ['Working on your scenes', 'one moment'];
    dock = (<>
      <div className="film-dock-prog" title="You can leave this page — it keeps going">
        <span className="film-live">Live</span>
        <div className="film-prog-bar"><i style={{ width: `${pfPct == null ? 3 : Math.max(3, pfPct)}%` }} /></div>
        {pctText && <span className="film-dock-pct">{pctText}</span>}
        <span className="film-dock-proglbl">
          <b>{mk[0]}</b><span className="film-dock-hint"> · {mk[1]}</span>
        </span>
      </div>
      {pfMaking !== 'working' && (
        <button className="film-btn film-btn--ghost film-btn--dock" onClick={onStop}
                title={liveAllIn ? 'Stop — every scene is shot; it takes effect once the film is put together'
                       : pfMaking === 'shooting' ? 'Stop — it takes effect once the clips now being shot are back'
                                               : 'Stop making this film'}>
          <IconStop s={13} /> Stop
        </button>
      )}
    </>);
  } else if (stageState === 'plate_review') {
    const ready = `${castList.length} character${castList.length === 1 ? '' : 's'}`
      + (placesN ? ` and ${placesN} place${placesN === 1 ? '' : 's'}` : '') + ' ready';
    dock = (<>
      {short && shortBy
        ? lead(`You need ${fmt(shortBy)} more credits`, 'Your cast stays as it is while you top up', facesEl)
        : lead(placesStatus === 'building' ? `${ready} · painting the places…` : ready,
               pfFilm ? 'Change any look before the scenes are drawn' : 'Change any look before you make it', facesEl)}
      <button className="film-btn film-btn--primary film-btn--dock film-btn--cost" onClick={onApproveCast}
              title={pfFilm ? 'Approve the cast and draw the scenes — this uses credits'
                            : 'Approve the cast and places and start making the film — this uses credits'}>
        <IconCheck s={14} /> {pfFilm ? 'Draw the scenes' : 'Make the film'}{costTag}
      </button>
    </>);
  } else if (stageState === 'review') {
    dock = (<>
      {lead(`${total} shot${total === 1 ? '' : 's'} planned${totalSecs ? ` · ~${totalSecs}s` : ''}`,
            short && shortBy ? `You need ${fmt(shortBy)} more credits to make it` : 'Nothing is made until you press the button')}
      <button className="film-btn film-btn--primary film-btn--dock film-btn--cost" onClick={onGenerate}
              title="Render the film from this plan — this uses credits">
        Make the film{costTag}
      </button>
    </>);
  } else if (stageState === 'render' && progress) {
    dock = (<>
      <div className="film-dock-prog" title="You can leave this page — it keeps rendering">
        <span className="film-live">Live</span>
        <div className="film-prog-bar"><i style={{ width: `${pct}%` }} /></div>
        <span className="film-dock-proglbl">
          <b>Rendering {progress.done} of {progress.total}</b>{progress.etaText ? ` · ${progress.etaText}` : ''}
          <span className="film-dock-hint"> · you can leave this page</span>
        </span>
      </div>
      <button className="film-btn film-btn--ghost film-btn--dock" onClick={onStop}
              title="Stop after the shot that's rendering now — finished shots are kept">
        <IconStop s={13} /> Stop after shot
      </button>
    </>);
  } else if (stageState === 'edit' && lockedN) {
    // PREVIEW WALL: the rest of the film is written and waiting (locked cells).
    dock = (<>
      {lead(`Preview · ${doneN} of ${beats.length} shots made`, 'The rest of your film is written and waiting')}
      <button className="film-btn film-btn--primary film-btn--dock film-btn--cost" onClick={onFinish}
              title="Render every remaining shot in full quality — this uses credits">
        Finish your film{costTag}
      </button>
    </>);
  } else if (stageState === 'edit') {
    dock = (<>
      {lead(`Your film${totalSecs ? ` · ${totalSecs}s` : ''}`,
            pfEdit ? 'Click a shot to see its picture, correct it or shoot it again' : 'Click any shot to change it')}
      <div className="film-dock-acts">
        {finalUrl && canPromote && (
          <button className="film-btn film-btn--ghost film-btn--dock" onClick={onPromote}
                  title="Turn this film into Episode 1 of a series">
            <IconSeries s={14} /> <span className="film-dock-hide-sm">Start a series</span>
          </button>
        )}
        <button className="film-btn film-btn--ghost film-btn--dock" onClick={onExport}
                title="Open the finished video file in a new tab to download it">Export</button>
        {finalUrl && (
          <button className="film-btn film-btn--primary film-btn--dock" onClick={() => setWatching(true)}
                  title="Watch the finished film">
            <IconPlay s={14} /> Play film
          </button>
        )}
      </div>
    </>);
  }

  const zoned = stageState !== 'blocked' && (drawingCast || stageState === 'plate_review');

  return (
    <div className="film-pcontent">
      <div className="film-phead film-phead--sb" title={sub}>
        <span className="film-sb-capsule"><span className="film-sb-capsule-on">Storyboard</span></span>
        <span className={`film-sb-stage is-${stage.tone}`}>{stage.label}</span>
        <div className="film-sb-meta" role="group" aria-label="Film details">
          {castFacts ? (
            <>
              <span title="The characters in this film"><GUser />{castList.length} cast</span>
              {placesN > 0 && <span title="The places in this film"><GPin />{placesN} place{placesN === 1 ? '' : 's'}</span>}
            </>
          ) : sceneGrid && pfScenes.length > 0 ? (
            <span title="Scenes in this film"><GFilm />{pfScenes.length} scene{pfScenes.length === 1 ? '' : 's'}</span>
          ) : total > 0 ? (
            <span title="Shots in this film"><GFilm />{total} shot{total === 1 ? '' : 's'}{totalSecs ? ` · ${totalSecs}s` : ''}</span>
          ) : null}
          {videoStyle && <span title="The film's visual style"><GPalette />{styleLabel(videoStyle)}</span>}
          {aspectRatio && <span title="The frame shape — 9:16 is vertical, for phones"><GFrame ar={aspectRatio} />{aspectRatio}</span>}
          {lengthLabel && (ad
            ? <span title={ad.locked ? 'Length and frame are fixed for this ad' : 'Ad length — set in Ad setup'}>
                {ad.locked ? <GLock /> : <IconClock s={13} />}{lengthLabel}</span>
            : <span title="Film length — set in the Writers' Room"><IconClock s={13} />{lengthLabel}</span>)}
        </div>
      </div>

      {ad && stageState !== 'blocked' && (
        <div className="sb-ad-strip">
          <div className="sb-ad-strip-t">
            <b>{ad.title || 'Your ad'}</b>
            <span>{[ad.hook, ad.brand, ad.audience, ad.offer].filter(Boolean).join(' · ')}</span>
          </div>
          {canFinish && (
            // Owner 17:57: the end-card picker must be easy to find — a filled button, first on the strip.
            <button type="button" className="film-btn film-btn--primary sb-ad-design" onClick={openFinish}
                    title="Design the end card: style, brand colour, AI label and captions">
              <svg className="sb-ad-design-ic" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path fill="currentColor" d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/>
              </svg>
              Design end card
            </button>
          )}
          {finishState && (
            <span className={`sb-ad-fin is-${finishState.key}`} title={finishErr || finishState.tip} role="status">
              {finishState.key === 'finishing' && <span className="film-spin film-spin--sm" aria-hidden="true" />}
              {finishState.label}
            </span>
          )}
          {finishState && finishState.key === 'failed' && onFinishAgain && (
            <button type="button" className="film-btn film-btn--ghost sb-ad-edit" onClick={tryFinishAgain}
                    title="Finish your advert again: end card, captions and AI label (free — the film is kept)">Try again</button>
          )}
          {onEditAdSetup && (
            <button type="button" className="film-btn film-btn--ghost sb-ad-edit" onClick={() => onEditAdSetup(0)}
                    title={ad.locked ? 'Reopen Ad setup — the brief and script can change; length and frame stay fixed'
                                     : 'Reopen Ad setup'}>Edit setup</button>
          )}
        </div>
      )}
      {finishOpen && canFinish && (
        <AdFinish ad={ad} sampleLine={sampleLine} onSave={onSaveAdFinish} onClose={() => setFinishOpen(false)}
                  filmUrl={adFilmUrl} logoApi={logoApi}
                  onEditWords={onEditAdSetup ? () => { setFinishOpen(false); onEditAdSetup(0); } : null} />
      )}

      <div className={`film-stage${zoned ? ' film-stage--zoned' : ''}`}>
        {/* "Edit not applied: …" — an edit failed on a film that is still fine. */}
        {notice && !editBusy && (
          <div className="film-notice" role="status">
            <span className="film-notice-ico" aria-hidden="true">!</span>
            <div className="film-notice-txt">
              <b>{notice.split(':')[0]}:</b>{notice.slice(notice.indexOf(':') + 1)}
              <span className="film-notice-sub">{sceneReview ? 'Your scenes are as they were before this change.'
                                                             : 'Your film is as it was before this change.'}</span>
            </div>
            <button type="button" className="film-notice-x" onClick={onDismissNotice}
                    aria-label="Dismiss" title="Dismiss this message">×</button>
          </div>
        )}
        {/* PICTURE-FIRST, the finished film: scenes whose picture is newer than their clip
            (step 3), and shots left out of the film with the reason (step 4). */}
        {pfEdit && !editBusy && pfOutOfDate.length > 0 && (
          <div className="film-notice film-pf-strip" role="status">
            <span className="film-notice-ico" aria-hidden="true">!</span>
            <div className="film-notice-txt">
              <b>{pfOutOfDate.length === 1 ? 'One scene has a new picture and is not shot yet.'
                                           : `${pfOutOfDate.length} scenes have a new picture and are not shot yet.`}</b>
              <span className="film-notice-sub">
                {pfOutOfDate.map((s, i) => (
                  <React.Fragment key={s.index}>
                    {i > 0 && ' · '}
                    <button type="button" className="film-pf-link" onClick={() => setViewScene(s.index)}
                            title="See this scene's new picture, then shoot it — only this scene is shot">Scene {pad(s.index)}</button>
                  </React.Fragment>
                ))}
                {pfOutOfDate.length === 1 ? ' — open it to shoot it.' : ' — open one to shoot it. Each scene is shot by itself.'}
                {pfOutOfDate.length > 1 && ' Scenes next to each other can share a picture: shoot each one listed, or the join between them may still show the earlier picture.'}
              </span>
            </div>
          </div>
        )}
        {pfEdit && pfLeftOut.length > 0 && (
          <div className="film-notice film-pf-strip" role="status">
            <span className="film-notice-ico" aria-hidden="true">!</span>
            <div className="film-notice-txt">
              <b>{pfLeftOut.length === 1 ? 'One shot is not in your film.' : `${pfLeftOut.length} shots are not in your film.`}</b>
              <span className="film-notice-sub">
                {pfLeftOut.map((s, i) => (
                  <React.Fragment key={s.index}>
                    {i > 0 && ' · '}
                    {s.url
                      ? <button type="button" className="film-pf-link" onClick={() => setViewScene(s.index)}
                                title="See this shot's picture and why it has no clip">Shot {pad(s.index)}</button>
                      : <span>Shot {pad(s.index)}</span>}
                    {s.refusal && s.refusal.reason ? `: ${s.refusal.reason}` : ''}
                  </React.Fragment>
                ))}
              </span>
            </div>
          </div>
        )}
        {/* The old in-stage lifecycle banners ("Making your film…", "Preview — N of M
            shots rendered") moved into the dock, which reads the same castPhase /
            locked-cell count, so the two can never disagree. castPhase === 'editing'
            still has NO in-stage banner: the .film-edit-overlay below names the work. */}
        {/* 'blocked' leads the chain, mirroring the container's own precedence
            (stageState = job.contentBlock ? 'blocked' : …). A blocked plan has
            failed, so no other branch should get a chance to claim the stage. */}
        {stageState === 'blocked' && contentBlock ? (
          <ContentBlockCard block={contentBlock} videoStyle={videoStyle} isAd={!!ad} />
        ) : failedStage ? (
          <>
            <FailedFilmCard failure={failure} isAd={!!ad} onTryAgain={onTryAgain} onChangeFilm={onChangeFilm}
                            onMakeAt720={onMakeAt720} onShorten={onShorten} />
            <FailedKept castList={castList} scenes={pfScenes} gridStyle={gridStyle} />
          </>
        ) : drawingCast ? (
          <CastBuilding castList={castList} />
        ) : stageState === 'plate_review' ? (
          <>
            <Zone title="Cast" grow={3}
                  sub={`${castList.length} character${castList.length === 1 ? '' : 's'} · ${castTextOnly
                    ? 'described in words · edit a look' : 'change a look, or use your own photo'}`}>
              {castList.map(([name, info]) => (
                <CastMember key={name} name={name} info={info}
                  busy={busyMember === name}
                  onRedraw={handleRedraw} onUpload={handleUploadClick} />
              ))}
            </Zone>
            {onRedrawPlace && (places || placesStatus) && (
              <PlacesZone places={places} status={placesStatus} arValue={arValue}
                onRedraw={onRedrawPlace} onRevert={onRevertPlace || (() => ({}))} />
            )}
          </>
        ) : sceneGrid ? (
          // PICTURE-FIRST: the scenes, three across. Before the record's cells land (or if
          // they are missing) the plan's own cells stand in, not drawn yet.
          (() => {
            const list = pfScenes.length ? pfScenes : beats.map(b => ({ index: b.index, url: null }));
            if (!list.length) {
              return <p className="film-scene-none">The scenes could not be listed here.{sceneReview ? ' You can still shoot the film or cancel it.' : ''}</p>;
            }
            return (
              <div className="film-grid film-grid--pf" style={gridStyle}>
                {list.map(sc => (
                  <SceneCell key={`scene-${sc.index}`} scene={sc} making={pfMaking}
                             beat={beats.find(b => b.index === sc.index) || null}
                             busy={!!(sceneBusy && sceneBusy.index === sc.index)}
                             clip={liveClipOf(sc)}
                             onOpen={setViewScene} />
                ))}
              </div>
            );
          })()
        ) : adPlanOn ? (
          <div className="film-grid" style={gridStyle}>
            {adPlan.map(b => <AdPlanCell key={`plan-${b.index}`} beat={b} />)}
            <AdEndCard ad={ad} onOpen={openFinish} />
          </div>
        ) : stageState === 'empty' || total === 0 ? (
          <EmptyStoryboard />
        ) : (
          <>
          {(() => {
            // "PREVIOUSLY ON" (SERIES_RECAP) — the cold-open slot is shot 00, the first
            // card in the grid. When it's shown, the recap BEAT is drawn by the slot, so
            // it is skipped below (one card, not two). With no recap info (not an
            // episode, switch off, or not fetched yet) any recap beat falls back to the
            // plain recap Cell, exactly as before.
            const showSlot = stageState === 'edit' && !!recap && !!onRecap;
            const recapBeat = beats.find(b => b.kind === 'recap') || null;
            const items = (showSlot ? beats.filter(b => b.kind !== 'recap') : beats).map((b, i) => (
              <Cell key={`${b.index}-${b.pos != null ? b.pos : i}`} beat={b} stageState={stageState}
                selected={selectedBeat === b.index} regenBusy={regenBusyIndex === b.index}
                onSelect={pfEdit ? openBeatScene : onSelectBeat}
                pfTake={pfEdit && b.kind !== 'recap' ? (i) => onSceneAsk(i, { mode: 'reshoot' }) : null}
                pfChip={pfEdit && (pfSceneOf(b) || {}).clip_out_of_date ? 'New picture — not shot yet' : null}
                onRegenerate={onRegenerate} onDuplicate={onDuplicate} onCut={onCut}
                onEditLine={onEditLine}
                onRemoveRecap={onRecap ? () => onRecap({ on: false }) : null} />
            ));
            if (showSlot) {
              items.unshift(
                <RecapSlot key="recap-slot" recap={recap} beat={recapBeat} busy={!!editBusy}
                  open={recapOpen} onOpen={openRecap} onRemove={removeRecap} />
              );
              // the drawer spans the grid right under the first row (3 columns)
              if (recapOpen) items.splice(Math.min(3, items.length), 0,
                <RecapDrawer key="recap-drawer" recap={recap} picks={recapPicks} voice={recapVoice}
                  busy={!!editBusy} onToggle={toggleRecapPick} onVoice={setRecapVoice}
                  onCancel={() => setRecapOpen(false)} onApply={applyRecap} />
              );
            }
            return (
              <div className="film-grid" style={gridStyle}>
                {planningCast && (
                  <div className="film-buildpill-row">
                    <span className="film-buildpill"><span className="film-buildpill-dot" /> Sketching the cast…</span>
                  </div>
                )}
                {items}
                {ad && <AdEndCard ad={ad} onOpen={openFinish} />}
              </div>
            );
          })()}
          </>
        )}
      </div>

      {dock && (
        <div className={`film-dock${short && (stageState === 'plate_review' || stageState === 'review') ? ' is-short' : ''}`}>
          {dock}
        </div>
      )}

      {consentFor && (
        <ConsentModal onAgree={handleConsentAgree} onCancel={() => setConsentFor(null)} />
      )}
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp"
             style={{ display: 'none' }} onChange={handleFilePicked} />

      {(sceneGrid || pfEdit) && viewScene != null && (
        <SceneViewer scenes={pfScenes} beats={beats} index={viewScene} review={sceneReview}
                     film={pfEdit ? { beatOf: beatOfScene, onAsk: onSceneAsk, outOfDate: pfOutOfDate.length } : null}
                     onCorrect={sceneReview ? onCorrectScene : null}
                     busy={sceneReview ? sceneBusy : (pfEdit && editBusy ? { label: editBusy } : null)}
                     notice={(sceneReview || pfEdit) ? notice : null} onDismissNotice={onDismissNotice}
                     onIndex={setViewScene} onClose={() => setViewScene(null)} />
      )}

      {watching && finalUrl && (
        <div className="film-player-overlay" onClick={() => setWatching(false)}>
          <div className="film-player-box" onClick={e => e.stopPropagation()}>
            <button className="film-player-close" onClick={() => setWatching(false)} aria-label="Close" title="Close the player">×</button>
            <video src={finalUrl} controls autoPlay playsInline className="film-player-vid" />
          </div>
        </div>
      )}

      {editBusy && (
        <div className="film-edit-overlay">
          <div className="film-edit-card">
            <div className="film-spin" />
            <span>{editBusy}</span>
            <small>keeping every other shot as-is</small>
          </div>
        </div>
      )}
    </div>
  );
}