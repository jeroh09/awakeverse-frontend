// src/components/Film/WritersRoom.jsx
// Right panel: the writers'-room chat. Composer sits pinned to the bottom,
// auto-growing 96px→220px. User turns keep their bubble; assistant replies
// flow directly on the panel background — no box, no border — via
// MarkdownBlocks, real markdown (headers/bullets/bold/italic/code), never
// dangerouslySetInnerHTML. When a message carries `scriptMeta` (set by
// useFilmAuthoring when the backend's script_meta NDJSON event fires — see
// film_routes.py's /assistant/message docstring), three things render right
// after that reply's prose: a duration badge, character chips (name-only,
// tap to reveal the description — keeps the panel usable even squished to
// 34% width), and a collapsible script panel with the actual draft. The
// <<<SCRIPT>>>/<<<END_SCRIPT>>> tags themselves never reach here — the
// backend strips them and ships the script text separately.
// "Script ready" is an inline ruled bar sitting flush above the composer,
// shown only when the script is ready and nothing's been built yet.

import React, { useEffect, useRef, useState } from 'react';
import { IconSend, IconCheck, IconClock, IconChevron, IconBot } from './filmIcons';
import AttachButton from './AttachButton';
import { filmUploadAttachment } from './filmApi';
import { parseMarkdown } from './filmMarkdown';
import WhereWeLeftOff from './WhereWeLeftOff';

// ══ ONE ASSISTANT (2026-12-07) ══════════════════════════════════════════════
// Owner: users expect ONE chat, not a Writers' Room and an Editor's Room to toggle between;
// "writer's room is the assistant, every discussion is answered by it". With the switch on
// (and for a film, not an ad — the Ad room is left exactly as it was):
//   • no tabs: one slim header — "Assistant", where the film is, and what it can do now;
//   • one thread: every message of both rooms, with a thin divider where the work turned
//     from the script to the film (the SERVER still picks who answers, from the film's state);
//   • the assistant's changes as plain-word cards (what it does, what it costs), and a line
//     for a change that was not offered and why (`notOffered`, from the stream's `told`);
//   • up to three suggestions above the box, by stage — reviews happen only when asked or
//     clicked; "Review episode" stays where it was;
//   • "Change the script": once a film exists the assistant no longer writes scripts unasked —
//     this turns the next messages to the script ("About the script", removable), which is
//     what the Writers' Room tab did.
// false = the two-tab panel, drawn exactly as before.
export const ONE_ASSISTANT_UI_ON = true;

// Where the film is, and what the assistant can do there. `isEditing` = the server answers
// (or will answer) as the film's editor.
function stageOf({ castPhase, isEditing, aboutScript, atScenes, pictureFirst, scriptReady, busyLabel }) {
  if (aboutScript) return { key: 'script', label: 'Working on the script',
    can: 'I can rewrite the script with you. Your film stays as it is until you make it again.' };
  if (castPhase === 'editing') return { key: 'busy', label: 'Changing your film', can: busyLabel || 'One change at a time. I am here when it is done.' };
  if (atScenes) return { key: 'scenes', label: 'Scenes drawn · not shot',
    can: isEditing ? 'Ask me about any scene. I can correct a picture or draw it again; nothing is shot until you say so.'
                   : 'Look at each scene on the left and correct it there. I am here for questions about the story.' };
  if (isEditing) return { key: 'film', label: 'Film made',
    can: pictureFirst ? 'Ask me about any shot. I can correct a picture, shoot a scene again, and cut or repeat a shot.'
                      : 'Ask me about any shot. I can make a shot again, and cut or repeat one.' };
  if (castPhase === 'cast_ready') return { key: 'cast', label: 'Cast ready', can: 'Check the cast on the left. I can still change the script with you.' };
  if (castPhase === 'cast_rendering') return { key: 'busy', label: 'Drawing the cast', can: 'I am here while the cast is drawn.' };
  if (castPhase === 'film_rendering') return { key: 'busy', label: 'Making your film', can: 'I am here while it is made.' };
  return { key: 'write', label: 'Writing the script',
    can: scriptReady ? 'I can change your script, and suggest ways to make the story stronger.'
                     : 'Tell me your idea. I will write the script with you.' };
}

// A proposed change in plain words: where, what it does, what it costs, the button's word.
const pad2 = (n) => String(n).padStart(2, '0');
function changeWords(it, atReview, pictureFirst) {
  const where = `${atReview ? 'Scene' : 'Shot'} ${pad2(it.beat_index)}`;
  if (it.action === 'cut') return { where, title: 'Cut this shot', cost: 'It leaves the film. No new clip is made.', apply: 'Cut it' };
  if (it.action === 'duplicate') return { where, title: 'Repeat this shot', cost: 'It plays twice in a row. No new clip is made.', apply: 'Repeat it' };
  // a picture-first card with no mode (the assistant without PF_EDIT_ROOM): the container
  // corrects the picture when there is a note, else takes a new take — say the same here
  const mode = it.mode || (pictureFirst ? (it.note ? 'fix' : 'reshoot') : null);
  const end = it.picture === 'end' ? ' · ends on' : '';
  if (mode === 'fix') return { where: where + end, title: 'Correct the picture', cost: 'Changes this one picture. Nothing is shot.', apply: 'Apply' };
  if (mode === 'redraw') return { where: where + end, title: 'Draw the picture again', cost: 'Draws this one picture again. Nothing is shot.', apply: 'Apply' };
  if (mode === 'undo') return { where: where + end, title: 'Undo the last correction', cost: 'Puts the earlier picture back. Nothing is shot.', apply: 'Undo it' };
  if (mode === 'shoot' || (mode === 'reshoot' && it.what === 'shoot'))
    return { where, title: 'Shoot this scene', cost: 'Only this scene is shot, from its picture as it is now.', apply: 'Shoot' };
  if (mode === 'reshoot') return { where, title: 'New take', cost: 'Only this scene is shot again, from the same picture.', apply: 'Shoot' };
  return { where, title: 'Make this shot again', cost: 'Only this shot is made again.', apply: 'Apply' };
}

// Clapperboard glyph for the in-chat thinking indicator. Original path data
// (not from any icon library); kept inline so the feature is self-contained,
// stroke-based to match the other film icons.
function IconClapper({ s = 16 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="10.5" width="18" height="9.5" rx="1.5" />
      <path d="M3.4 10.5 4.5 6.7 21 7.2 20.4 10.5Z" />
      <line x1="8.4" y1="6.85" x2="6.9" y2="10.5" />
      <line x1="13.2" y1="7" x2="11.7" y2="10.5" />
      <line x1="18" y1="7.15" x2="16.5" y2="10.5" />
    </svg>
  );
}

function Runs({ runs }) {
  return runs.map((r) => {
    if (r.type === 'b') return <b key={r.key}>{r.text}</b>;
    if (r.type === 'i') return <i key={r.key}>{r.text}</i>;
    if (r.type === 'code') return <code key={r.key}>{r.text}</code>;
    return <span key={r.key}>{r.text}</span>;
  });
}

function MarkdownBlocks({ text }) {
  const blocks = parseMarkdown(text);
  const out = [];
  let listBuf = null;   // batch consecutive <li> into one <ul>/<ol>

  const flushList = (key) => {
    if (!listBuf) return;
    const Tag = listBuf.ordered ? 'ol' : 'ul';
    out.push(<Tag key={`l${key}`} className="film-md-list">{listBuf.items}</Tag>);
    listBuf = null;
  };

  blocks.forEach((b, i) => {
    if (b.type === 'li') {
      const ordered = !!b.ordered;
      if (!listBuf || listBuf.ordered !== ordered) { flushList(i); listBuf = { ordered, items: [] }; }
      listBuf.items.push(<li key={i}><Runs runs={b.runs} /></li>);
      return;
    }
    flushList(i);
    if (b.type === 'h1') out.push(<h1 key={i}>{b.text}</h1>);
    else if (b.type === 'h2') out.push(<h2 key={i}>{b.text}</h2>);
    else if (b.type === 'h3') out.push(<h3 key={i}>{b.text}</h3>);
    else if (b.type === 'hr') out.push(<hr key={i} className="film-md-hr" />);
    else if (b.type === 'quote') out.push(<blockquote key={i} className="film-md-quote"><Runs runs={b.runs} /></blockquote>);
    else if (b.type === 'code') out.push(<pre key={i} className="film-md-code"><code>{b.text}</code></pre>);
    else if (b.type === 'table') {
      out.push(
        <div key={i} className="film-md-tablewrap">
          <table className="film-md-table">
            <thead>
              <tr>{b.header.map((cell, c) => (
                <th key={c} style={{ textAlign: b.align[c] || 'left' }}><Runs runs={cell} /></th>
              ))}</tr>
            </thead>
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r}>{row.map((cell, c) => (
                  <td key={c} style={{ textAlign: b.align[c] || 'left' }}><Runs runs={cell} /></td>
                ))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    else out.push(<p key={i}><Runs runs={b.runs} /></p>);
  });
  flushList('end');
  return out;
}

function DurationBadge({ seconds }) {
  if (seconds == null) return null;
  return <span className="film-dur-badge"><IconClock s={11} /> ~{seconds}s draft</span>;
}

function CharacterChip({ name, desc }) {
  const [open, setOpen] = useState(false);
  // Defensive: names should already be clean (backend strips markdown from the
  // script), but strip here too so a stray ** never shows in a chip.
  const clean = (s) => (s || '').replace(/\*\*([^*]+?)\*\*/g, '$1')
    .replace(/\*([^*]+?)\*/g, '$1').replace(/`([^`]+?)`/g, '$1').trim();
  const cn = clean(name), cd = clean(desc);
  return (
    <>
      <button className={`film-char-chip${open ? ' is-open' : ''}`} onClick={() => setOpen(o => !o)}
              title={open ? 'Hide the description' : `How ${cn} is described in the script`}>
        {cn} <IconChevron s={8} dir={open ? 'down' : 'right'} />
      </button>
      {open && (
        <div className="film-char-detail"><b>{cn}</b> — {cd}</div>
      )}
    </>
  );
}

function ScriptMeta({ meta, editable = false, onSaveScript }) {
  const [scriptOpen, setScriptOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(meta && meta.script ? meta.script : '');
  const [localScript, setLocalScript] = useState(null);   // saved edit — wins over meta.script for display
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  // If the underlying message script changes (new director turn), drop the local
  // override so the fresh draft shows; otherwise the saved edit persists on screen.
  useEffect(() => { setDraft(meta && meta.script ? meta.script : ''); setLocalScript(null); }, [meta && meta.script]);
  if (!meta) return null;
  const chars = Object.entries(meta.characters || {});
  const shownScript = localScript != null ? localScript : meta.script;   // edited text wins

  const copy = async () => {
    try { await navigator.clipboard.writeText(shownScript || ''); setCopied(true); setTimeout(() => setCopied(false), 1600); }
    catch (_) {}
  };
  const save = async () => {
    if (!onSaveScript || !draft.trim()) return;
    setSaving(true); setSaved(false);
    try {
      const ok = await onSaveScript(draft.trim());
      if (ok !== false) { setLocalScript(draft.trim()); setSaved(true); setEditing(false); setTimeout(() => setSaved(false), 1800); }
    } finally { setSaving(false); }
  };

  return (
    <div className="film-scriptmeta">
      <div className="film-meta-row">
        <DurationBadge seconds={meta.durationSeconds} />
        {chars.map(([name, desc]) => <CharacterChip key={name} name={name} desc={desc} />)}
      </div>
      {meta.script && (
        <div className="film-script-panel">
          <div className="film-script-head">
            <span className="t">📄 Script draft</span>
            <div className="film-script-headbtns">
              <button className="film-script-toggle" onClick={copy} title="Copy the script to your clipboard">
                {copied ? 'Copied' : 'Copy'}
              </button>
              {editable && !editing && (
                <button className="film-script-toggle" onClick={() => { setDraft(shownScript); setEditing(true); setScriptOpen(true); }}
                  title="Edit the script by hand — your saved version is the one the film is made from">
                  Edit
                </button>
              )}
              <button className="film-script-toggle" onClick={() => setScriptOpen(o => !o)}
                title={scriptOpen ? 'Fold the script away' : 'Show the script'}>
                <IconChevron s={9} dir={scriptOpen ? 'down' : 'right'} />
                {scriptOpen ? 'Collapse' : 'Expand'}
              </button>
            </div>
          </div>
          {scriptOpen && !editing && <pre className="film-script-body">{shownScript}</pre>}
          {scriptOpen && editing && (
            <div className="film-script-edit">
              <textarea className="film-script-textarea" value={draft} spellCheck={false}
                onChange={e => setDraft(e.target.value)} />
              <div className="film-script-editbar">
                <span className="film-script-hint">Saved edits are used when you make the film. Length is auto-fitted to your chosen duration.</span>
                <div className="film-script-editbtns">
                  <button className="film-btn film-btn--ghost" onClick={() => setEditing(false)} disabled={saving} title="Discard these edits">Cancel</button>
                  <button className="film-btn film-btn--primary" onClick={save} disabled={saving || !draft.trim()}
                    title="Save this script — it's used when you make the film">
                    {saving ? 'Saving…' : saved ? 'Saved' : 'Save script'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Turn({ role, text, attachment, scriptMeta, editable = false, onSaveScript,
               adSuggest = false, onStartAd = null, who = 'Director', notOffered = null, about = null }) {
  if (role === 'me') {
    return (
      <div className="film-msgwrap film-msgwrap--me">
        <div className="film-msg film-msg--me">
          <div className="film-who">You</div>
          {about && about.scene != null && (
            /* ABOUT SCENE: the scene whose picture was open when this was sent */
            <span className="film-one-tag">About scene {pad2(about.scene)}</span>
          )}
          {attachment && (
            <a className="film-msg-attach" href={attachment.url || undefined}
               target="_blank" rel="noopener noreferrer">
              <span className="film-attach-chip-ico">📄</span>
              <span className="film-attach-chip-name">{attachment.filename}</span>
            </a>
          )}
          {text && <MarkdownBlocks text={text} />}
        </div>
      </div>
    );
  }
  return (
    <div className="film-turn-ai">
      <div className="film-who">{who}</div>
      <div className="film-flow"><MarkdownBlocks text={text} /></div>
      <ScriptMeta meta={scriptMeta} editable={editable} onSaveScript={onSaveScript} />
      {notOffered && notOffered.length > 0 && (
        /* ONE ASSISTANT: a change the assistant proposed and the server dropped, in plain words */
        <div className="film-one-note" role="status">
          <b>{notOffered.length === 1 ? 'One change was not offered.' : `${notOffered.length} changes were not offered.`}</b>
          {notOffered.map((t, i) => <span key={i}> {t}</span>)}
        </div>
      )}
      {adSuggest && onStartAd && (
        /* ADVERTISING MODE: the film room says this is an advert request. The user decides. */
        <div className="film-adsuggest">
          <button type="button" className="film-btn film-btn--primary" onClick={onStartAd}
                  title="Start a new ad — what you asked for goes into its setup">Start an ad</button>
          <span>or keep going here as a short film.</span>
        </div>
      )}
    </div>
  );
}


/* ── LAYER 1 — the FILM STATE strip (2026-08-25, from the approved mockup):
   the editor's knowledge of the film, laid bare as beat pills. Collapsed by
   default — the trust signal is available, not shouting. Built client-side
   from the SAME beats the storyboard renders, so the strip and the stage can
   never disagree. ── */
function FilmDigestStrip({ beats, filmTitle }) {
  const [open, setOpen] = useState(false);
  if (!beats?.length) return null;
  const cast = [...new Set(beats.flatMap(b => b.present_cast || []))];
  return (
    <div className={`fw-digest${open ? ' is-open' : ''}`}>
      <button type="button" className="fw-digest-bar" aria-expanded={open}
              onClick={() => setOpen(o => !o)} title="Every beat the editor can see — where it is, who's in it, how long">
        <b>FILM STATE</b>
        <span>{filmTitle ? `"${filmTitle}" · ` : ''}{beats.length} beat{beats.length === 1 ? '' : 's'} — the editor knows every one</span>
        <span className="fw-digest-chev">▾</span>
      </button>
      {open && (
        <div className="fw-digest-body">
          <div className="fw-digest-row">
            {beats.map((b, i) => (
              <span className="fw-bpill" key={i}>
                <b>{b.index ?? i + 1}</b>
                {b.location ? ` · ${b.location.replace(/_/g, ' ')}` : ''}
                {' · '}{(b.present_cast || b.present || []).join(', ') || '—'}
                {' · '}{b.kind === 'vo' ? 'V.O. ' : b.lines?.length ? 'speaks ' : ''}{Math.round(b.seconds || 0)}s
              </span>
            ))}
          </div>
          {cast.length > 0 && (
            <div className="fw-digest-cast">Cast <em>{cast.join(' · ')}</em></div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── EDITORS' ROOM call sheet (2026-08-25): the assistant's proposed edits,
   rendered as the same contract the storyboard buttons speak. Per-intent
   Apply (one job operation each — matching the pipeline's one-op reality);
   nothing renders or spends until a row is applied. ── */
function EditCallSheet({ proposal, onApply, onDismiss, busy = false }) {
  if (!proposal || !proposal.intents?.length) return null;
  const OP = { regenerate: 'REGENERATE', cut: 'CUT', duplicate: 'DUPLICATE' };
  return (
    <div className="fw-sheet-stack">
      {proposal.intents.map((it, n) => {
        const applied = !!proposal.applied?.[n];
        return (
          <div className={`fw-sheet ${applied ? 'is-applied' : ''}`} key={n}>
            <div className="fw-sheet-head">
              <span className="fw-sheet-op">{OP[it.action] || it.action}</span>
              <span className="fw-sheet-beat">BEAT {it.beat_index}</span>
            </div>
            <div className="fw-sheet-body">
              {it.edited_text ? (
                <><span className="fw-f">VISUAL</span>
                  <span className="fw-v fw-v-mono">{it.edited_text}</span></>
              ) : null}
              {it.note ? (
                <><span className="fw-f">NOTE</span><span className="fw-v">{it.note}</span></>
              ) : null}
              {it.present?.length ? (
                <><span className="fw-f">PRESENT</span>
                  <span className="fw-v fw-chips">
                    {it.present.map(p => <span className="fw-chip" key={p}>{p}</span>)}
                  </span></>
              ) : null}
            </div>
            {applied ? (
              <div className="fw-sheet-applied">✓ Applied — the film updates when the render lands</div>
            ) : (
              <div className="fw-sheet-cta">
                <button type="button" className="fw-sheet-apply" disabled={busy}
                        onClick={() => onApply(proposal.id, n, it)}
                        title={busy ? 'One change at a time — this unlocks when the current change finishes'
                               : it.action === 'regenerate' ? 'Make this change and re-render the shot' : 'Make this change to the film'}>
                  Apply{it.action === 'regenerate' ? ' & re-render' : ''}
                </button>
              </div>
            )}
          </div>
        );
      })}
      <button type="button" className="fw-sheet-dismiss" onClick={onDismiss} title="Close these suggestions — nothing changes">Dismiss proposal</button>
    </div>
  );
}

/* ── ONE ASSISTANT (2026-12-07): the same proposal as EditCallSheet, in plain words — where,
   what it does, the note, what it costs. Per-change Apply, as before; nothing happens until
   one is applied. On a picture-first film the old VISUAL / PRESENT fields are not read by the
   redo, so they are not shown. ── */
function ChangeCards({ proposal, onApply, onDismiss, busy = false, atReview = false, pictureFirst = false }) {
  if (!proposal || !proposal.intents?.length) return null;
  const open = proposal.intents.some((_, n) => !proposal.applied?.[n]);
  return (
    <div className="film-one-cards">
      {proposal.intents.map((it, n) => {
        const applied = !!proposal.applied?.[n];
        const w = changeWords(it, atReview, pictureFirst);
        return (
          <div className={`film-one-card${applied ? ' is-applied' : ''}`} key={n}>
            <span className="film-one-where">{w.where}</span>
            <span className="film-one-title">{w.title}</span>
            {it.note ? <div className="film-one-quote">{it.note}</div> : null}
            {!pictureFirst && it.edited_text
              ? <div className="film-one-quote"><em>What we see</em>{it.edited_text.replace(/^VISUAL:\s*/i, '')}</div> : null}
            {!pictureFirst && it.present?.length
              ? <div className="film-one-in"><em>In the shot</em>{it.present.join(', ')}</div> : null}
            <span className="film-one-cost">{w.cost}</span>
            {applied ? (
              <span className="film-one-done"><IconCheck s={12} /> Applied</span>
            ) : (
              <button type="button" className="film-btn film-btn--primary film-one-apply" disabled={busy}
                      onClick={() => onApply(proposal.id, n, it)}
                      title={busy ? 'One change at a time — this unlocks when the current change finishes' : w.cost}>
                {w.apply}
              </button>
            )}
          </div>
        );
      })}
      <button type="button" className="film-one-notnow" onClick={onDismiss}
              title="Close these — nothing changes">{open ? 'Not now' : 'Close'}</button>
    </div>
  );
}

/* ── REVIEW EPISODE (2026-10-12, EPISODE_REVIEW=1) — the user's button. A report only:
   the HOOK (how soon a named character acts or speaks) and the PULL (does the ending make
   viewers want the next episode). Each ending option carries a ready-made message; one tap
   sends it to the writers' room. The user decides whether they want a cliffhanger at all. ── */
const HOOK_TAG = { strong: 'Strong', ok: 'OK', weak: 'Weak' };
const PULL_TAG = { strong: 'Strong', soft: 'Soft', resolved: 'Resolved', unavailable: '—' };
function ReviewCard({ review, onSend, onDismiss }) {
  if (!review) return null;
  if (review.busy) {
    return <div className="fw-review is-busy" role="status"><span className="film-ctrl-spin" /> Reviewing your episode…</div>;
  }
  if (review.error) {
    return (
      <div className="fw-review">
        <div className="fw-review-head"><b>Episode review</b>
          <button type="button" className="fw-review-x" onClick={onDismiss} title="Close the review" aria-label="Close">×</button></div>
        <p className="fw-review-p">{review.error}</p>
      </div>
    );
  }
  const { hook = {}, pull = {} } = review.data || {};
  return (
    <div className="fw-review">
      <div className="fw-review-head">
        <b>Episode review</b><small>you asked · nothing changes until you choose</small>
        <button type="button" className="fw-review-x" onClick={onDismiss} title="Close the review" aria-label="Close">×</button>
      </div>
      <div className="fw-review-row">
        <span className={`fw-review-tag is-${hook.status || 'weak'}`} title="How soon a named character acts or speaks">Hook · {HOOK_TAG[hook.status] || '—'}</span>
        <p className="fw-review-p">{hook.reason}</p>
      </div>
      <div className="fw-review-row">
        <span className={`fw-review-tag is-${pull.status || 'unavailable'}`} title="Does the ending make viewers want the next episode?">Pull · {PULL_TAG[pull.status] || '—'}</span>
        <p className="fw-review-p">{pull.why || pull.ending || ''}</p>
      </div>
      {(pull.options || []).length > 0 && (
        <div className="fw-review-opts">
          {pull.options.map((o, i) => (
            <div className="fw-review-opt" key={i}>
              <span>{o.text}</span>
              <button type="button" className="fw-review-send" onClick={() => onSend(o.room_message || o.text)}
                      title="Send this ending to the writers' room as your next message">Send to room</button>
            </div>
          ))}
          <div className="fw-review-opt is-keep">
            <span>Keep the ending as it is.</span>
            <button type="button" className="fw-review-keep" onClick={onDismiss} title="Close the review — nothing changes">Keep</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WritersRoom({
  messages = [],
  sub = '',
  thinking = false,
  streamingActive = false,
  streamingText = '',
  editingBeat = null,
  onCloseEdit = () => {},
  onChangeEditVisual = () => {},
  onPickSpeaker = () => {},
  onRemovePresent = () => {},
  onChangeLine = () => {},
  onRegenerateFromEdit = () => {},
  onSaveEdit = () => {},
  regenBusy = false,
  editorAvailable = false,
  filmBeats = [],
  editorMode = { active: false, filmTitle: '' },
  editProposal = null,
  chatMode = 'auto',
  onSetChatMode = () => {},
  onApplyEditIntent = () => {},
  onDismissProposal = () => {},
  onSend = () => {},
  scriptReady = false,
  showBuildBar = false,
  onBuildFilm = () => {},           // retired from the funnel bar (kept for contract)
  pictureFirst = false,             // a picture-first film: at the cast review the next step is "Draw the scenes"
  onReviewCast = () => {},
  renderLocked = null,               // Advertising Mode: why an ad can't start its cast review yet (greys the CTA)
  onApproveCast = () => {},
  castPhase = 'idle',
  busyLabel = null,                  // live editBusy label, e.g. "Regenerating shot 5…"
  onSaveScript,
  // series episodes (2026-10-12)
  carryProjectId = null,             // "Where we left off" card (SERIES_CARRY) — episodes only
  // Advertising Mode (2026-10-18)
  isAd = false,                      // this film is an ad → the room is the "Ad room"
  skipReview = false,                // photoreal advert: no cast to check → the CTA makes the advert (onReviewCast = make)
  onStartAd = null,                  // (text) → open a new ad carrying the user's request
  // ABOUT SCENE (2026-12-08): the scene whose picture is open in the storyboard (null = none)
  aboutScene = null,
  onClearAboutScene = () => {},
  canReview = false,                 // "Review episode" button (EPISODE_REVIEW) — episodes with a script
  onReview = () => {},
  review = null,                     // {busy} | {data} | {error}
  onDismissReview = () => {},
}) {
  const [text, setText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState(null);   // {filename,url,file_type,text,sections,injection_detected}
  const [attachNotice, setAttachNotice] = useState(null);             // flagged-doc / info notice
  const [scriptBarCollapsed, setScriptBarCollapsed] = useState(false);
  const scrollRef = useRef(null);
  const taRef = useRef(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, thinking, streamingActive, streamingText]);

  const grow = (el) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 220) + 'px';
  };

  const send = () => {
    const t = text.trim();
    // Allow sending an attachment with no note (the file is the message).
    if (!t && !pendingAttachment) return;
    // ABOUT SCENE: the scene on screen goes BESIDE the message (never into its words)
    if (showAbout) onSend(t, pendingAttachment || null, { scene: aboutScene });
    else onSend(t, pendingAttachment || null);
    setText('');
    setPendingAttachment(null);
    setAttachNotice(null);
    requestAnimationFrame(() => grow(taRef.current));
  };

  // When a script file finishes uploading+extracting, hold it as a pending
  // attachment (chip in the composer) until the user sends. A flagged doc is
  // still attached (user sees their file) but its text is withheld server-side,
  // so we note that it won't be read into the script.
  const onAttachmentReady = (result /*, file */) => {
    if (!result) return;
    setPendingAttachment(result);
    setAttachNotice(result.injection_detected
      ? "This file couldn't be read into your script for safety reasons, but it's attached."
      : null);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  // Active tab: the user's explicit choice wins; otherwise mirror the server
  // (mode line) with editorAvailable as the pre-first-reply guess.
  const isEditing = chatMode === 'write' ? false
    : (chatMode === 'edit' ? true : (editorMode.active || editorAvailable));

  // Share the brain, separate the rooms (2026-08-25): each tab displays only
  // its own messages (untagged/adopted history reads as writers'). The server
  // history stays unified — the LLM always sees everything.
  // ONE ASSISTANT: one thread (every message), no tabs. Ads keep their own room as it was.
  const one = ONE_ASSISTANT_UI_ON && !isAd;
  const roomMessages = one ? messages
    : messages.filter(m => (m.room || 'write') === (isEditing ? 'edit' : 'write'));
  const hasFilm = editorAvailable || !!editorMode.active;         // the server answers as the film's editor
  const aboutScript = one && chatMode === 'write' && hasFilm;     // "Change the script" was chosen
  const atScenes = castPhase === 'scenes_ready' || castPhase === 'scenes_busy' || editorMode.phase === 'scene_review';
  const pfFilm = pictureFirst || !!editorMode.pictureFirst;
  const stage = one ? stageOf({ castPhase, isEditing, aboutScript, atScenes, pictureFirst: pfFilm, scriptReady, busyLabel }) : null;
  // ABOUT SCENE: the mark on the box while a scene's picture is open (and the chat is not on the script)
  const showAbout = one && aboutScene != null && !aboutScript && (isEditing || atScenes);
  const ask = (msg) => () => onSend(msg, null);
  const chips = !one ? [] : [
    ...((stage.key === 'write' && scriptReady) || stage.key === 'cast' || stage.key === 'script' ? [
      { label: 'Tighten the opening', tip: 'Ask for a faster start', run: ask('Tighten the opening.') },
      { label: 'Stronger ending', tip: 'Ask for an ending that lands harder', run: ask('Make the ending stronger.') }] : []),
    ...((stage.key === 'write' && scriptReady) || stage.key === 'cast' ? [
      { label: 'Tips for the story', tip: 'Ask for three ways to make the story stronger', run: ask('Give me three tips to make this story stronger.') }] : []),
    ...(stage.key === 'scenes' && isEditing ? [
      { label: 'Look over the pictures', tip: 'Ask what stands out in the scenes\' pictures', run: ask('Look over the pictures and tell me what you noticed.') },
      { label: 'What should I fix first?', tip: 'Ask which picture most needs a correction', run: ask('Which picture should I fix first, and why?') }] : []),
    ...(stage.key === 'film' ? [
      { label: 'Review the film', tip: 'Ask for a review — it only happens when you ask', run: ask('Review the film for me.') },
      { label: 'Tips for the story', tip: 'Ask for three ways to make the story stronger', run: ask('Give me three tips to make this story stronger.') }] : []),
    ...(isEditing && hasFilm && !aboutScript ? [
      { label: 'Change the script', door: true, tip: 'Work on the script again — your film stays as it is until you make it again',
        run: () => onSetChatMode('write') }] : []),
    ...(aboutScript ? [
      { label: 'Back to the film', door: true, tip: 'Stop working on the script and go back to the film', run: () => onSetChatMode('auto') }] : []),
  ];

  return (
    <div className="film-pcontent">
      {one ? (
      <div className="film-phead film-one-head">
        <div className="film-one-top">
          <span className="film-one-id"><span className="film-one-ico" aria-hidden="true"><IconBot s={13} /></span>Assistant</span>
          <span className={`film-one-stage is-${stage.key}`} title="Where your film is"><i />{stage.label}</span>
          {canReview && (
            <button type="button" className="film-htab-act" onClick={onReview} disabled={!!(review && review.busy)}
                    title="Check how fast the episode hooks viewers and whether the ending pulls them into the next one — a report only">
              Review episode
            </button>
          )}
        </div>
        <div className="film-one-can">{stage.can}</div>
      </div>
      ) : (
      <div className="film-phead">
        <div className="film-htabs">
          {(() => {
            const editing = isEditing;
            return (<>
              <button type="button" className={`film-htab ${!editing ? 'is-on' : ''}`}
                      onClick={() => onSetChatMode('write')}
                      title={isAd ? 'Plan and write your ad with the creative director' : 'Write and change the script with the director'}>
                {isAd ? 'Ad room' : "Writers' Room"}
              </button>
              {editorAvailable && (
                <button type="button" className={`film-htab ${editing ? 'is-on' : ''}`}
                        onClick={() => onSetChatMode('edit')}
                        title="Chat edits: regenerate, cut, duplicate — applied only when you confirm">
                  <span className="film-htab-dot" /> Editor's Room
                </button>
              )}
            </>);
          })()}
          {canReview && (
            <button type="button" className="film-htab-act" onClick={onReview} disabled={!!(review && review.busy)}
                    title="Check how fast the episode hooks viewers and whether the ending pulls them into the next one — a report only">
              Review episode
            </button>
          )}
          <span className="film-hsub">{isEditing
            ? `Editing${editorMode.filmTitle ? ` "${editorMode.filmTitle}"` : ' this film'} · ${filmBeats.length} beat${filmBeats.length === 1 ? '' : 's'}`
            : sub}</span>
        </div>
      </div>
      )}

      {isEditing && !one && <FilmDigestStrip beats={filmBeats} filmTitle={editorMode.filmTitle} />}

      <div className="film-chatscroll" ref={scrollRef}>
        {!isEditing && carryProjectId && (
          <WhereWeLeftOff projectId={carryProjectId} compact={roomMessages.length > 0} />
        )}
        {!isEditing && isAd && roomMessages.length === 0 && (
          /* Ad room empty state — not a message, not a model call. */
          <div className="film-turn-ai">
            <div className="film-who">Director</div>
            <div className="fw-welcome">
              Your ad is set up in Ad setup: the brief, the look, three concepts and the script.
              Once the script is in, ask me here to change a line, the hook or the ending.
            </div>
          </div>
        )}
        {isEditing && roomMessages.length === 0 && (
          /* Canned welcome (2026-08-25): an EMPTY-STATE, not a message and not
             an LLM call — renders whenever the editor's transcript is empty,
             disappears the moment a real exchange exists. Idempotent across
             tab switches by construction. */
          <div className="film-turn-ai">
            <div className="film-who">{one ? 'Assistant' : 'Editor'}</div>
            {one ? (
            <div className="fw-welcome">
              Your film is made. Ask me about any shot, or tell me what to change. I put each
              change on a card, and nothing happens until you apply it.
            </div>
            ) : (
            <div className="fw-welcome">
              I've screened the film — {filmBeats.length ? `all ${filmBeats.length} beats, ` : ''}every
              line and location is in the FILM STATE above. Tell me what to change:
              tighten a sequence, cut a beat, restage a shot, sharpen a line. I'll
              propose the edit as a card and nothing renders until you apply it.
            </div>
            )}
          </div>
        )}
        {(() => {
          // Only the MOST RECENT script draft is editable — older turns are history.
          let lastScriptIdx = -1;
          roomMessages.forEach((m, i) => { if (m.scriptMeta && m.scriptMeta.script) lastScriptIdx = i; });
          // "Start an ad" carries the user's message that the suggestion answered.
          const askedBefore = (i) => {
            for (let j = i - 1; j >= 0; j -= 1) if (roomMessages[j].role === 'me') return roomMessages[j].text || '';
            return '';
          };
          return roomMessages.map((m, i) => {
            // ONE ASSISTANT: a thin divider where the work turned from the script to the film (or back)
            // (a question takes the room of the reply it got: the first question about a film is
            // sent before the server has said who answers, so its own tag can lag by one turn)
            const roomAt = (j) => { const x = roomMessages[j], nx = roomMessages[j + 1];
              return (x.role === 'me' && nx && nx.role !== 'me') ? (nx.room || 'write') : (x.room || 'write'); };
            const turned = one && i > 0 && roomAt(i - 1) !== roomAt(i);
            return (
            <React.Fragment key={i}>
            {turned && (
              <div className="film-one-divider" role="separator">
                <span>{roomAt(i) === 'edit' ? 'Working on the film' : 'Working on the script'}</span>
              </div>
            )}
            <Turn role={m.role} text={m.text} attachment={m.attachment} scriptMeta={m.scriptMeta}
              editable={i === lastScriptIdx && !!onSaveScript}
              onSaveScript={onSaveScript}
              adSuggest={!!m.adSuggest}
              onStartAd={onStartAd ? () => onStartAd(askedBefore(i)) : null}
              who={one ? 'Assistant' : undefined}
              notOffered={one ? m.notOffered : null}
              about={one ? m.about : null} />
            </React.Fragment>
            );
          });
        })()}
        {(
          <ReviewCard review={review} onDismiss={onDismissReview}
                      onSend={(msg) => { onDismissReview(); onSend(msg, null); }} />
        )}
        {one ? (
          <ChangeCards proposal={editProposal} busy={regenBusy} atReview={atScenes} pictureFirst={pfFilm}
                       onApply={onApplyEditIntent} onDismiss={onDismissProposal} />
        ) : (
        <EditCallSheet proposal={editProposal} busy={regenBusy}
                       onApply={onApplyEditIntent}
                       onDismiss={onDismissProposal} />
        )}
        {(() => {
          // The gap between "sent" and the first streamed token: show the
          // clapperboard + dots. `thinking` (from the hook's authoring.thinking)
          // is the reliable signal; the streaming fallback covers the brief
          // moment a stream is open but no text has landed yet. Once real tokens
          // arrive we fall through to the streaming turn below.
          const isThinking = thinking || (streamingActive && !streamingText.trim());
          if (isThinking) {
            return (
              <div className="film-turn-ai">
                <div className="film-who">{one ? 'Assistant' : 'Director'}</div>
                <div className="film-thinking" role="status" aria-label={one ? 'The assistant is thinking' : 'Director is thinking'}>
                  <span className="film-thinking-cam"><IconClapper s={16} /></span>
                  <span className="film-thinking-dots" aria-hidden="true"><i /><i /><i /></span>
                </div>
              </div>
            );
          }
          if (streamingActive) {
            return (
              <div className="film-turn-ai">
                <div className="film-who">{one ? 'Assistant' : 'Director'}</div>
                <div className="film-flow">
                  <span className="film-stream-text">{streamingText}</span>
                  <span className="film-cursor">▍</span>
                </div>
              </div>
            );
          }
          return null;
        })()}
      </div>

      {editingBeat && (() => {
        const cast = [...(editingBeat.present || []), 'Narrator'];
        const lineFor = (who) => (editingBeat.lines || []).find(l => l.speaker === who);
        const active = editingBeat.activeSpeaker;
        const activeLine = active ? lineFor(active) : null;
        return (
        <div className="film-beatedit">
          <div className="film-beatedit-head">
            <span className="t">Editing shot {String(editingBeat.index).padStart(2, '0')}
              {editingBeat.targetSourceIndex != null && <> · line {editingBeat.lineNo}</>}</span>
            <button className="film-x" onClick={onCloseEdit} aria-label="Close" title="Close the shot editor">×</button>
          </div>

          {editingBeat.targetSourceIndex != null && (
            <p className="film-beatedit-hint film-beatedit-hint--line">This clip holds several lines. Changing this one
              splits the clip: each line becomes its own shot, and only this one is re-directed.</p>
          )}
          <label className="film-beatedit-label">Shot — what we see</label>
          <textarea
            className="film-beatedit-field"
            value={editingBeat.visual || ''}
            placeholder="Describe the shot: who's in frame, what they're doing, the setting…"
            onChange={(e) => onChangeEditVisual(e.target.value)}
          />

          <label className="film-beatedit-label">
            Voices — tap a name to add or edit their line
            <span className="film-beatedit-hint"> · green dot = has a line</span>
          </label>
          <div className="film-cast-chiprow">
            {cast.map((name) => {
              const has = !!(lineFor(name) && lineFor(name).text);
              const isNarrator = name === 'Narrator';
              return (
                <span key={name}
                  className={`film-cast-chip${active === name ? ' is-active' : ''}${has ? ' has-line' : ''}`}>
                  <button type="button" className="film-cast-chip-main"
                    onClick={() => onPickSpeaker(name)} title={`Add or edit ${name}'s line in this shot`}>
                    {has && <span className="film-cast-chip-dot" />}
                    {name}
                  </button>
                  {!isNarrator && (
                    <button type="button" className="film-cast-chip-x"
                      title={`Remove ${name} from this shot`}
                      onClick={(e) => { e.stopPropagation(); onRemovePresent(name); }}>×</button>
                  )}
                </span>
              );
            })}
          </div>

          {active && (
            <div className="film-line-box">
              <div className="film-line-who">{active}{active === 'Narrator' ? ' (voiceover)' : ''}</div>
              <textarea
                className="film-beatedit-field film-beatedit-field--vo"
                value={activeLine ? activeLine.text : ''}
                placeholder={active === 'Narrator'
                  ? 'Narration over this shot…'
                  : `${active}'s line in this shot… (clear it to make them silent)`}
                onChange={(e) => onChangeLine(e.target.value)}
                autoFocus
              />
            </div>
          )}

          <div className="film-beatedit-actions">
            <button
              className="film-btn film-btn--primary"
              disabled={regenBusy}
              onClick={onRegenerateFromEdit}
              title="Re-render this shot with your changes"
            >
              {regenBusy ? <span className="film-ctrl-spin" /> : null}
              {regenBusy ? 'Regenerating…' : 'Regenerate with changes'}
            </button>
            <button className="film-btn film-btn--ghost" onClick={onSaveEdit} title="Keep these changes without re-rendering yet">Save</button>
          </div>
        </div>
        );
      })()}

      {/* ONE funnel button, morphing across the render lifecycle (2026-08-26).
          Replaces the old competing "Review cast first" / "Make the film" pair:
          users clicked Make-the-film and waited on nothing. Now the single CTA
          runs the cast review first (plan phase); once the cast is ready it
          becomes the approve action — the SAME operation the storyboard's
          "Looks good — make the film" fires, so the two surfaces never disagree.
          Greyed states are un-clickable (the double-click fix), and the state is
          job-derived (castPhase) so a reload mid-render returns to the correct
          label rather than back to entry. Hidden once the film is done — the
          storyboard + Editor's Room own a finished film. */}
      {showBuildBar && castPhase !== 'done' && (() => {
        const CTA = ({
          idle:           { label: 'Review cast',         disabled: !!renderLocked, busy: false, onClick: onReviewCast,
                            tip: renderLocked || 'Plan the shots and draw the cast so you can check them before the film is made' },
          cast_rendering: { label: 'Reviewing the cast…', disabled: true,  busy: true,  onClick: null,
                            tip: 'Drawing your cast — no need to click again' },
          // PICTURE-FIRST (2026-12-07): the cast approved, the scenes are drawn next — the button says so
          cast_ready:     pictureFirst
                          ? { label: 'Draw the scenes',   disabled: false, busy: false, onClick: onApproveCast,
                              tip: 'Approve the cast and draw the scenes — this uses credits' }
                          : { label: 'Make the film',     disabled: false, busy: false, onClick: onApproveCast,
                              tip: 'Approve the cast and render the film — this uses credits' },
          // PICTURE-FIRST (2026-12-06): paused at the scenes — the same approve as the storyboard's button
          scenes_ready:   { label: 'Shoot the film',      disabled: false, busy: false, onClick: onApproveCast,
                            tip: 'Approve the scenes and shoot the film from these pictures' },
          // step 2: one scene's picture is being corrected — nothing can be shot meanwhile
          scenes_busy:    { label: 'Correcting a scene…', disabled: true,  busy: true,  onClick: null,
                            tip: 'One change at a time — the scenes are ready again in a moment' },
          film_rendering: { label: 'Making the film…',    disabled: true,  busy: true,  onClick: null,
                            tip: 'Your film is rendering — you can leave this page' },
          // A shot regenerate is NOT a cast build. Wear the live job label so the
          // locked button names the actual work ("Regenerating shot 5…").
          editing:        { label: busyLabel || 'Working…', disabled: true, busy: true, onClick: null,
                            tip: 'An edit is being applied to your film' },
        })[castPhase] || { label: 'Review cast', disabled: !!renderLocked, busy: false, onClick: onReviewCast,
                           tip: renderLocked || 'Plan the shots and draw the cast so you can check them before the film is made' };
        // Photoreal advert (owner 2026-10-19): people are described in words, so there is no cast
        // to check — the entry button makes the advert straight away (the parent passes "make").
        if (skipReview && (castPhase === 'idle' || !castPhase)) {
          CTA.label = 'Make the advert';
          CTA.tip = renderLocked || 'Make the advert — photoreal adverts describe people in words, so there are no faces to check first. This uses credits.';
        }
        if (skipReview && castPhase === 'film_rendering') CTA.label = 'Making the advert…';

        return scriptBarCollapsed ? (
          <button className="film-scriptbar-pill" onClick={() => setScriptBarCollapsed(false)} title="Show the make-the-film bar">
            <IconCheck s={12} /> Script ready
          </button>
        ) : (
          <div className="film-scriptbar">
            <span className="film-scriptbar-lbl"><IconCheck s={14} /> Script ready</span>
            <div className="film-scriptbar-actions">
              <button
                className="film-btn film-btn--primary film-funnel-cta"
                disabled={CTA.disabled}
                onClick={CTA.onClick || undefined}
                title={CTA.tip}
              >
                {CTA.busy && <span className="film-ctrl-spin" />}
                {CTA.label}
              </button>
              <button
                className="film-scriptbar-x"
                onClick={() => setScriptBarCollapsed(true)}
                aria-label="Collapse"
                title="Collapse"
              >
                ×
              </button>
            </div>
          </div>
        );
      })()}

      <div className="film-composer">
        {pendingAttachment && (
          <div className="film-attach-chip">
            <span className="film-attach-chip-ico">📄</span>
            <span className="film-attach-chip-name" title={pendingAttachment.filename}>{pendingAttachment.filename}</span>
            <button className="film-attach-chip-x" onClick={() => { setPendingAttachment(null); setAttachNotice(null); }}
              aria-label="Remove attachment" title="Remove">×</button>
          </div>
        )}
        {attachNotice && <div className="film-attach-notice">{attachNotice}</div>}
        {one && chips.length > 0 && !text && !thinking && !streamingActive && (
          /* ONE ASSISTANT: what you can ask for at this stage — nothing is asked until you click */
          <div className="film-one-chips">
            {chips.map(c => (
              <button key={c.label} type="button" className={`film-one-chip${c.door ? ' is-door' : ''}`}
                      onClick={c.run} title={c.tip}>{c.label}</button>
            ))}
          </div>
        )}
        {aboutScript && (
          <div className="film-one-about">
            <span>About the script</span>
            <button type="button" onClick={() => onSetChatMode('auto')} aria-label="Back to the film"
                    title="Back to the film — the script stays as it is">×</button>
          </div>
        )}
        {showAbout && (
          <div className="film-one-about">
            <span>About scene {pad2(aboutScene)}</span>
            <button type="button" onClick={onClearAboutScene} aria-label={`Take "About scene ${pad2(aboutScene)}" off`}
                    title="Take this off — your next message is about the whole film. What was said about this scene stays in the chat.">×</button>
          </div>
        )}
        <div className="film-inputwrap">
          <AttachButton
            upload={filmUploadAttachment}
            onDone={onAttachmentReady}
            disabled={!!pendingAttachment}
            title="Attach a script (PDF, Word, or text)"
          />
          <textarea
            ref={taRef}
            value={text}
            onChange={(e) => { setText(e.target.value); grow(e.target.value ? e.target : taRef.current); }}
            onKeyDown={onKeyDown}
            placeholder={one ? (aboutScript ? 'Say what to change in the script…'
                                : showAbout ? `Ask about scene ${pad2(aboutScene)}, or say what to change in it…`
                                : 'Ask, or say what to change…')
              : isEditing
              ? "Tell the editor what to change — a beat, a line, a whole sequence…"
              : isAd ? "Tell me what to change — a line, the hook, the ending…"
              : "Write the next beat, or push back on the last one…"}
          />
          <button className="film-send" onClick={send} aria-label="Send" title="Send (Enter) — Shift+Enter for a new line">
            <IconSend s={17} />
          </button>
        </div>
      </div>
    </div>
  );
}