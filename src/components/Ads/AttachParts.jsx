// src/components/Ads/AttachParts.jsx
// The chat's (+) button (attach contract, 16 Dec): pictures and documents for the assistant, in
// all three doors. Each file is uploaded as soon as it is chosen (pasted or dropped too) and shown
// as a chip above the message box; the message goes with the chips' ids once every chip is ready.
//
// - Pictures (PNG, JPEG, WebP) go to POST …/uploads with no role and from=chat: Gemini looks at
//   each one and says what it is (product, place, logo, or an idea). The user can change that
//   with the menu on the picture. Pictures need the "mine to use" tick, shown once, on the first.
// - Documents (PDF, Word, text, Markdown, RTF, CSV, OpenDocument, Pages) go to POST …/attachments
//   and are read in the background. Code and data files are refused here before they go.
// - The advert is polled every second while a chip is checking (useAd). A chip that failed has
//   Check again; a refused one says why and can only be removed. Removing a chip deletes the file
//   from the advert.
//
// Also here: the role menu (used by the picture door too), what a sent message carried (under the
// user's bubble), and "Use as my script" for a read document in the story door.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  adsAttach, adsCheckAttachment, adsCheckUpload, adsDeleteAttachment, adsDeleteUpload, adsError,
  adsGetAttachment, adsPatchUpload, adsSaveScript, adsUpload,
} from './adsApi';
import { filmingBegun } from './adsStages';
import { MAX_ATTACHED } from './useAdChat';

export const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const PICTURE_EXT = ['png', 'jpg', 'jpeg', 'webp'];
export const DOC_EXT = ['pdf', 'docx', 'doc', 'odt', 'pages', 'rtf', 'txt', 'md', 'markdown', 'csv', 'tsv'];
export const ATTACH_ACCEPT = [...PICTURE_TYPES, ...DOC_EXT.map((x) => `.${x}`)].join(',');
const PICTURE_BYTES = 10 * 1024 * 1024;
const DOC_BYTES = 10 * 1024 * 1024;

const extOf = (name) => { const m = /\.([A-Za-z0-9]+)$/.exec(String(name || '')); return m ? m[1].toLowerCase() : ''; };
// What a chosen file is, by its type before it is sent: 'picture', 'document', or a reason it can't go.
export function kindOfFile(file) {
  if (!file) return { refused: 'That file can’t be attached.' };
  const ext = extOf(file.name);
  if (PICTURE_TYPES.includes(file.type) || PICTURE_EXT.includes(ext)) {
    return file.size > PICTURE_BYTES ? { refused: 'it’s bigger than 10 MB.' } : { kind: 'picture' };
  }
  if (DOC_EXT.includes(ext)) return file.size > DOC_BYTES ? { refused: 'it’s bigger than 10 MB.' } : { kind: 'document' };
  if (/^image\//.test(file.type)) return { refused: 'use a PNG, JPEG or WebP picture.' };
  return { refused: 'only documents (PDF, Word, text, Markdown, RTF, CSV, OpenDocument, Pages) and pictures can be attached.' };
}

// ── a picture's role ──
export const ROLE_CHOICES = [
  { key: 'product', label: 'Product' },
  { key: 'place', label: 'Place' },
  { key: 'logo', label: 'Logo' },
  { key: 'brand', label: 'Brand look' },
  { key: 'reference', label: 'Idea' },
];
export const ROLE_WORD = { product: 'product', logo: 'logo', place: 'place', brand: 'brand look', reference: 'idea', auto: 'looking…' };
const LOCKED_ROLES = ['logo', 'reference'];   // once filming has begun (contract section 6)

// A small menu with the picture's role. Changing it answers 200 { ad } (at once) or 202 { ad }
// (checked again first: the picture shows Checking… and the advert is polled).
export function RolePick({ ad, up, setAd, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  if (!up) return null;
  if (up.role === 'auto' || up.status === 'checking') {
    return <span className="ads-tag tone-sun ads-role-wait">{up.role === 'auto' ? 'Looking…' : `${ROLE_WORD[up.role] || up.role} · checking`}</span>;
  }
  if (up.status === 'refused' || up.status === 'failed') return <span className="ads-tag">{ROLE_WORD[up.role] || up.role}</span>;
  const locked = filmingBegun(ad);
  const choices = ROLE_CHOICES.filter((c) => !locked || LOCKED_ROLES.includes(c.key) || c.key === up.role);
  const change = async (role) => {
    if (role === up.role) return;
    setBusy(true); setNote(null);
    try {
      const r = await adsPatchUpload(ad.id, up.id, role);
      if (r && r.ad) setAd(r.ad);
    } catch (e) {
      if (live.current) setNote(adsError(e, 'That couldn’t be changed. Please try again.'));
    } finally {
      if (live.current) setBusy(false);
    }
  };
  return (
    <span className={`ads-role${compact ? ' is-compact' : ''}`}>
      <select value={up.role} disabled={busy} aria-label={`What ${up.name || 'this picture'} is`}
              onChange={(e) => change(e.target.value)}>
        {choices.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
      </select>
      {note && <small className="ads-role-note" role="alert">{note}</small>}
    </span>
  );
}

// ── "Use as my script" (story door): the document's whole text becomes the script ──
export function UseAsScript({ ad, setAd, aid, name }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  if (!ad || ad.door !== 'story' || filmingBegun(ad)) return null;
  const go = async () => {
    setAsking(false); setBusy(true); setNote(null);
    try {
      const r = await adsGetAttachment(ad.id, aid);
      const text = (r && r.text) || '';
      if (!text.trim()) { setNote('There are no words in this document to use.'); return; }
      const saved = await adsSaveScript(ad.id, text);
      if (saved && saved.ad) setAd(saved.ad);
      setNote('Now your script.');
    } catch (e) {
      setNote(adsError(e, 'That document couldn’t be used as the script. Please try again.'));
    } finally {
      setBusy(false);
    }
  };
  const start = () => ((ad.script || '').trim() ? setAsking(true) : go());
  return (
    <span className="ads-at-use">
      {asking ? (
        <>
          <span>Replace your script with {name || 'this document'}?</span>
          <button type="button" className="ads-link" onClick={go}>Replace</button>
          <button type="button" className="ads-link" onClick={() => setAsking(false)}>Keep mine</button>
        </>
      ) : (
        <button type="button" className="ads-link" onClick={start} disabled={busy}>{busy ? 'Using it…' : 'Use as my script'}</button>
      )}
      {note && <small role="status">{note}</small>}
    </span>
  );
}

// ── the composer's chips ──
let chipN = 0;
// A picture shows at once, from the file itself, until the server's small copy comes.
const previewOf = (f) => { try { return typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(f) : null; } catch (_) { return null; } };
const unpreview = (c) => { try { if (c && c.preview && URL.revokeObjectURL) URL.revokeObjectURL(c.preview); } catch (_) { /* gone */ } };
const codeOf = (e) => e && e.response && e.response.data && e.response.data.code;
const DOC_SAYS = { pdf: 'PDF', docx: 'Word', doc: 'Word', odt: 'OpenDocument', pages: 'Pages', rtf: 'RTF', txt: 'Text', text: 'Text', md: 'Markdown', markdown: 'Markdown', csv: 'CSV', tsv: 'TSV' };

// The chips of one message being written, and what they are on the server. chip:
// { key, type: 'picture'|'document', name, file, id?, obj?, phase: 'held'|'uploading'|'up'|'error', error? }
// held = a picture waiting for the "mine to use" tick.
export function useAttach(ad, setAd) {
  const [chips, setChips] = useState([]);
  const [ticked, setTicked] = useState(false);
  const [problem, setProblem] = useState(null);
  const queue = useRef(Promise.resolve());
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  const adRef = useRef(ad);
  adRef.current = ad;
  const chipsRef = useRef(chips);
  chipsRef.current = chips;
  const id = ad && ad.id;
  // The tick is asked once: on the first picture (one already sent from the chat counts).
  const rights = ticked || ((ad && ad.uploads) || []).some((u) => u.from === 'chat');
  const rightsRef = useRef(rights);
  rightsRef.current = rights;

  const patch = (key, change) => setChips((list) => list.map((c) => (c.key === key ? { ...c, ...change } : c)));
  // One file at a time, so the advert kept is always the newest.
  const upload = useCallback((chip) => {
    queue.current = queue.current.then(async () => {
      if (!live.current) return;
      patch(chip.key, { phase: 'uploading', error: null });
      try {
        const r = chip.type === 'picture' ? await adsUpload(id, chip.file, undefined, { from: 'chat' }) : await adsAttach(id, chip.file);
        if (!live.current) return;
        if (r && r.ad) setAd(r.ad);
        const obj = chip.type === 'picture' ? r && r.upload : r && r.attachment;
        patch(chip.key, { phase: 'up', id: obj && obj.id, obj });
      } catch (e) {
        if (!live.current) return;
        if (chip.type === 'document' && codeOf(e) === 'is_picture') {   // the server says it's a picture: send it as one
          if (rightsRef.current) { patch(chip.key, { type: 'picture' }); upload({ ...chip, type: 'picture' }); }
          else patch(chip.key, { type: 'picture', phase: 'held' });
          return;
        }
        patch(chip.key, { phase: 'error', error: adsError(e, 'It couldn’t be added.') });
      }
    });
    return queue.current;
  }, [id, setAd]);

  const add = useCallback((files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    const problems = [];
    const fresh = [];
    let room = MAX_ATTACHED - chips.length;
    list.forEach((f) => {
      const k = kindOfFile(f);
      if (k.refused) { problems.push(`${f.name || 'That file'}: ${k.refused}`); return; }
      if (room <= 0) return;
      room -= 1;
      chipN += 1;
      fresh.push({ key: `chip-${chipN}`, type: k.kind, name: f.name || (k.kind === 'picture' ? 'Pasted picture' : 'Document'), file: f,
        phase: k.kind === 'picture' && !rights ? 'held' : 'uploading', preview: k.kind === 'picture' ? previewOf(f) : null });
    });
    if (list.length - problems.length > fresh.length) problems.push(`A message takes ${MAX_ATTACHED} files at most.`);
    setProblem(problems.length ? problems.join(' ') : null);
    if (!fresh.length) return;
    setChips((now) => [...now, ...fresh]);
    fresh.filter((c) => c.phase !== 'held').forEach(upload);
  }, [chips.length, rights, upload]);

  const confirmRights = useCallback((yes) => {
    setTicked(yes);
    rightsRef.current = yes;
    if (!yes) return;
    const held = chipsRef.current.filter((c) => c.phase === 'held');
    setChips((now) => now.map((c) => (c.phase === 'held' ? { ...c, phase: 'uploading' } : c)));
    held.forEach(upload);
  }, [upload]);

  // What a chip is now on the server (the advert's copy, else the answer to its upload).
  const objOf = useCallback((c) => {
    if (!c.id) return null;
    const a = adRef.current || {};
    const list = c.type === 'picture' ? a.uploads : a.attachments;
    return (list || []).find((x) => x.id === c.id) || c.obj || null;
  }, []);
  const stateOf = (c) => {
    if (c.phase !== 'up') return c.phase;
    const o = objOf(c);
    return (o && o.status) || 'checking';
  };
  const okToSend = (c) => {
    const st = stateOf(c);
    return c.type === 'picture' ? st === 'ready' || st === 'painted' : st === 'ready';
  };

  const remove = useCallback(async (c) => {
    if (!c.id) { unpreview(c); setChips((list) => list.filter((x) => x.key !== c.key)); return; }
    patch(c.key, { removing: true, error: null });
    try {
      const r = c.type === 'picture' ? await adsDeleteUpload(id, c.id) : await adsDeleteAttachment(id, c.id);
      if (r && r.ad) setAd(r.ad);
      unpreview(c);
      if (live.current) setChips((list) => list.filter((x) => x.key !== c.key));
    } catch (e) {
      if (!live.current) return;
      if (codeOf(e) === 'not_found' || (e && e.response && e.response.status === 404)) setChips((list) => list.filter((x) => x.key !== c.key));
      else patch(c.key, { removing: false, error: adsError(e, 'It couldn’t be removed. Please try again.') });
    }
  }, [id, setAd]);
  const check = useCallback(async (c) => {
    patch(c.key, { error: null });
    try {
      const r = c.type === 'picture' ? await adsCheckUpload(id, c.id) : await adsCheckAttachment(id, c.id);
      if (r && r.ad) setAd(r.ad);
    } catch (e) {
      if (live.current) patch(c.key, { error: adsError(e, 'It couldn’t be checked again. Please try again.') });
    }
  }, [id, setAd]);
  const retry = useCallback((c) => upload(c), [upload]);

  // What the message carries, as the chat history shows it.
  const attached = () => chips.filter(okToSend).map((c) => {
    const o = objOf(c) || {};
    return c.type === 'picture'
      ? { id: c.id, type: 'picture', name: o.name || c.name, role: o.role, small_url: o.small_url || o.url, url: o.url }
      : { id: c.id, type: 'document', name: o.name || c.name, kind: o.kind || extOf(c.name) };
  });
  const clear = useCallback(() => { chipsRef.current.forEach(unpreview); setChips([]); setProblem(null); }, []);
  useEffect(() => () => { chipsRef.current.forEach(unpreview); }, []);
  const waiting = chips.some((c) => ['uploading', 'checking'].includes(stateOf(c)) || c.removing);
  const held = chips.some((c) => c.phase === 'held');
  const stuck = chips.some((c) => ['error', 'refused', 'failed'].includes(stateOf(c)));
  return {
    chips, add, remove, check, retry, clear, confirmRights, rights, ticked, problem, setProblem,
    objOf, stateOf, okToSend, attached, waiting, held, stuck, full: chips.length >= MAX_ATTACHED,
  };
}

const CHIP_SAYS = {
  held: 'Waiting for the tick', uploading: 'Uploading…', checking: 'Checking…', ready: 'Ready', painted: 'Painted',
  refused: 'Can’t be used', failed: 'Not checked', error: 'Not added',
};
function Chip({ c, at, ad, setAd }) {
  const st = at.stateOf(c);
  const o = at.objOf(c) || {};
  const pic = c.type === 'picture';
  const thumb = pic && (o.small_url || o.url || c.preview);
  const kind = !pic && (DOC_SAYS[o.kind] || DOC_SAYS[extOf(c.name)] || 'Document');
  const note = c.error || ((st === 'refused' || st === 'failed' || o.needs_paint || (pic && st === 'painted')) ? o.note : null);
  const sentence = st === 'refused' || st === 'failed' || st === 'error';
  return (
    <div className={`ads-at-chip is-${st}${pic ? ' is-pic' : ' is-doc'}`} data-testid="ads-at-chip">
      <span className="ads-at-th" aria-hidden="true">
        {thumb ? <img src={thumb} alt="" /> : pic ? <i className="ads-at-ico">▣</i> : <i className="ads-at-ico is-doc">{kind.slice(0, 4)}</i>}
        {(st === 'uploading' || st === 'checking') && <span className="ads-tk-spin" />}
      </span>
      <span className="ads-at-b">
        <b title={o.name || c.name}>{o.name || c.name}</b>
        <span className="ads-at-st">
          {pic && (st === 'ready' || st === 'painted' || o.role === 'auto') && !c.error
            ? <RolePick ad={ad} up={o} setAd={setAd} compact />
            : <span className={`ads-at-says is-${st}`}>{CHIP_SAYS[st] || st}</span>}
          {!pic && st === 'ready' && o.chars != null && <span className="ads-dim">{kind} · {o.chars.toLocaleString('en-GB')} characters{o.truncated ? ' (cut)' : ''}</span>}
        </span>
        {note && <small className={sentence ? 'ads-at-bad' : 'ads-at-note'} role={sentence ? 'alert' : undefined}>{note}</small>}
        {!pic && st === 'ready' && <UseAsScript ad={ad} setAd={setAd} aid={c.id} name={o.name || c.name} />}
        {(st === 'failed' && c.id) && <button type="button" className="ads-link" onClick={() => at.check(c)}>Check again</button>}
        {(st === 'error' && !c.id) && <button type="button" className="ads-link" onClick={() => at.retry(c)}>Try again</button>}
      </span>
      <button type="button" className="ads-at-x" onClick={() => at.remove(c)} disabled={!!c.removing || st === 'uploading'}
              aria-label={`Remove ${o.name || c.name}`}>×</button>
    </div>
  );
}

// The chips above the message box, the tick, and anything refused before it went.
export function AttachChips({ at, ad, setAd }) {
  if (!at.chips.length && !at.problem) return null;
  return (
    <div className="ads-at">
      {at.held && (
        <label className="ads-at-rights">
          <input type="checkbox" checked={at.ticked} onChange={(e) => at.confirmRights(e.target.checked)} />
          <span>These pictures are mine to use.</span>
        </label>
      )}
      {at.chips.length > 0 && (
        <div className="ads-at-chips" aria-label="Attached">
          {at.chips.map((c) => <Chip key={c.key} c={c} at={at} ad={ad} setAd={setAd} />)}
        </div>
      )}
      {at.problem && (
        <div className="ads-at-problem" role="alert">
          <span>{at.problem}</span>
          <button type="button" className="ads-close" onClick={() => at.setProblem(null)} aria-label="Close">×</button>
        </div>
      )}
    </div>
  );
}

// What a sent message carried, under the user's bubble (chat history, attach contract section 4).
// Anything removed since is left out by the server.
export function SentAttachments({ list, ad, setAd }) {
  if (!list || !list.length) return null;
  return (
    <div className="ads-as-att">
      {list.map((a) => (a.type === 'picture' ? (
        <a key={a.id} className="ads-as-attpic" href={a.url || a.small_url} target="_blank" rel="noopener noreferrer"
           title={`${a.name || 'Picture'}${a.role ? ` · ${ROLE_WORD[a.role] || a.role}` : ''}`}>
          <img src={a.small_url || a.url} alt={a.name || 'Your picture'} />
        </a>
      ) : (
        <span key={a.id} className="ads-as-attdoc">
          <i aria-hidden="true">{(DOC_SAYS[a.kind] || 'Doc').slice(0, 4)}</i>
          <b title={a.name}>{a.name}</b>
          <UseAsScript ad={ad} setAd={setAd} aid={a.id} name={a.name} />
        </span>
      )))}
    </div>
  );
}
