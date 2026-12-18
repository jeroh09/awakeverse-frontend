// src/components/Ads/IdeaTalk.jsx
// From an idea: Brief → Look → Three ideas → Script, copied from the old Ad setup's flow (owner,
// 14 Dec 12:37) into the new look, on the contract's idea door routes (section 4). The assistant
// sits beside it: before an idea is chosen it is the Ad room's own chat and fills the brief as you
// talk; after, it offers changes as cards like on the other doors. Once the script is written,
// Plan the scenes takes the advert on to the board, as from a story.
//
// Layout (owner, 15 Dec): one work card. A thin stepper on top, one summary line of the brief from
// Look on (with Edit brief), the step, then one action bar at the foot: back, what's needed, next.
//
// Every answer is the whole advert, which replaces the one shown. One thing at a time is made
// (`busy`); a brief field saving doesn't block anything.

import React, { useEffect, useRef, useState } from 'react';
import { adsChoose, adsConcepts, adsError, adsLenses, adsWriteScript } from './adsApi';
import AdsSheet from './AdsSheet';
import IdeaBrief, { FIELD_LABEL, hasValue } from './IdeaBrief';
import IdeaCards from './IdeaCards';
import IdeaLook, { lensIndex } from './IdeaLook';
import IdeaScript from './IdeaScript';
import PlanFoot from './PlanFoot';
import { filmingBegun } from './adsStages';
import useAdsAvailable from './useAdsAvailable';

export const IDEA_STEPS = [
  { key: 'brief', label: 'Brief' },
  { key: 'look', label: 'Look' },
  { key: 'ideas', label: 'Ideas' },
  { key: 'script', label: 'Script' },
];
const STAGE_STEP = { brief: 0, lenses: 1, concepts: 2, script: 3 };

// The lens catalogue, once per page load.
let catalogueAsked = null;
export function lensCatalogueOnce() {
  if (!catalogueAsked) catalogueAsked = adsLenses().then((c) => c || null, () => { catalogueAsked = null; return null; });
  return catalogueAsked;
}

export default function IdeaTalk({ ad, setAd, chat, onTold }) {
  const idea = ad.idea || {};
  const reached = STAGE_STEP[idea.stage] != null ? STAGE_STEP[idea.stage] : 0;
  const [view, setView] = useState(reached);
  const [busy, setBusy] = useState(null);     // assist | pitch | redo:N | choose:N | script
  const [saving, setSaving] = useState(0);
  const [error, setError] = useState(null);
  const [note, setNote] = useState('');
  const [scriptNote, setScriptNote] = useState('');
  const [scriptDirty, setScriptDirty] = useState(false);   // the script is open by hand and not saved
  const [asking, setAsking] = useState(null); // the idea waiting for "fix the length and frame?"
  const [ownOpen, setOwnOpen] = useState(false);   // the "I have my own idea" box
  const [ownText, setOwnText] = useState('');
  const [catalogue, setCatalogue] = useState(null);
  const top = useRef(null);
  const avail = useAdsAvailable();
  const lengths = (avail.info && avail.info.lengths) || [10, 15, 20, 30, 45, 60];
  const ratios = (avail.info && avail.info.ratios) || ['9:16', '16:9'];
  useEffect(() => { let live = true; lensCatalogueOnce().then((c) => { if (live) setCatalogue(c); }); return () => { live = false; }; }, []);

  const missing = idea.missing || [];
  const concepts = idea.concepts || [];
  const chosen = Number.isInteger(idea.chosen) ? idea.chosen : null;
  const locked = !!(ad.locked || idea.locked);
  const brief = idea.brief || {};
  const lensSel = idea.lenses || { keys: [], custom: '' };
  const used = (lensSel.keys || []).length + (lensSel.custom ? 1 : 0);
  const max = (catalogue && catalogue.max) || 3;
  const script = ad.script || '';
  const waiting = !!busy;
  // The user's own idea (18 Dec): ideas pitched from it in the chat arrive as the advert; when the
  // three ideas change that way while another step shows, offer the way to them.
  const own = idea.own_idea && idea.own_idea.text ? idea.own_idea : null;
  const conceptsKey = concepts.map((c) => `${c.title}|${c.from_idea ? 1 : 0}`).join('·');
  const seenKey = useRef(conceptsKey);
  const pitchingHere = useRef(false);
  const [fresh, setFresh] = useState(false);
  const viewNow = useRef(view);
  viewNow.current = view;
  useEffect(() => {
    if (seenKey.current !== conceptsKey && !pitchingHere.current && concepts.length && viewNow.current !== 2) setFresh(true);
    seenKey.current = conceptsKey;
  }, [conceptsKey, concepts.length]);
  useEffect(() => { if (view === 2) setFresh(false); }, [view]);

  const run = async (tag, fn) => {
    if (busy && tag !== 'save') return null;
    if (tag === 'save') setSaving((n) => n + 1); else setBusy(tag);
    setError(null);
    try {
      const r = await fn();
      if (r && r.ad) setAd(r.ad);
      return r;
    } catch (e) {
      setError(adsError(e, 'That didn’t go through. Please try again.'));
      return null;
    } finally {
      if (tag === 'save') setSaving((n) => n - 1); else setBusy(null);
    }
  };
  const goto = (i) => {
    setView(i); setAsking(null);
    if (top.current && top.current.scrollIntoView) top.current.scrollIntoView({ block: 'nearest' });
  };
  const canGo = (i) => i <= reached || (i === 1 && missing.length === 0) || (i === 2 && concepts.length > 0) || (i === 3 && chosen != null);

  const pitch = async (opts = {}) => {
    const redo = Number.isInteger(opts.replace);
    pitchingHere.current = true;
    const r = await run(redo ? `redo:${opts.replace}` : 'pitch', () => adsConcepts(ad.id, opts));
    pitchingHere.current = false;
    if (r && !redo) { setNote(''); if (typeof opts.own_idea === 'string') { setOwnText(''); setOwnOpen(false); } goto(2); }
  };
  const choose = async (i) => {
    setAsking(null);
    await run(`choose:${i}`, () => adsChoose(ad.id, i));
  };
  const use = (i) => (locked ? choose(i) : setAsking(i));
  const write = async () => {
    const r = await run('script', () => adsWriteScript(ad.id, scriptNote.trim() || undefined));
    if (r) { setScriptNote(''); chat.reload(); }   // the script is kept as two chat turns
  };

  // ── the foot: one main thing to do per step ──
  let status = '';
  let primary = null;
  if (view === 0) {
    status = missing.length ? `Still needed: ${missing.map((k) => FIELD_LABEL[k] || k).join(', ')}` : 'The brief is ready.';
    primary = <button type="button" className="ads-button is-go" disabled={missing.length > 0 || waiting} onClick={() => goto(1)}>Next: look →</button>;
  } else if (view === 1) {
    status = used ? `${used} of ${max} looks` : 'No look: we’ll vary them.';
    primary = concepts.length ? (
      <>
        <button type="button" className="ads-button" disabled={waiting} onClick={() => pitch()}>Pitch three new ones</button>
        <button type="button" className="ads-button is-go" disabled={waiting} onClick={() => goto(2)}>See the ideas →</button>
      </>
    ) : (
      <button type="button" className="ads-button is-go" disabled={waiting || missing.length > 0} onClick={() => pitch()}>
        {busy === 'pitch' ? 'Pitching…' : 'Pitch me three ideas →'}
      </button>
    );
  } else if (view === 2) {
    status = chosen != null ? (locked ? `Fixed at ${ad.length} s · ${ad.ratio}` : 'Idea chosen') : `Choosing an idea fixes ${ad.length} s · ${ad.ratio}.`;
    primary = <button type="button" className="ads-button is-go" disabled={waiting || chosen == null} onClick={() => goto(3)}>{script ? 'See the script →' : 'Next: script →'}</button>;
  } else if (!script) {
    status = busy === 'script' ? 'Writing the script… up to a minute.' : `A ${ad.film_seconds || ad.length - 3}-second script, then the end card.`;
    primary = (
      <button type="button" className="ads-button is-go" disabled={waiting || chosen == null} onClick={write}>
        {busy === 'script' ? 'Writing…' : 'Write the script →'}
      </button>
    );
  }

  const byKey = lensIndex(catalogue);
  const lookNames = [...(lensSel.keys || []).map((k) => (byKey[k] && byKey[k].label) || k), lensSel.custom].filter(Boolean);

  return (
    <div className="ads-id ads-id-work" ref={top}>
      <div className="ads-id-top">
        <nav className="ads-id-steps" aria-label="The idea’s steps">
          {IDEA_STEPS.map((s, i) => {
            const done = i < reached || (i === 3 && !!script);
            return (
              <React.Fragment key={s.key}>
                {i > 0 && <span className="ads-id-rule" aria-hidden="true" />}
                <button type="button" disabled={!canGo(i) || waiting} onClick={() => goto(i)}
                        className={`${view === i ? 'is-now' : ''}${done && view !== i ? ' is-done' : ''}`}
                        aria-current={view === i ? 'step' : undefined}
                        title={canGo(i) ? undefined : `${s.label} opens once the step before it is done`}>
                  <i>{done && view !== i ? '✓' : i + 1}</i><span>{s.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </nav>
        <span className="ads-id-saved" aria-live="polite">{saving > 0 ? 'Saving…' : 'Saved'}</span>
      </div>
      {view > 0 && (
        <div className="ads-id-sum">
          {hasValue(brief.what) && <b>{brief.what}</b>}
          {hasValue(brief.audience) && <span>for {brief.audience}</span>}
          <span>{ad.length} s · {ad.ratio}</span>
          {lookNames.length > 0 && <span>Look: {lookNames.join(', ')}</span>}
          <button type="button" className="ads-id-edit" disabled={waiting} onClick={() => goto(0)}>Edit brief</button>
        </div>
      )}

      <div className="ads-id-body">
        {error && (
          <div className="ads-alert" role="alert"><span>{error}</span>
            <button type="button" className="ads-link" onClick={() => setError(null)}>OK</button></div>
        )}
        {view === 0 && <IdeaBrief ad={ad} run={run} busy={busy} lengths={lengths} ratios={ratios} />}
        {view === 1 && <IdeaLook ad={ad} catalogue={catalogue} run={run} busy={busy} />}
        {fresh && view !== 2 && (
          <button type="button" className="ads-link ads-id-fresh" onClick={() => goto(2)}>New ideas from yours →</button>
        )}
        {view === 2 && (
          <div className="ads-id-step">
            {own && concepts.some((c) => c.from_idea) && busy !== 'pitch' && (
              <div className="ads-id-own" role="note">
                <span><b>Built from your idea:</b> {own.text}</span>
                {!locked && (
                  <button type="button" className="ads-link" disabled={waiting} onClick={() => pitch({ own_idea: '' })}>Use fresh ideas instead</button>
                )}
              </div>
            )}
            {concepts.length === 0 && busy !== 'pitch'
              ? <p className="ads-dim">No ideas yet. Go back to Look and press “Pitch me three ideas”.</p>
              : <IdeaCards concepts={concepts} chosen={chosen} busy={busy} locked={locked}
                           onUse={use} onRedo={(i) => pitch({ replace: i, ...(note.trim() ? { note: note.trim() } : {}) })} />}
            {concepts.length > 0 && !locked && (
              <div className="ads-id-noterow">
                <label className="ads-bk-sr" htmlFor="ads-id-note">Mix or change</label>
                <input id="ads-id-note" className="ads-id-input" type="text" maxLength={600} value={note}
                       placeholder="Mix or change: the hook of 1 with the ending of 3, funnier…"
                       onChange={(e) => setNote(e.target.value)} />
                <button type="button" className="ads-button is-sm" disabled={waiting} onClick={() => pitch(note.trim() ? { note: note.trim() } : {})}>
                  Pitch three new ones
                </button>
              </div>
            )}
            {!locked && missing.length === 0 && (
              ownOpen ? (
                <div className="ads-id-ownbox">
                  <label className="ads-sb-label" htmlFor="ads-id-own">Your own idea</label>
                  <textarea id="ads-id-own" className="ads-sb-textarea" rows={3} maxLength={2000} value={ownText}
                            placeholder="e.g. a plant texts its owner like a needy friend, and the app answers for them"
                            onChange={(e) => setOwnText(e.target.value)} />
                  <div className="ads-line">
                    <button type="button" className="ads-button is-go is-sm" disabled={waiting || !ownText.trim()} onClick={() => pitch({ own_idea: ownText.trim() })}>
                      {busy === 'pitch' ? 'Pitching…' : 'Pitch three from my idea'}
                    </button>
                    <button type="button" className="ads-link" onClick={() => setOwnOpen(false)} disabled={waiting}>Cancel</button>
                  </div>
                </div>
              ) : (
                <button type="button" className="ads-link ads-id-ownlink" onClick={() => setOwnOpen(true)} disabled={waiting}>I have my own idea</button>
              )
            )}
          </div>
        )}
        {view === 3 && <IdeaScript ad={ad} concept={chosen != null ? concepts[chosen] : null} busy={busy}
                                   index={chosen} note={scriptNote} setNote={setScriptNote} onWrite={write} onChange={() => goto(2)}
                                   setAd={setAd} locked={filmingBegun(ad)} onDirty={setScriptDirty} />}
      </div>

      {view === 3 && script
        ? <PlanFoot ad={ad} setAd={setAd} onTold={onTold} blocked={scriptDirty ? 'Save your script first, then plan the scenes.' : null} />
        : (
          <div className="ads-tk-foot">
            {view > 0 && <button type="button" className="ads-link" disabled={waiting} onClick={() => goto(view - 1)}>← {IDEA_STEPS[view - 1].label}</button>}
            <span className={view === 0 && missing.length ? 'is-need' : ''}>{status}</span>
            {primary}
          </div>
        )}

      {asking != null && concepts[asking] && (
        <AdsSheet title={`Use “${concepts[asking].title}”?`} onClose={() => setAsking(null)} labelId="ads-id-lock-title">
          <p>This fixes the advert at <b>{ad.length} s · {ad.ratio === '16:9' ? 'wide 16:9' : 'vertical 9:16'}</b> for good.
            A different length or frame later means a new advert.</p>
          <div className="ads-line is-end">
            <button type="button" className="ads-link" onClick={() => setAsking(null)}>Not yet</button>
            <button type="button" className="ads-button is-go" onClick={() => choose(asking)}>Use it and fix {ad.length} s</button>
          </div>
        </AdsSheet>
      )}
    </div>
  );
}
