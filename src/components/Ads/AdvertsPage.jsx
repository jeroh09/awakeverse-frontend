// src/components/Ads/AdvertsPage.jsx
// Your adverts, a page of its own (owner, 14 Dec 21:39): cards 4 across and 3 down, then "Load more"
// for the next 12 (from the server, page by page: useAds). Narrower screens take 3, then 2 across.
// Every card shows a still picture; nothing plays on this page (AdPoster says which picture).
//
// If the server sent more than 12 at once (one from before paging), the rest are shown 12 at a
// time from what is already here; when what is here runs out, the next page is asked for.
//
// Delete (16 Dec): the bin beside Open asks first (DeleteAdSheet), then the card goes.

import React, { useState } from 'react';
import AdPoster from './AdPoster';
import DeleteAdSheet from './DeleteAdSheet';
import { ADS_PAGE_SIZE } from './adsConfig';
import { DOOR_LABEL, ago, cardStage } from './adsStages';

export default function AdvertsPage({ cards = [], loading = false, error = null, hasMore = false, loadingMore = false,
  onMore, onOpen, onRetry, onStart, onDeleted = () => {} }) {
  const [shown, setShown] = useState(ADS_PAGE_SIZE);
  const [deleting, setDeleting] = useState(null);   // the card being asked about
  const list = cards.slice(0, shown);
  const more = () => {
    const next = shown + ADS_PAGE_SIZE;
    setShown(next);
    if (cards.length < next && hasMore && onMore) onMore();
  };
  const waiting = cards.length - shown;   // already here, not yet shown
  return (
    <div className="ads-pagewrap">
      <div className="ads-pagehead">
        <h1>Your adverts</h1>
        <p>{loading ? 'Loading…' : 'The newest first.'}</p>
      </div>
      {error && (
        <div className="ads-alert" role="alert">{error}
          {onRetry && <button type="button" className="ads-button is-sm" onClick={onRetry}>Try again</button>}
        </div>
      )}
      {!loading && !cards.length && !error && (
        <div className="ads-empty">
          <b>No adverts yet.</b>
          <span>Start from an idea, a story or a picture.</span>
          <button type="button" className="ads-button is-go" onClick={onStart}>Go to Start</button>
        </div>
      )}
      <div className="ads-cards">
        {list.map((c) => {
          const st = cardStage(c);
          return (
            <div key={c.id} className={`ads-card tone-${st.tone}`}>
              <button type="button" className="ads-card-th" onClick={() => onOpen(c)} aria-label={`Open ${c.title}`}>
                <AdPoster card={c} />
                <span className={`ads-tag tone-${st.tone}`}>{st.label}</span>
              </button>
              <div className="ads-card-b">
                <b title={c.title}>{c.title}</b>
                <small>{DOOR_LABEL[c.door] || ''}{c.updated_at ? ` · ${ago(c.updated_at)}` : ''}</small>
                {st.progress != null && <span className="ads-prog"><i style={{ width: `${st.progress}%` }} /></span>}
                {st.progress != null && c.job && c.job.message && <small className="ads-card-job">{c.job.message}</small>}
                <div className="ads-card-act">
                  <button type="button" className="ads-button is-sm" onClick={() => onOpen(c)}>{c.studio === false ? 'Watch' : 'Open'}</button>
                  <button type="button" className="ads-card-del" onClick={() => setDeleting(c)} aria-label={`Delete ${c.title}`} title="Delete">
                    <BinIcon />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {(waiting > 0 || hasMore || loadingMore) && (
        <div className="ads-line is-center">
          <button type="button" className="ads-button" onClick={more} disabled={loadingMore}>
            {loadingMore ? 'Loading…' : 'Load more'}
            {!loadingMore && !hasMore && waiting > 0 && <span className="ads-dim"> ({waiting} more)</span>}
          </button>
        </div>
      )}
      {deleting && (
        <DeleteAdSheet ad={deleting} onClose={() => setDeleting(null)}
                       onDeleted={(id) => { setDeleting(null); onDeleted(id); }} />
      )}
    </div>
  );
}

export function BinIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor"
         strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 4.5h11M6.5 4.5V3a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v1.5M4 4.5l.6 8.6a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9L12 4.5M6.8 7v4.5M9.2 7v4.5" />
    </svg>
  );
}
