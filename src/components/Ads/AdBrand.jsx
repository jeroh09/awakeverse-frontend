// src/components/Ads/AdBrand.jsx
// Which brand kit this advert follows (contract section 11, PUT /api/ads/<id>/brand). A new
// advert copies the default kit when it is made; here the user can pick another kit, or none.
// Picking a kit copies it in, replacing the advert's end card name, words, colour and choices, its
// logo, the narrator's voice (when the script gives none), THE product picture, the places and
// the branding. "No brand kit" keeps those values as the advert's own. The server says what it
// copied (`told`), and that is shown under the advert's header. Fixed once filming has begun.
// The chip sits in the advert's header; the choice opens in a sheet, the kit asked to be used
// shown with what it holds, and asked once before anything is replaced.

import React, { useEffect, useState } from 'react';
import AdsSheet from './AdsSheet';
import { adsBrandKits, adsError, adsSetBrand } from './adsApi';
import { filmingBegun } from './adsStages';

const codeOf = (e) => e && e.response && e.response.data && e.response.data.code;

// What a kit holds, in a few words: "Logo · 2 products · 1 place · Narrator voice".
export function kitHolds(kit) {
  const pics = kit.pictures || [];
  const ok = (p) => !p.status || p.status === 'ready' || p.status === 'painted';
  const products = pics.filter((p) => p.role === 'product' && ok(p)).length;
  const places = pics.filter((p) => p.role === 'place' && ok(p)).length;
  const words = kit.words || {};
  const out = [];
  if (kit.logo) out.push('Logo');
  if (words.offer || words.cta || words.url) out.push('End card words');
  if (products) out.push(`${products} product${products > 1 ? 's' : ''}`);
  if (places) out.push(`${places} place${places > 1 ? 's' : ''}`);
  if (kit.narrator_voice) out.push('Narrator voice');
  return out.length ? out.join(' · ') : 'Colours only so far';
}

function KitRow({ kit, on, picked, onPick }) {
  return (
    <button type="button" role="radio" aria-checked={picked} className={`ads-br-kit${picked ? ' is-picked' : ''}`} onClick={onPick}
            style={{ '--kc': kit.brand_color || '#1F3A2E', '--ka': kit.accent_color || kit.brand_color || '#1F3A2E' }}>
      <span className="ads-br-sw" aria-hidden="true"><i /><i /></span>
      <span className="ads-br-kb">
        <b>{kit.name}{kit.is_default && <em className="ads-tag">Default</em>}{on && <em className="ads-tag tone-aqua">In use</em>}</b>
        <small>{kitHolds(kit)}</small>
      </span>
      {kit.logo && kit.logo.url && <img className="ads-br-logo" src={kit.logo.url} alt="" />}
    </button>
  );
}

function BrandSheet({ ad, setAd, onTold, onClose, onKit }) {
  const [kits, setKits] = useState(null);
  const [problem, setProblem] = useState(null);   // { text, soft }
  const current = ad.brand ? ad.brand.kit_id : null;
  const [picked, setPicked] = useState(current);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    adsBrandKits()
      .then((r) => { if (live) setKits(Array.isArray(r && r.kits) ? r.kits : []); })
      .catch((e) => {
        if (!live) return;
        setKits([]);
        setProblem(codeOf(e) === 'brand_kits_unavailable'
          ? { text: 'Brand kits aren’t ready on the server yet. The advert keeps its own words and colours.', soft: true }
          : { text: adsError(e, 'Your brand kits couldn’t be loaded. Please try again.') });
      });
    return () => { live = false; };
  }, []);
  const changed = picked !== current;
  const kit = (kits || []).find((k) => k.id === picked);
  const use = async () => {
    setBusy(true); setProblem(null);
    try {
      const r = await adsSetBrand(ad.id, picked);
      if (r && r.ad) setAd(r.ad);
      onTold((r && r.told) || []);
      onClose();
    } catch (e) {
      setProblem({ text: adsError(e, 'The brand kit couldn’t be changed. Please try again.') });
    } finally {
      setBusy(false);
    }
  };
  return (
    <AdsSheet title="Brand kit for this advert" onClose={onClose} wide labelId="ads-br-title" className="ads-br-sheet">
      <p className="ads-dim">End card, logo, voice, product and places come from this kit.</p>
      {kits == null ? <p className="ads-dim">Loading your brand kits…</p> : (
        <div className="ads-br-list" role="radiogroup" aria-label="Brand kit">
          {kits.map((k) => <KitRow key={k.id} kit={k} on={k.id === current} picked={k.id === picked} onPick={() => setPicked(k.id)} />)}
          <button type="button" role="radio" aria-checked={picked === null} className={`ads-br-kit is-none${picked === null ? ' is-picked' : ''}`}
                  onClick={() => setPicked(null)}>
            <span className="ads-br-sw is-none" aria-hidden="true" />
            <span className="ads-br-kb">
              <b>No brand kit{current === null && <em className="ads-tag tone-aqua">In use</em>}</b>
              <small>The advert keeps its end card words, colours and logo as its own.</small>
            </span>
          </button>
        </div>
      )}
      {kits && kits.length === 0 && !problem && (
        <p className="ads-dim">You have no brand kits yet. <button type="button" className="ads-link" onClick={onKit}>Make one on the Brand kit page</button></p>
      )}
      {changed && (
        <div className="ads-br-ask" role="status">
          {picked === null
            ? 'The advert stops following its kit. Its end card words, colours and logo stay as they are now.'
            : `Using ${kit ? kit.name : 'this kit'} replaces this advert’s end card words and colours, its logo, the narrator’s voice (when the script gives none), the product picture and the places.`}
        </div>
      )}
      {problem && <div className={problem.soft ? 'ads-note' : 'ads-alert'} role="alert">{problem.text}</div>}
      <div className="ads-line is-end">
        <button type="button" className="ads-button" onClick={onClose} disabled={busy}>Not now</button>
        <button type="button" className="ads-button is-go" onClick={use} disabled={!changed || busy || kits == null}>
          {busy ? 'Saving…' : picked === null ? 'Use no kit' : `Use ${kit ? kit.name : 'this kit'}`}
        </button>
      </div>
    </AdsSheet>
  );
}

// The chip in the advert's header.
export default function AdBrand({ ad, setAd, onTold = () => {}, onKit = () => {} }) {
  const [open, setOpen] = useState(false);
  const fixed = filmingBegun(ad);
  const name = ad.brand ? ad.brand.name : null;
  const colour = (ad.finish && ad.finish.brand_color) || null;
  const words = name ? `Brand kit: ${name}` : 'No brand kit';
  if (fixed) {
    return <span className="ads-br-chip is-fixed" title="The brand kit is fixed once shooting has begun." style={colour ? { '--kc': colour } : undefined}><i aria-hidden="true" />{words}</span>;
  }
  return (
    <>
      <button type="button" className="ads-br-chip" onClick={() => setOpen(true)} style={colour ? { '--kc': colour } : undefined}
              aria-label={`${words}. Change it`}>
        <i aria-hidden="true" />{words}<span aria-hidden="true">▾</span>
      </button>
      {open && <BrandSheet ad={ad} setAd={setAd} onTold={onTold} onClose={() => setOpen(false)} onKit={() => { setOpen(false); onKit(); }} />}
    </>
  );
}
