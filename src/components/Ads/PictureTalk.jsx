// src/components/Ads/PictureTalk.jsx
// From a picture: the user's own pictures, how to use them, then Plan the scenes (contract
// section 3). Pictures of the product, the logo, a place or the brand's look; never photos of
// people: people in a photo are repainted painterly so the video model can use it, and we say
// so up front (owner, 13 Dec). Each picture is checked on the server; the advert is polled every
// second meanwhile (useAd). "How should we use it?" has no field of its own on the server: each
// choice asks the assistant, which answers with a plan to apply.
// Pictures from the chat's (+) are listed here too (attach contract, 16 Dec): each picture shows
// its role in a menu to change it (Product, Place, Logo, Brand look, Idea). Only product, logo,
// place and brand pictures count towards the 12; ideas have no limit.
// Once the chat has written a script, it shows here too, with Edit to change it by hand
// (ScriptPaper, 17 Dec). Plan the scenes waits while the edit isn't saved.

import React, { useRef, useState } from 'react';
import { adsCheckUpload, adsDeleteUpload, adsError, adsUpload } from './adsApi';
import { RolePick, ROLE_WORD } from './AttachParts';
import PlanFoot from './PlanFoot';
import ScriptPaper from './ScriptPaper';
import { ScriptLine } from './IdeaScript';
import { filmingBegun } from './adsStages';

const ROLES = [
  { key: 'product', label: 'Product' },
  { key: 'logo', label: 'Logo' },
  { key: 'place', label: 'Place' },
  { key: 'brand', label: 'Brand look' },
];
const COUNTED = ['product', 'logo', 'place', 'brand'];   // the 12; ideas (reference) and pictures still being looked at don't count
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PICTURES = 12;
const STATUS = {
  checking: { label: 'Checking…', tone: 'sun' },
  ready: { label: 'Ready', tone: 'aqua' },
  painted: { label: 'Painted', tone: 'sun' },
  refused: { label: 'Can’t be used', tone: 'warn' },
  failed: { label: 'Not checked', tone: 'warn' },
};
export const USES = [
  { key: 'alive', label: 'Bring it to life', text: 'One shot, starting on your photo.',
    ask: 'Bring my photo to life: one shot, with my photo as the first frame so the label stays exact.' },
  { key: 'around', label: 'Scenes around it', text: 'A few drawn scenes, ending on your photo.',
    ask: 'Put my product in a few scenes you draw for me, then end on my photo.' },
  { key: 'label', label: 'Your photo as the label shot', text: 'The scenes first, your photo last and exact.',
    ask: 'Plan the scenes first, and end on my photo, exact, as the label shot.' },
];

function Upload({ ad, up, setAd, onRemove, onCheck }) {
  const [asking, setAsking] = useState(false);
  const st = STATUS[up.status] || STATUS.checking;
  return (
    <div className={`ads-tk-up is-${up.status}`}>
      <div className="ads-tk-upth">
        {up.small_url || up.url ? <img src={up.small_url || up.url} alt="" /> : null}
        {up.status === 'checking' && <span className="ads-tk-spin" aria-hidden="true" />}
      </div>
      <div className="ads-tk-upb">
        <b title={up.name}>{up.name}</b>
        {up.status === 'ready' || up.status === 'painted' ? (
          <span className="ads-line ads-tk-uprole">
            <span className={`ads-tag tone-${st.tone}`}>{st.label}</span>
            <RolePick ad={ad} up={up} setAd={setAd} compact />
          </span>
        ) : <span className={`ads-tag tone-${st.tone}`}>{st.label} · {ROLE_WORD[up.role] || up.role}</span>}
        {up.note && <small>{up.note}</small>}
        {up.words && up.words.length > 0 && <small className="ads-dim">Words we read: {up.words.join(' · ')}</small>}
        {asking ? (
          <div className="ads-line">
            <button type="button" className="ads-button is-sm" onClick={() => { setAsking(false); onRemove(up); }}>Remove</button>
            <button type="button" className="ads-link" onClick={() => setAsking(false)}>Keep</button>
          </div>
        ) : (
          <div className="ads-line">
            {(up.status === 'failed' || up.status === 'refused') && (
              <button type="button" className="ads-link" onClick={() => onCheck(up)}>Check again</button>
            )}
            <button type="button" className="ads-link" onClick={() => setAsking(true)}>Remove</button>
          </div>
        )}
      </div>
    </div>
  );
}

// The script the chat wrote, styled, with Edit (hidden once filming has begun: the server says locked then).
function PictureScript({ ad, setAd, onDirty }) {
  const [editing, setEditing] = useState(false);
  const locked = filmingBegun(ad);
  return (
    <div className="ads-tk-box ads-tk-script">
      <div className="ads-line ads-tk-head">
        <h2>The script</h2>
        {!editing && !locked && <button type="button" className="ads-button is-sm" onClick={() => setEditing(true)}>Edit</button>}
      </div>
      {editing && !locked ? (
        <ScriptPaper ad={ad} setAd={setAd} onDirty={onDirty} onSaved={() => setEditing(false)}
                     onCancel={() => { setEditing(false); onDirty(false); }} />
      ) : (
        <>
          <div className="ads-id-script" aria-label="The script">
            {ad.script.split('\n').map((l, i) => <ScriptLine line={l} key={i} />)}
          </div>
          {!locked && <small className="ads-dim">Edit it yourself, or ask the assistant: it offers each change as a card.</small>}
        </>
      )}
    </div>
  );
}

export default function PictureTalk({ ad, setAd, chat, onTold }) {
  const [dirty, setDirty] = useState(false);
  const [mine, setMine] = useState(false);
  const [role, setRole] = useState('product');
  const [sending, setSending] = useState([]);   // files on their way: { key, name }
  const [error, setError] = useState(null);
  const file = useRef(null);
  const uploads = ad.uploads || [];
  const room = MAX_PICTURES - uploads.filter((u) => COUNTED.includes(u.role)).length - sending.length;

  const add = async (files) => {
    setError(null);
    const list = Array.from(files || []);
    if (!list.length) return;
    const problems = [];
    const ok = list.filter((f) => {
      if (!TYPES.includes(f.type)) { problems.push(`${f.name}: use a PNG, JPEG or WebP.`); return false; }
      if (f.size > MAX_BYTES) { problems.push(`${f.name}: bigger than 10 MB.`); return false; }
      return true;
    });
    const go = ok.slice(0, Math.max(0, room));
    if (ok.length > go.length) problems.push(`An advert takes ${MAX_PICTURES} pictures at most.`);
    for (const f of go) {
      const key = `${f.name}-${Math.random()}`;
      setSending((s) => [...s, { key, name: f.name }]);
      try {
        const r = await adsUpload(ad.id, f, role);   // one at a time, so the advert we keep is the newest
        if (r && r.ad) setAd(r.ad);
      } catch (e) {
        problems.push(`${f.name}: ${adsError(e, 'it couldn’t be added.')}`);
      } finally {
        setSending((s) => s.filter((x) => x.key !== key));
      }
    }
    if (file.current) file.current.value = '';
    if (problems.length) setError(problems.join(' '));
  };
  const run = async (call) => {
    setError(null);
    try { const r = await call(); if (r && r.ad) setAd(r.ad); }
    catch (e) { setError(adsError(e)); }
  };

  return (
    <div className="ads-tk">
      <div className="ads-tk-box">
        <h2>Your pictures</h2>
        <p className="ads-tk-lead">Product, logo, a place or your look. People in photos are made painterly.</p>
        <label className="ads-tk-check">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
          <span>These pictures are ours to use.</span>
        </label>
        <div className="ads-tk-roles" role="radiogroup" aria-label="What the next picture is">
          {ROLES.map((r) => (
            <button key={r.key} type="button" role="radio" aria-checked={role === r.key}
                    className={role === r.key ? 'is-on' : ''} onClick={() => setRole(r.key)}>{r.label}</button>
          ))}
        </div>
        <div className="ads-tk-ups">
          {uploads.map((up) => (
            <Upload key={up.id} ad={ad} up={up} setAd={setAd}
                    onRemove={(u) => run(() => adsDeleteUpload(ad.id, u.id))}
                    onCheck={(u) => run(() => adsCheckUpload(ad.id, u.id))} />
          ))}
          {sending.map((s) => (
            <div key={s.key} className="ads-tk-up is-checking">
              <div className="ads-tk-upth"><span className="ads-tk-spin" aria-hidden="true" /></div>
              <div className="ads-tk-upb"><b>{s.name}</b><span className="ads-tag">Uploading…</span></div>
            </div>
          ))}
          {room > 0 && (
            <button type="button" className="ads-tk-add" disabled={!mine} onClick={() => file.current && file.current.click()}
                    title={mine ? undefined : 'Tick that the pictures are yours first'}>
              <i aria-hidden="true">+</i>
              <span>Add a {ROLE_WORD[role]}</span>
              <small>{mine ? 'PNG, JPEG or WebP, 10 MB at most' : 'Tick that they’re yours first'}</small>
            </button>
          )}
        </div>
        <input ref={file} type="file" accept={TYPES.join(',')} multiple hidden data-testid="ads-tk-file"
               onChange={(e) => add(e.target.files)} />
        {error && <div className="ads-alert" role="alert">{error}</div>}
      </div>

      <div className="ads-tk-box">
        <h2>How should we use it?</h2>
        <p className="ads-tk-lead">Pick one. Change it in the chat any time.</p>
        <div className="ads-tk-uses">
          {USES.map((u) => (
            <button key={u.key} type="button" className="ads-tk-use" disabled={chat.streaming} onClick={() => chat.send(u.ask)}>
              <b>{u.label}</b><span>{u.text}</span>
            </button>
          ))}
        </div>
      </div>

      {ad.script && <PictureScript ad={ad} setAd={setAd} onDirty={setDirty} />}

      <PlanFoot ad={ad} setAd={setAd} onTold={onTold} blocked={dirty ? 'Save your script first, then plan the scenes.' : null} />
    </div>
  );
}
