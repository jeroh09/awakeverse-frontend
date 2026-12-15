// src/components/Ads/KitPictures.jsx
// The kit's Products and Places. A kit keeps pictures from the user's adverts (contract section
// 11): THE product of an advert, a scene's picture, or one of the user's own checked photos. So
// "Add from an advert" opens a sheet: choose an advert, then one of its pictures. One product is
// THE product: drawn exactly as it is in every new advert, never drawn again.
// A photo can also be uploaded straight into the kit (step 8b, backend question 12), after "These
// photos are ours to use". It is checked as an advert's upload is: Checking…, then Ready, Painted
// (people repainted, with the note), or Can't be used / Not checked (with the note and Check
// again). Only a ready or painted photo can be THE product.

import React, { useEffect, useRef, useState } from 'react';
import AdsSheet from './AdsSheet';
import AdPoster from './AdPoster';
import { adsError, adsGet } from './adsApi';

// The pictures of one advert that a kit can keep.
export function picturesOf(ad) {
  if (!ad) return [];
  const out = [];
  if (ad.product && ad.product.url) out.push({ key: 'product', source: 'product', url: ad.product.url, name: 'The product' });
  (ad.uploads || []).forEach((u) => {
    if ((u.status === 'ready' || u.status === 'painted') && u.role !== 'logo') {
      out.push({ key: `u-${u.id}`, source: 'upload', n: u.id, url: u.small_url || u.url, name: u.name || 'Your picture' });
    }
  });
  (ad.scenes || []).forEach((sc) => {
    if (sc.picture && sc.picture.status === 'ready' && sc.picture.url) {
      out.push({ key: `s-${sc.n}`, source: 'scene', n: sc.n, url: sc.picture.small_url || sc.picture.url, name: sc.what || `Scene ${sc.n}` });
    }
  });
  return out;
}

function AddPictureSheet({ role, cards, onPick, onClose }) {
  const [ad, setAd] = useState(null);
  const [opening, setOpening] = useState(null);
  const [keeping, setKeeping] = useState(null);
  const [error, setError] = useState(null);
  const adverts = (cards || []).filter((c) => c.studio !== false);
  const open = async (card) => {
    setOpening(card.id); setError(null);
    try { const r = await adsGet(card.id); setAd(r && r.ad ? r.ad : null); }
    catch (e) { setError(adsError(e, 'That advert could not be opened.')); }
    finally { setOpening(null); }
  };
  const keep = async (p) => {
    setKeeping(p.key);
    const ok = await onPick({ ad_id: ad.id, source: p.source, ...(p.n != null ? { n: p.n } : {}), role, name: p.name });
    setKeeping(null);
    if (ok) onClose();
  };
  const pics = picturesOf(ad);
  const what = role === 'place' ? 'place' : 'product';
  return (
    <AdsSheet title={ad ? `Pictures in ${ad.title}` : `Add a ${what} from an advert`} onClose={onClose} wide labelId="ads-bk-add-title">
      {!ad && (
        <>
          <p className="ads-dim">Choose an advert, then the picture to keep. Your own photos and the scenes drawn for it can be kept.</p>
          {adverts.length === 0
            ? <div className="ads-empty"><b>No adverts yet</b><span>Pictures come from your adverts. Start one, and its pictures can be kept here.</span></div>
            : (
              <div className="ads-bk-pickgrid">
                {adverts.map((c) => (
                  <button key={c.id} type="button" className="ads-bk-pick" onClick={() => open(c)} disabled={opening != null}>
                    <span className="ads-bk-pickth"><AdPoster card={c} /></span>
                    <b>{opening === c.id ? 'Opening…' : c.title}</b>
                  </button>
                ))}
              </div>
            )}
        </>
      )}
      {ad && (
        <>
          <button type="button" className="ads-link" onClick={() => setAd(null)}>← Other adverts</button>
          {pics.length === 0
            ? <div className="ads-empty"><b>No pictures here yet</b><span>Once this advert has your photos or drawn scenes, they can be kept.</span></div>
            : (
              <div className="ads-bk-pickgrid">
                {pics.map((p) => (
                  <button key={p.key} type="button" className="ads-bk-pick" onClick={() => keep(p)} disabled={keeping != null}
                          aria-label={`Keep ${p.name} as a ${what}`}>
                    <span className="ads-bk-pickth"><img src={p.url} alt="" /></span>
                    <b>{keeping === p.key ? 'Keeping…' : p.name}</b>
                    <small className="ads-dim">{p.source === 'scene' ? `Scene ${p.n}` : p.source === 'upload' ? 'Your photo' : 'The product'}</small>
                  </button>
                ))}
              </div>
            )}
        </>
      )}
      {error && <div className="ads-alert" role="alert">{error}</div>}
    </AdsSheet>
  );
}

const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;
const STATUS = {
  checking: { label: 'Checking…', tone: 'sun' },
  painted: { label: 'Painted', tone: 'sun' },
  refused: { label: 'Can’t be used', tone: 'warn' },
  failed: { label: 'Not checked', tone: 'warn' },
};
// A picture kept from an advert has no status, or `ready`: both are ready.
export const usable = (pic) => !pic.status || pic.status === 'ready' || pic.status === 'painted';

function PictureTile({ pic, isProduct, canMakeProduct, onRename, onRemove, onMakeProduct, onCheck }) {
  const st = STATUS[pic.status];
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(pic.name || '');
  const [asking, setAsking] = useState(false);
  useEffect(() => { if (!naming) setName(pic.name || ''); }, [pic.name, naming]);
  const saveName = () => {
    setNaming(false);
    const next = name.trim();
    if (next && next !== pic.name) onRename(next); else setName(pic.name || '');
  };
  return (
    <div className={`ads-bk-pic${isProduct ? ' is-product' : ''}`}>
      <div className={`ads-bk-picth${pic.status === 'refused' ? ' is-dim' : ''}`}>
        <img src={pic.small_url || pic.url} alt={pic.name || ''} />
        {isProduct && <span className="ads-tag tone-sun">The product</span>}
        {pic.status === 'checking' && <span className="ads-bk-spin" aria-hidden="true" />}
      </div>
      {naming
        ? <input className="ads-bk-input" value={name} autoFocus maxLength={80} aria-label="Picture name"
                 onChange={(e) => setName(e.target.value)} onBlur={saveName}
                 onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setName(pic.name || ''); setNaming(false); } }} />
        : <b title={pic.prompt || ''}>{pic.name || 'Untitled'}</b>}
      {st && <span className={`ads-tag tone-${st.tone} ads-bk-st`}>{st.label}</span>}
      {pic.note && <small className="ads-bk-small">{pic.note}</small>}
      {pic.words && pic.words.length > 0 && <small className="ads-bk-small">Words we read: {pic.words.join(' · ')}</small>}
      {asking ? (
        <div className="ads-line">
          <span className="ads-dim">Remove it?</span>
          <button type="button" className="ads-button is-sm" onClick={() => { setAsking(false); onRemove(); }}>Remove</button>
          <button type="button" className="ads-link" onClick={() => setAsking(false)}>Keep</button>
        </div>
      ) : (
        <div className="ads-line">
          {canMakeProduct && !isProduct && usable(pic) && <button type="button" className="ads-link" onClick={onMakeProduct}>Make it the product</button>}
          {(pic.status === 'failed' || pic.status === 'refused') && <button type="button" className="ads-link" onClick={onCheck}>Check again</button>}
          <button type="button" className="ads-link" onClick={() => setNaming(true)}>Rename</button>
          <button type="button" className="ads-link" onClick={() => setAsking(true)}>Remove</button>
        </div>
      )}
    </div>
  );
}

export default function KitPictures({ kit, role, cards, max = 24, onAdd, onRename, onRemove, onMakeProduct,
  onUpload = async () => null, onCheck = () => {} }) {
  const [adding, setAdding] = useState(false);
  const [mine, setMine] = useState(false);
  const [sending, setSending] = useState([]);   // photos on their way: { key, name }
  const [problem, setProblem] = useState(null);
  const file = useRef(null);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  const pics = (kit.pictures || []).filter((p) => p.role === role);
  const full = (kit.pictures || []).length + sending.length >= max;
  const what = role === 'place' ? 'place' : 'product';
  const room = max - (kit.pictures || []).length - sending.length;
  const upload = async (files) => {
    setProblem(null);
    const problems = [];
    const ok = Array.from(files || []).filter((f) => {
      if (!TYPES.includes(f.type)) { problems.push(`${f.name}: use a PNG, JPEG or WebP.`); return false; }
      if (f.size > MAX_BYTES) { problems.push(`${f.name}: bigger than 10 MB.`); return false; }
      return true;
    });
    const go = ok.slice(0, Math.max(0, room));
    if (ok.length > go.length) problems.push(`A kit keeps ${max} pictures at most.`);
    if (file.current) file.current.value = '';
    for (const f of go) {
      const key = `${f.name}-${Math.random()}`;
      setSending((s) => [...s, { key, name: f.name }]);
      const r = await onUpload(f, role);   // one at a time, so the kit kept is the newest
      if (!live.current) return;
      setSending((s) => s.filter((x) => x.key !== key));
      if (!r) problems.push(`${f.name} wasn’t added.`);
    }
    if (problems.length && live.current) setProblem(problems.join(' '));
  };
  return (
    <>
      {pics.length === 0 && sending.length === 0
        ? <p className="ads-dim ads-bk-none">{role === 'place' ? 'No places yet.' : 'No products yet.'}</p>
        : (
          <div className="ads-bk-pics">
            {pics.map((p) => (
              <PictureTile key={p.id} pic={p} isProduct={role === 'product' && kit.product_id === p.id}
                           canMakeProduct={role === 'product'} onMakeProduct={() => onMakeProduct(p.id)}
                           onRename={(name) => onRename(p.id, name)} onRemove={() => onRemove(p.id)} onCheck={() => onCheck(p.id)} />
            ))}
            {sending.map((x) => (
              <div key={x.key} className="ads-bk-pic">
                <div className="ads-bk-picth"><span className="ads-bk-spin" aria-hidden="true" /></div>
                <b>{x.name}</b>
                <span className="ads-tag ads-bk-st">Uploading…</span>
              </div>
            ))}
          </div>
        )}
      <label className="ads-bk-check">
        <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
        <span>These photos are ours to use.</span>
      </label>
      <div className="ads-line">
        <input ref={file} type="file" accept={TYPES.join(',')} multiple hidden data-testid={`ads-bk-${role}-file`}
               onChange={(e) => upload(e.target.files)} />
        <button type="button" className="ads-button is-sm" onClick={() => file.current && file.current.click()} disabled={full || !mine}
                title={!mine ? 'Tick “These photos are ours to use” first' : undefined}>
          Upload a photo
        </button>
        <button type="button" className="ads-button is-sm" onClick={() => setAdding(true)} disabled={full}>
          Add a {what} from an advert
        </button>
        {full && <small className="ads-bk-small">A kit keeps {max} pictures at most. Remove one to add another.</small>}
      </div>
      <small className="ads-bk-small">PNG, JPEG or WebP, 10 MB at most. We read the words on each photo and look for people: people are repainted in a painterly style, so the video model can use it.</small>
      {problem && <small className="ads-bk-small is-bad" role="alert">{problem}</small>}
      {adding && <AddPictureSheet role={role} cards={cards} onPick={onAdd} onClose={() => setAdding(false)} />}
    </>
  );
}
