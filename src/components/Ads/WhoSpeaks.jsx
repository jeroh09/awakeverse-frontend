// src/components/Ads/WhoSpeaks.jsx
// The assistant's "Who speaks" tab (contract section 6): how many people are shown, then everyone
// in the advert: how each is seen, how they look and sound (in words: there are no voice samples),
// and their lines. The narrator is heard, never seen, and has a row of their own. Everything comes
// from the script; the user's choices are laid on top and kept through every new script.
// Someone with lines can't be removed here: their lines are in the script.
// A person seen in full gets a cast picture of their own once a scene with them is drawn
// (ad.cast_pictures, 17 Dec): it takes the face's place, read only. current: false means it will be
// drawn again at the next draw (their description or the look changed).

import React, { useEffect, useRef, useState } from 'react';
import { adsAddCast, adsDeleteCast, adsPatchCast, adsSetPeople } from './adsApi';
import { filmingBegun } from './adsStages';
import useAdChange from './useAdChange';

export const SEEN = [
  { key: 'full', label: 'Full' },
  { key: 'behind', label: 'From behind' },
  { key: 'hands', label: 'Hands only' },
  { key: 'not_seen', label: 'Not seen' },
];
export const PEOPLE = [
  { key: 'none', label: 'No people' },
  { key: 'hands', label: 'Hands only' },
  { key: 'behind', label: 'From behind' },
  { key: 'full', label: 'Full people' },
];
const TONES = ['pink', 'ultra', 'sun', 'tang'];
const FACE = {
  full: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7" r="4" /><path d="M4 22c0-5 4-8 8-8s8 3 8 8z" /></svg>,
  behind: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a5 5 0 0 1 5 5c0 1-.3 2-.8 2.8C14.9 11 9.1 11 7.8 9.8 7.3 9 7 8 7 7a5 5 0 0 1 5-5z" /><path d="M4 22c0-5 4-8 8-8s8 3 8 8z" /></svg>,
  hands: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 22v-6L4 11a2 2 0 0 1 3-2.5l1 1V4a1.5 1.5 0 0 1 3 0v5h1V3a1.5 1.5 0 0 1 3 0v6h1V5a1.5 1.5 0 0 1 3 0v9c0 4-3 8-7 8z" /></svg>,
  not_seen: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" /></svg>,
};
const Wave = () => (
  <svg viewBox="0 0 46 16" className="ads-ws-wave" aria-hidden="true">
    <path d="M1 8q3-7 6 0t6 0 6 0 6 0 6 0 6 0 6 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

// A line of text that becomes a field when "Change" is pressed; saves on leaving it or Enter.
function Editable({ label, value, empty, onSave, disabled, warn = false, maxLength = 200 }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value || '');
  const field = useRef(null);
  useEffect(() => { if (!editing) setDraft(value || ''); }, [value, editing]);
  useEffect(() => { if (editing && field.current) field.current.focus(); }, [editing]);
  const done = (save) => {
    setEditing(false);
    const next = draft.trim();
    if (save && next !== (value || '').trim()) onSave(next);
  };
  if (editing) {
    return (
      <input ref={field} className="ads-ws-input" aria-label={label} value={draft} maxLength={maxLength}
             onChange={(e) => setDraft(e.target.value)} onBlur={() => done(true)}
             onKeyDown={(e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); }} />
    );
  }
  return (
    <span className={`ads-ws-text${!value && warn ? ' is-warn' : ''}`}>
      <span>{value || empty}</span>
      {!disabled && <button type="button" className="ads-link" onClick={() => setEditing(true)} aria-label={`Change ${label.toLowerCase()}`}>Change</button>}
    </span>
  );
}

function Person({ p, tone, ad, change, locked }) {
  const [asking, setAsking] = useState(false);
  const busy = change.busy === p.key;
  const save = (body) => change.run(p.key, () => adsPatchCast(ad.id, p.key, body));
  const narrator = p.role === 'narrator';
  const speaks = (p.lines || []).length > 0;
  const pic = narrator ? null : (ad.cast_pictures || []).find((c) => c.key === p.key && (c.small_url || c.url));
  return (
    <div className={`ads-ws-who tone-${tone}${narrator ? ' is-narrator' : ''}${busy ? ' is-busy' : ''}`}>
      {pic ? (
        <span className={`ads-ws-face is-pic${pic.current === false ? ' is-old' : ''}`}
              title={pic.current === false ? `${p.name}’s picture will be drawn again` : `${p.name}’s cast picture`}>
          <img src={pic.small_url || pic.url} alt={`${p.name}’s cast picture`} />
          {pic.current === false && <small>Will be drawn again</small>}
        </span>
      ) : <span className="ads-ws-face">{FACE[narrator ? 'not_seen' : p.seen_as] || FACE.full}</span>}
      <div className="ads-ws-body">
        <div className="ads-ws-name">
          {p.added && !narrator && !locked
            ? <Editable label="Name" value={p.name} empty="No name" onSave={(name) => name && save({ name })} maxLength={60} />
            : <b>{p.name}</b>}
          {narrator && <span className="ads-tag">Narrator · heard, not seen</span>}
          {p.kept_24h && <span className="ads-tag tone-aqua" title="Faces seen in full are kept the same for 24 hours after shooting">Kept 24 h</span>}
          {p.lip_sync && <span className="ads-tag" title="Seen in full while speaking, so the lips move with the line">Lip-synced</span>}
        </div>
        {!narrator && (
          <Editable label="Look" value={p.look} empty="No look given yet" disabled={locked} onSave={(look) => save({ look })} />
        )}
        <div className="ads-ws-voice">
          <Wave />
          <Editable label="Voice" value={p.voice} empty={speaks ? 'No voice yet. Describe it in words.' : 'No voice given'}
                    warn={speaks} disabled={locked} onSave={(voice) => save({ voice })} />
        </div>
        {!narrator && (
          <div className="ads-ws-seen" role="radiogroup" aria-label={`How ${p.name} is seen`}>
            {SEEN.map((s) => (
              <button key={s.key} type="button" role="radio" aria-checked={p.seen_as === s.key} disabled={locked || busy}
                      className={p.seen_as === s.key ? 'is-on' : ''} onClick={() => p.seen_as !== s.key && save({ seen_as: s.key })}>
                {s.label}
              </button>
            ))}
          </div>
        )}
        {speaks ? (
          <div className="ads-ws-lines">
            {p.lines.map((l, i) => <div key={i}><span>Scene {l.scene}</span>“{l.text}”</div>)}
          </div>
        ) : <small className="ads-dim">No lines</small>}
        {!locked && !speaks && (asking ? (
          <div className="ads-line">
            <span className="ads-dim">Remove {p.name}?</span>
            <button type="button" className="ads-button is-sm" onClick={() => { setAsking(false); change.run(p.key, () => adsDeleteCast(ad.id, p.key)); }}>Remove</button>
            <button type="button" className="ads-link" onClick={() => setAsking(false)}>Keep</button>
          </div>
        ) : <button type="button" className="ads-link ads-ws-remove" onClick={() => setAsking(true)}>Remove</button>)}
        {change.notes[p.key] && <div className="ads-ws-note" role="alert">{change.notes[p.key]}</div>}
      </div>
    </div>
  );
}

function AddPerson({ ad, change, hasNarrator, onDone }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('character');
  const [look, setLook] = useState('');
  const [voice, setVoice] = useState('');
  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const ok = await change.run('add', () => adsAddCast(ad.id, {
      name: name.trim(), role, ...(look.trim() && role !== 'narrator' ? { look: look.trim() } : {}), ...(voice.trim() ? { voice: voice.trim() } : {}),
    }));
    if (ok) onDone();
  };
  return (
    <form className="ads-ws-add" onSubmit={add}>
      <label className="ads-ws-f"><span>Name</span>
        <input className="ads-ws-input" value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} placeholder="e.g. Shop assistant" /></label>
      {!hasNarrator && (
        <label className="ads-ws-f"><span>Who they are</span>
          <select className="ads-ws-input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="character">Someone in the advert</option>
            <option value="narrator">The narrator (heard, not seen)</option>
          </select></label>
      )}
      {role !== 'narrator' && (
        <label className="ads-ws-f"><span>How they look</span>
          <input className="ads-ws-input" value={look} maxLength={200} onChange={(e) => setLook(e.target.value)} placeholder="e.g. Oatmeal knit sleeves" /></label>
      )}
      <label className="ads-ws-f"><span>How they sound</span>
        <input className="ads-ws-input" value={voice} maxLength={200} onChange={(e) => setVoice(e.target.value)} placeholder="e.g. Soft woman, 20s, Irish accent" /></label>
      <div className="ads-line">
        <button type="submit" className="ads-button is-go is-sm" disabled={!name.trim() || change.busy === 'add'}>
          {change.busy === 'add' ? 'Adding…' : 'Add them'}
        </button>
        <button type="button" className="ads-link" onClick={onDone}>Cancel</button>
      </div>
      {change.notes.add && <div className="ads-ws-note" role="alert">{change.notes.add}</div>}
    </form>
  );
}

export default function WhoSpeaks({ ad, setAd }) {
  const change = useAdChange(setAd);
  const [adding, setAdding] = useState(false);
  const locked = filmingBegun(ad);
  const cast = ad.cast || [];
  const characters = cast.filter((p) => p.role !== 'narrator');
  const narrators = cast.filter((p) => p.role === 'narrator');
  const someoneFull = characters.some((p) => p.seen_as === 'full');
  return (
    <div className="ads-ws">
      {locked && <div className="ads-note" role="status">Who speaks is fixed once shooting has begun.</div>}
      <div className="ads-ws-people">
        <span className="ads-ws-label">People in this advert</span>
        <div className="ads-ws-seg" role="radiogroup" aria-label="People in this advert">
          {PEOPLE.map((m) => (
            <button key={m.key} type="button" role="radio" aria-checked={ad.people === m.key} disabled={locked || change.busy === 'people'}
                    className={ad.people === m.key ? 'is-on' : ''}
                    onClick={() => ad.people !== m.key && change.run('people', () => adsSetPeople(ad.id, m.key))}>{m.label}</button>
          ))}
        </div>
        {change.notes.people && <div className="ads-ws-note" role="alert">{change.notes.people}</div>}
        {someoneFull && (
          <div className="ads-ws-kept">
            {ad.people_kept_until
              ? `Faces are kept the same until ${new Date(ad.people_kept_until).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}. A new take after that brings new faces.`
              : 'People seen in full are kept the same for 24 hours after shooting. A new take after that brings new faces.'}
          </div>
        )}
      </div>
      {cast.length === 0 && !adding && (
        <div className="ads-as-hello">Nobody yet. Speakers from the script appear here.</div>
      )}
      {characters.map((p, i) => <Person key={p.key} p={p} tone={TONES[i % TONES.length]} ad={ad} change={change} locked={locked} />)}
      {narrators.map((p) => <Person key={p.key} p={p} tone="aqua" ad={ad} change={change} locked={locked} />)}
      {!locked && (adding
        ? <AddPerson ad={ad} change={change} hasNarrator={narrators.length > 0} onDone={() => setAdding(false)} />
        : <button type="button" className="ads-button is-sm ads-ws-addbtn" onClick={() => setAdding(true)}>Add someone</button>)}
      <p className="ads-ws-foot">Voices are made from these words, never recordings.</p>
    </div>
  );
}
