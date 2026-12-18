// src/components/Ads/CommandBar.jsx
// The board's one command bar (owner, 17 Dec: layout A of "One-bar board ideas"). Everything that
// sat in rows above the scenes is one pill row: the step the advert is on, the cut style, the
// shot timeline, the seconds, "Your pictures", and what to do next (Draw, Stop, Watch the film).
// Each dropdown is a BarMenu: a pill that opens a panel under it. Only one is open at a time; a
// click outside or Escape closes it.
//
// The same bar heads every advert page (owner, 17 Dec): talk, board and finish. Its first pill is
// always the Step menu (the Talk · Pictures · Shoot · Finish track). While the advert is talked
// through, the Details menu (made from, length, frame, look, brand kit) and the Cut menu follow;
// on the board the board's own tools take their place (SceneBoard).
//
// A closed panel stays in the page, hidden by its class (ads.css .ads-cmd-pop:not(.is-open)), so
// what it holds keeps its state and its words can still be found by screen-reader search.

import React, { createContext, useEffect, useRef } from 'react';
import AdBrand from './AdBrand';
import CutPanel from './CutParts';
import { BOARD, DOOR_LABEL, FINISH, STEPS, cutStyleLabel, filmingBegun, lookLabel, placeOf, ratioLabel, trackAt } from './adsStages';

export function Chevron() {
  return (
    <svg className="ads-cmd-chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

export function BarMenu({ id, open, onOpen, label, title, children, align = 'start', wide = false, disabled = false, className = '' }) {
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) onOpen(null); };
    const esc = (e) => { if (e.key === 'Escape') onOpen(null); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open, onOpen]);
  return (
    <div ref={box} className={`ads-cmd-menu ${className}`}>
      <button type="button" className={`ads-cmd-pill${open ? ' is-open' : ''}`} aria-expanded={open} aria-controls={`ads-cmd-${id}`}
              title={title} disabled={disabled} onClick={() => onOpen(open ? null : id)}>
        {label}<Chevron />
      </button>
      <div id={`ads-cmd-${id}`} className={`ads-cmd-pop is-${align}${wide ? ' is-wide' : ''}${open ? ' is-open' : ''}`}>
        {children}
      </div>
    </div>
  );
}

// ── the track: where the advert is; once filmed, the board and the finish open from it ──
export function AdTrack({ ad, view = null, onOpen = null }) {
  const at = trackAt(ad);
  const place = placeOf(ad);
  const shown = view || place;
  const on = shown === FINISH ? 'fin' : shown === BOARD ? (at >= 3 ? 'shoot' : 'pics') : 'talk';
  // Once filmed, the board (Pictures, Shoot) and the finish can be opened from the track.
  const opens = (key) => !!onOpen && place === FINISH && ['pics', 'shoot', 'fin'].includes(key);
  return (
    <nav className="ads-track" aria-label="Where this advert is">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const state = n < at ? 'done' : n === at ? 'now' : 'todo';
        const cls = `is-${state} tone-${s.tone}${s.key === on ? ' is-on' : ''}`;
        const inner = <><i />{state === 'done' ? '✓ ' : ''}{s.label}</>;
        if (opens(s.key)) {
          return (
            <button key={s.key} type="button" className={`${cls} ads-track-open`} aria-current={s.key === on ? 'step' : undefined}
                    onClick={() => onOpen(s.key === 'fin' ? FINISH : BOARD)}>{inner}</button>
          );
        }
        return (
          <span key={s.key} className={cls} title={state === 'todo' ? s.todo : undefined} aria-current={s.key === on ? 'step' : undefined}>
            {inner}
          </span>
        );
      })}
    </nav>
  );
}

// ── the Step menu: the step in a word, and the track with the place's one-line status ──
const STEP_WORD = { talk: 'Talk', pics: 'Pictures', shoot: 'Shoot', fin: 'Finish' };
export function stepOf(ad, view = null) {
  const at = trackAt(ad);
  const shown = view || placeOf(ad);
  const key = shown === FINISH ? 'fin' : shown === BOARD ? (at >= 3 ? 'shoot' : 'pics') : 'talk';
  const n = STEPS.findIndex((x) => x.key === key) + 1;
  const tone = STEPS[n - 1].tone;
  return { key, n, label: STEP_WORD[key], tone };
}
export function StepMenu({ ad, view = null, open, onOpen, status, onPlace = null }) {
  const st = stepOf(ad, view);
  return (
    <BarMenu id="step" open={open} onOpen={onOpen} title={status}
             label={<><i className={`ads-cmd-dot tone-${st.tone}`} aria-hidden="true" />Step {st.n} · {st.label}</>}>
      {status && <p className="ads-cmd-say">{status}</p>}
      <AdTrack ad={ad} view={view} onOpen={onPlace} />
    </BarMenu>
  );
}

// ── the Details menu: what the advert is made from, its length, frame and look, and its brand kit ──
export const detailsLine = (ad) => [DOOR_LABEL[ad.door], ad.length ? `${ad.length} s` : null, ad.ratio || null, ad.look ? lookLabel(ad.look) : null]
  .filter(Boolean).join(' · ');
export function DetailsMenu({ ad, setAd, open, onOpen, onTold = () => {}, onKit = () => {} }) {
  const rows = [
    ['Made from', DOOR_LABEL[ad.door]],
    ['Length', ad.length ? `${ad.length} s (${ad.film_seconds || ad.length - 3} s of advert and the end card)` : null],
    ['Frame', ratioLabel(ad.ratio)],
    ['Look', ad.look ? lookLabel(ad.look) : null],
  ].filter((r) => r[1]);
  return (
    <BarMenu id="details" open={open} onOpen={onOpen} wide label={<span className="ads-cmd-det">{detailsLine(ad)}</span>}>
      <dl className="ads-cmd-dl">
        {rows.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}
        <dt>Brand kit</dt><dd><AdBrand ad={ad} setAd={setAd} onTold={onTold} onKit={onKit} /></dd>
      </dl>
      <p className="ads-cmd-say">Ask the assistant to change the length or the look. They are fixed once shooting begins.</p>
    </BarMenu>
  );
}

// The end of the talk bar is a slot the talk screen fills with its next step ("Plan the scenes →",
// PlanFoot), so the screen keeps its own rules for when that step can be taken.
export const BarSlot = createContext(null);

// ── the bar for the talk screens and the finish ──
const TALK_SAYS = {
  talk: 'Talk it through with the assistant, then plan the scenes. Nothing is drawn yet.',
  fin: 'Shot. Choose the end card and the versions, then finish.',
};
export function PageBar({ ad, setAd, view = null, menu, onMenu, onPlace = null, onTold = () => {}, onKit = () => {}, onSlot = null }) {
  const st = stepOf(ad, view);
  return (
    <div className="ads-cmd" role="toolbar" aria-label="The advert’s tools">
      <StepMenu ad={ad} view={view} open={menu === 'step'} onOpen={onMenu} status={TALK_SAYS[st.key]} onPlace={onPlace} />
      <DetailsMenu ad={ad} setAd={setAd} open={menu === 'details'} onOpen={onMenu} onTold={onTold} onKit={onKit} />
      {st.key === 'talk' && (
        <BarMenu id="cut" open={menu === 'cut'} onOpen={onMenu} wide title="How the scenes will be cut. The planner plans for it."
                 label={<><span className="ads-cmd-k">Cut</span>{cutStyleLabel(ad)}</>}>
          <CutPanel ad={ad} setAd={setAd} locked={filmingBegun(ad)} />
        </BarMenu>
      )}
      {onSlot && <div className="ads-cmd-slot" ref={onSlot} />}
    </div>
  );
}
