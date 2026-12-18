// src/components/Ads/WatchOnly.jsx
// An advert made in the old Ad setup (studio: false): it opens to watch and download only. Its
// card may carry no file, so the advert itself is read (its film is outputs.film_url, or
// advert_url if it was finished). Download opens the server's save link (backend question 9).

import React, { useEffect, useState } from 'react';
import AdsSheet from './AdsSheet';
import { adsError, adsGet, adsSaveFile } from './adsApi';

export function WatchPanel({ card, ad: given = null }) {
  const [ad, setAd] = useState(given);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [unplayable, setUnplayable] = useState(false);
  useEffect(() => {
    if (given || !card) return undefined;
    let live = true;
    adsGet(card.id).then((r) => { if (live) setAd(r && r.ad ? r.ad : null); },
      (e) => { if (live) setError(adsError(e, 'This advert could not be opened.')); });
    return () => { live = false; };
  }, [card, given]);

  const out = (ad && ad.outputs) || {};
  const file = out.advert_url || out.film_url || (card && card.advert_url) || null;
  const still = out.thumbnail_url || (card && card.thumbnail_url) || null;
  const id = (ad && ad.id) || (card && card.id);
  const save = async () => {
    setSaving(true); setError(null);
    try { await adsSaveFile(id, out.advert_url ? 'advert' : 'film'); }
    catch (e) { setError(adsError(e, 'The file could not be saved. Please try again.')); }
    finally { setSaving(false); }
  };

  return (
    <div className="ads-watch">
      {file && !unplayable
        ? <video className="ads-watch-video" src={file} poster={still || undefined} controls playsInline
                 onError={() => setUnplayable(true)} />
        : <div className="ads-watch-video is-none">{still ? <img src={still} alt="" /> : null}</div>}
      <div className="ads-watch-txt">
        <p>Made in the old Ad setup, so it opens to watch and download only.</p>
        <p className="ads-dim">To change it, start a new advert from a picture.</p>
        {unplayable && <p className="ads-dim">The video couldn’t be played here.</p>}
        {file && (
          <button type="button" className="ads-button is-go" onClick={save} disabled={saving}>
            {saving ? 'Getting the file…' : 'Download'}
          </button>
        )}
        {!file && (ad || error) && <p className="ads-dim">There is no video file for this advert.</p>}
        {error && <div className="ads-alert" role="alert">{error}</div>}
      </div>
    </div>
  );
}

export default function WatchOnly({ card, onClose }) {
  return (
    <AdsSheet title={card.title} onClose={onClose} wide labelId="ads-watch-title">
      <WatchPanel card={card} />
    </AdsSheet>
  );
}
