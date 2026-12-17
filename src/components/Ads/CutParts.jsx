// src/components/Ads/CutParts.jsx
// How the advert is cut (ADS_CUTS_CONTRACT_2026-12-16): the cut style, each shot's length and how
// it joins the shot before. The owner's rulings (16 Dec): the user chooses the style (Fast, Story,
// Flowing or Freeform); every shot has its own seconds and a join, a cut or a flow (no cut, the
// camera carries on); the user can change the style or any shot until filming begins.
//
// - CutPanel: the Cut menu of the board's command bar (CommandBar.jsx): the four styles, the
//   seconds planned against the film's seconds and the most it may run, the server's timing notes,
//   and "Reset timing" (POST …/scenes/retime). TimingStrip sits in the bar itself: each shot's
//   width is its seconds. OverLine says, under the bar, when the shots run too long.
// - ShotSeconds: a shot's length on its card, edited in place. Sent on blur or after a short
//   pause, never on every keystroke. The answer is the whole advert, with the other shots re-timed.
// - JoinToggle: between two cards, cut ✂ or flow ↝. Not shown where the server would say
//   cannot_flow (the first shot, a label or screen shot, the shot right after one).
// - CutStyleSelect: the compact picker in a talk screen's foot, so a style can be chosen before the
//   scenes are planned (the planner then plans for it).

import React, { useEffect, useRef, useState } from 'react';
import { adsCutStyle, adsRetime, adsSceneTiming } from './adsApi';
import { CUT_STYLES, canFlow, cutStyleLabel, cutStyleOf, isStill, plannedOf, secondsRange, secs } from './adsStages';
import useAdChange from './useAdChange';

const PAUSE_MS = 900;   // how long typing must stop before a length is sent

// ── the style picker: the four styles, each with its one line ──
function StylePicker({ ad, locked, busy, onPick, onAsk }) {
  const now = cutStyleOf(ad);
  const pinned = (ad.scenes || []).filter((sc) => sc.seconds_fixed).length;
  const pick = (key) => {
    if (key === now && ad.cut_style_chosen !== false) return;
    if (key !== 'freeform' && pinned > 0) { onAsk(key); return; }   // the style's own timing clears them
    onPick(key);
  };
  return (
    <div className="ads-cut-row" role="radiogroup" aria-label="Cut style">
      {CUT_STYLES.map((c) => {
        const on = c.key === now;
        return (
          <button key={c.key} type="button" role="radio" aria-checked={on}
                  className={`ads-cut-style is-${c.key}${on ? ' is-on' : ''}`}
                  disabled={locked || !!busy} onClick={() => pick(c.key)}>
            <b>{c.label}{on && ad.cut_style_chosen === false ? <small> (default)</small> : null}</b>
            <span>{c.says}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── the timeline strip: each shot as wide as its seconds ──
export function TimingStrip({ ad }) {
  const scenes = ad.scenes || [];
  const est = ad.estimate || {};
  const planned = plannedOf(ad);
  const film = Number(est.film_seconds || ad.film_seconds) || 0;
  const most = Number(est.max_film_seconds) || 0;
  const span = Math.max(planned, most, film) || 1;
  const pct = (v) => `${(Math.max(0, v) / span) * 100}%`;
  const over = most > 0 && planned > most;
  return (
    <div className={`ads-cut-strip${over ? ' is-over' : ''}`} role="img"
         aria-label={`Timeline: ${scenes.map((sc) => `scene ${sc.n}, ${secs(sc.seconds)}`).join('; ')}`}>
      <div className="ads-cut-track">
        {scenes.map((sc, i) => (
          <span key={sc.n} style={{ width: pct(sc.seconds) }}
                className={`ads-cut-seg is-${sc.kind || 'montage'}${sc.join === 'flow' && i > 0 ? ' is-flow' : ''}${sc.seconds_fixed ? ' is-fixed' : ''}`}
                title={`Scene ${sc.n}: ${secs(sc.seconds)}${sc.seconds_fixed ? ', set by you' : ''}${i > 0 ? (sc.join === 'flow' ? ', flows on' : ', cuts in') : ''}`}>
            <b>{sc.join === 'flow' && i > 0 ? <i className="ads-cut-flow" aria-hidden="true">↝</i> : null}{sc.n}</b><small>{secs(sc.seconds)}{sc.seconds_fixed ? ' 📌' : ''}</small>
          </span>
        ))}
        {film > 0 && <i className="ads-cut-mark is-film" style={{ left: pct(film) }} aria-hidden="true" />}
        {most > 0 && <i className="ads-cut-mark is-most" style={{ left: pct(most) }} aria-hidden="true" />}
      </div>
    </div>
  );
}

// What the cut menu's pill says: "Cut Story", "Cut Fast (default)".
export const cutPillLabel = (ad) => cutStyleLabel(ad);

// The cut menu's panel: the styles, the seconds against the film, Reset timing and the notes.
export default function CutPanel({ ad, setAd, locked = false }) {
  const { busy, notes, run } = useAdChange(setAd);
  const [ask, setAsk] = useState(null);   // a style that would clear the lengths the user set
  const scenes = ad.scenes || [];
  const est = ad.estimate || {};
  const planned = plannedOf(ad);
  const film = Number(est.film_seconds || ad.film_seconds) || 0;
  const most = Number(est.max_film_seconds) || 0;
  const pinned = scenes.filter((sc) => sc.seconds_fixed).length;
  const style = cutStyleOf(ad);
  const asked = CUT_STYLES.find((c) => c.key === ask);
  const pick = (key) => run('style', () => adsCutStyle(ad.id, key), 'The cut style couldn’t be changed. Please try again.');
  const reset = () => run('retime', () => adsRetime(ad.id), 'The timing couldn’t be put back. Please try again.');
  const notesNow = Array.isArray(est.timing_notes) ? est.timing_notes : [];
  const over = most > 0 && planned > most;
  return (
    <div className="ads-cut" role="region" aria-label="How it’s cut">
      <div className="ads-cut-head">
        <b>How it’s cut</b>
        <span className="ads-dim">{locked ? 'Fixed while the advert is filmed.' : 'Set any shot yourself on its card. Nothing is drawn or charged.'}</span>
      </div>
      <StylePicker ad={ad} locked={locked} busy={busy} onPick={pick} onAsk={setAsk} />
      {asked && (
        <div className="ads-cut-ask" role="group" aria-label={`Cut it ${asked.label.toLowerCase()}?`}>
          <span>{`${asked.label} times every shot again, so the ${pinned === 1 ? 'length you set goes' : `${pinned} lengths you set go`}.`}</span>
          <div className="ads-line">
            <button type="button" className="ads-button is-sm is-go" onClick={() => { setAsk(null); pick(asked.key); }}>Cut it {asked.label.toLowerCase()}</button>
            <button type="button" className="ads-button is-sm" onClick={() => setAsk(null)}>Keep my lengths</button>
          </div>
        </div>
      )}
      {scenes.length > 0 && (
        <div className="ads-cut-sum">
          <span className={`ads-cut-total${over ? ' is-over' : ''}`}>
            <b>{secs(planned)}</b> of shots · {secs(film)} planned{most > 0 ? ` · up to ${secs(most)}` : ''}
          </span>
          {!locked && pinned > 0 && style !== 'freeform' && (
            <button type="button" className="ads-link" onClick={reset} disabled={!!busy}>
              {busy === 'retime' ? 'Putting it back…' : 'Reset timing'}
            </button>
          )}
        </div>
      )}
      {notesNow.length > 0 && (
        <ul className="ads-cut-notes">{notesNow.map((t) => <li key={t}>{t}</li>)}</ul>
      )}
      {(notes.style || notes.retime) && <div className="ads-alert" role="alert">{notes.style || notes.retime}</div>}
    </div>
  );
}

// Under the bar, only when the shots run past the most the advert may film.
export function OverLine({ ad, locked }) {
  const est = ad.estimate || {};
  const planned = plannedOf(ad);
  const most = Number(est.max_film_seconds) || 0;
  if (locked || !(most > 0 && planned > most)) return null;
  const pinned = (ad.scenes || []).some((sc) => sc.seconds_fixed);
  return (
    <div className="ads-cut-over" role="alert">
      {`The shots run ${secs(planned - most)} past the most this advert can film. Shorten a shot${pinned && cutStyleOf(ad) !== 'freeform' ? ', or reset the timing in the Cut menu' : ''} before shooting.`}
    </div>
  );
}

// ── a shot's length on its card ──
const roundTenth = (v) => Math.round(v * 10) / 10;
export function ShotSeconds({ ad, sc, locked, busy, onSet }) {
  const [text, setText] = useState(String(sc.seconds ?? ''));
  const [warn, setWarn] = useState(null);
  const editing = useRef(false);
  const timer = useRef(null);
  const sent = useRef(null);   // the length last sent, so a pause then a blur doesn't send it twice
  const [lo, hi] = secondsRange(sc);
  useEffect(() => { sent.current = null; if (!editing.current) setText(String(sc.seconds ?? '')); }, [sc.seconds]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const send = (raw) => {
    clearTimeout(timer.current);
    const v = Number(String(raw).replace(',', '.').replace(/\s*s$/i, '').trim());
    if (!String(raw).trim() || !Number.isFinite(v)) { setWarn(null); return; }
    if (v < lo || v > hi) { setWarn(`${isStill(sc) ? 'A label or screen shot' : 'A moment'} can be ${lo}–${hi} s.`); return; }
    setWarn(null);
    const r = roundTenth(v);
    if (r === Number(sc.seconds) || r === sent.current) return;
    sent.current = r;
    onSet(sc.n, { seconds: r });
  };
  if (locked) return <span className="ads-sec is-read">{secs(sc.seconds)}</span>;
  return (
    <span className={`ads-sec${sc.seconds_fixed ? ' is-fixed' : ''}`}>
      <input type="text" inputMode="decimal" value={text} aria-busy={busy || undefined}
             aria-label={`Scene ${sc.n} seconds`}
             onFocus={() => { editing.current = true; }}
             onChange={(e) => {
               const v = e.target.value;
               setText(v);
               clearTimeout(timer.current);
               timer.current = setTimeout(() => send(v), PAUSE_MS);
             }}
             onBlur={(e) => { editing.current = false; send(e.target.value); if (!String(e.target.value).trim()) setText(String(sc.seconds ?? '')); }}
             onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      <small>s</small>
      {sc.seconds_fixed && <i className="ads-sec-pin" title="You set this length. The other shots are timed around it." aria-label="Set by you">📌</i>}
      {warn && <small className="ads-sb-note" role="alert">{warn}</small>}
    </span>
  );
}

// ── how a shot joins the one before: cut ✂ or flow ↝ ──
export function JoinToggle({ ad, i, locked, busy, onSet }) {
  const scenes = ad.scenes || [];
  const sc = scenes[i];
  if (!sc || !canFlow(scenes, i)) return null;
  const flow = sc.join === 'flow';
  if (locked && !flow) return null;   // once filming has begun, only a flow is worth marking
  const next = flow ? 'cut' : 'flow';
  return (
    <button type="button" className={`ads-join${flow ? ' is-flow' : ''}`} disabled={locked || busy}
            aria-pressed={flow}
            aria-label={flow ? `Scene ${sc.n} flows on from scene ${scenes[i - 1].n}. Make it a cut` : `Scene ${sc.n} cuts from scene ${scenes[i - 1].n}. Make it flow on`}
            title={flow ? 'Flows on: no cut, the camera carries on. Click for a cut.' : 'A cut. Click to flow on with no cut.'}
            onClick={() => onSet(sc.n, { join: next })}>
      <span aria-hidden="true">{flow ? '↝' : '✂'}</span>
    </button>
  );
}

// ── the compact picker in a talk screen's foot ──
export function CutStyleSelect({ ad, setAd }) {
  const { busy, notes, run } = useAdChange(setAd);
  const now = cutStyleOf(ad);
  const c = CUT_STYLES.find((x) => x.key === now);
  return (
    <label className="ads-cut-select" title={c.says}>
      <span>Cut</span>
      <select value={now} disabled={!!busy} aria-label="Cut style"
              onChange={(e) => run('style', () => adsCutStyle(ad.id, e.target.value), 'The cut style couldn’t be changed. Please try again.')}>
        {CUT_STYLES.map((x) => (
          <option key={x.key} value={x.key}>{x.label}{x.key === now && ad.cut_style_chosen === false ? ' (default)' : ''}</option>
        ))}
      </select>
      {notes.style && <small className="ads-sb-note" role="alert">{notes.style}</small>}
    </label>
  );
}

// Changing one shot, for the board: the scene's key in useAdChange is `time<n>`.
export const setTiming = (run, ad) => (n, change) => run(`time${n}`, () => adsSceneTiming(ad.id, n, change), 'That shot couldn’t be changed. Please try again.');
