// src/components/Ads/WordsList.jsx
// The assistant's "Words" tab (contract section 6): every word the advert shows, and where it
// lives. Big, short words hold in the moving film; small print stays exact in a label shot, a
// screen shot or on the end card. A word is changed by its stable key (backend question 2). If
// small print is put in the film, the server refuses (422) and its sentence shows on the word.

import React, { useState } from 'react';
import { adsAddWord, adsPatchWord } from './adsApi';
import { filmingBegun } from './adsStages';
import useAdChange from './useAdChange';

export const PLACES = [
  { key: 'holds', label: 'Holds in the film', tone: 'aqua', text: 'Big, short words, moving with the film.' },
  { key: 'label_shot', label: 'Label shot', tone: 'sun', text: 'A still close-up that keeps small print exact.' },
  { key: 'screen_shot', label: 'Screen shot', tone: 'ultra', text: 'Words on a phone or screen, kept exact.' },
  { key: 'end_card', label: 'End card', tone: 'tang', text: 'Drawn exactly on the last card.' },
];
const placeOf = (key) => PLACES.find((p) => p.key === key) || PLACES[0];
const FROM = { photo: 'From your photo', script: 'From the script', chat: 'From the chat', brief: 'From the brief' };
export function scenesSay(scenes) {
  const s = (scenes || []).filter(Boolean);
  if (!s.length) return '';
  if (s.length === 1) return `Scene ${s[0]}`;
  return `Scenes ${s.slice(0, -1).join(', ')} and ${s[s.length - 1]}`;
}

function Word({ w, index, ad, change, locked }) {
  const [choosing, setChoosing] = useState(false);
  const key = w.key != null ? w.key : String(index);   // a server from before step 7c has no keys
  const place = placeOf(w.where);
  const busy = change.busy === key;
  const move = async (where) => {
    setChoosing(false);
    if (where !== w.where) await change.run(key, () => adsPatchWord(ad.id, key, where));
  };
  const info = [FROM[w.from], scenesSay(w.scenes)].filter(Boolean).join(' · ');
  return (
    <div className={`ads-wd-word tone-${place.tone}${busy ? ' is-busy' : ''}`}>
      <div className="ads-wd-t">
        <b>{w.text}</b>
        {w.note && <small>{w.note}</small>}
        {info && <small className="ads-dim">{info}</small>}
      </div>
      <button type="button" className={`ads-wd-place tone-${place.tone}`} disabled={locked || busy} aria-expanded={choosing}
              aria-label={`${w.text}: ${place.label}. Change where it lives`} onClick={() => setChoosing((c) => !c)}>
        {busy ? 'Moving…' : place.label}
      </button>
      {choosing && (
        <div className="ads-wd-choose" role="radiogroup" aria-label={`Where ${w.text} lives`}>
          {PLACES.map((p) => (
            <button key={p.key} type="button" role="radio" aria-checked={p.key === w.where} className={`tone-${p.tone}${p.key === w.where ? ' is-on' : ''}`}
                    onClick={() => move(p.key)}>
              <b>{p.label}</b><span>{p.text}</span>
            </button>
          ))}
        </div>
      )}
      {change.notes[key] && <div className="ads-wd-nope" role="alert">{change.notes[key]}</div>}
    </div>
  );
}

function AddWord({ ad, change, onDone }) {
  const [text, setText] = useState('');
  const [where, setWhere] = useState('end_card');
  const add = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (await change.run('add', () => adsAddWord(ad.id, text.trim(), where))) onDone();
  };
  return (
    <form className="ads-wd-add" onSubmit={add}>
      <label className="ads-ws-f"><span>The words</span>
        <input className="ads-ws-input" value={text} maxLength={120} autoFocus onChange={(e) => setText(e.target.value)} placeholder="e.g. Free delivery this week" /></label>
      <label className="ads-ws-f"><span>Where they live</span>
        <select className="ads-ws-input" value={where} onChange={(e) => setWhere(e.target.value)}>
          {PLACES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select></label>
      <div className="ads-line">
        <button type="submit" className="ads-button is-go is-sm" disabled={!text.trim() || change.busy === 'add'}>
          {change.busy === 'add' ? 'Adding…' : 'Add the words'}
        </button>
        <button type="button" className="ads-link" onClick={onDone}>Cancel</button>
      </div>
      {change.notes.add && <div className="ads-wd-nope" role="alert">{change.notes.add}</div>}
    </form>
  );
}

export default function WordsList({ ad, setAd }) {
  const change = useAdChange(setAd);
  const [adding, setAdding] = useState(false);
  const locked = filmingBegun(ad);
  const words = ad.words || [];
  return (
    <div className="ads-wd">
      {locked
        ? <div className="ads-note" role="status">The words are fixed once filming has begun.</div>
        : <p className="ads-as-lead">Where each word lives. Tap a place to change it.</p>}
      {words.length === 0 && !adding && (
        <div className="ads-as-hello">No words yet. Brand names, offers and small print appear here from your pictures, the script and the chat.</div>
      )}
      {words.map((w, i) => <Word key={w.key || i} w={w} index={i} ad={ad} change={change} locked={locked} />)}
      {!locked && (adding
        ? <AddWord ad={ad} change={change} onDone={() => setAdding(false)} />
        : <button type="button" className="ads-button is-sm ads-ws-addbtn" onClick={() => setAdding(true)}>Add words</button>)}
    </div>
  );
}
