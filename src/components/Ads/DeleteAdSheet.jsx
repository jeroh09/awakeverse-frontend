// src/components/Ads/DeleteAdSheet.jsx
// "Delete this advert?" (16 Dec 2026). One sheet for both places an advert can be deleted from: its
// card on Your adverts (the bin beside Open) and the advert's own page (Delete advert, top right).
// DELETE /api/ads/<id> (ads/routes.py, ads_delete): the advert, its script, pictures and chat go for good; the
// credits already used are not given back. While something is being made for it the server says
// 409 busy, so the sheet says so first and offers no Delete until it's stopped.
//
// ad: the card or the whole advert (id, title, stage, job). onDeleted(id) once it's gone.

import React, { useState } from 'react';
import AdsSheet from './AdsSheet';
import { adsDelete, adsError } from './adsApi';

export const isMaking = (ad) => !!(ad && ad.job && ['queued', 'processing'].includes(ad.job.status));

export default function DeleteAdSheet({ ad, onClose, onDeleted }) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const making = isMaking(ad);
  const finished = ad.stage === 'finished' || ad.studio === false;
  const go = async () => {
    setSending(true);
    setError(null);
    try {
      await adsDelete(ad.id);
      onDeleted(ad.id);
    } catch (e) {
      setError(adsError(e, 'The advert couldn’t be deleted just now. Please try again.'));
      setSending(false);
    }
  };
  return (
    <AdsSheet title={`Delete “${ad.title || 'this advert'}”?`} onClose={sending ? () => {} : onClose}
              labelId="ads-del-title" className="ads-del-sheet">
      {making ? (
        <p>Something is being made for it just now. Stop it, or wait for it to finish, then delete it.</p>
      ) : (
        <p>The advert, its script, pictures and chat go for good. Credits already used aren’t given back.
          {finished ? ' Save any version you want to keep first.' : ''}</p>
      )}
      {error && <div className="ads-alert" role="alert">{error}</div>}
      <div className="ads-line is-end">
        <button type="button" className="ads-link" onClick={onClose} disabled={sending}>Keep it</button>
        <button type="button" className="ads-button is-danger" onClick={go} disabled={sending || making}>
          {sending ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </AdsSheet>
  );
}
