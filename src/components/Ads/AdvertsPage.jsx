// src/components/Ads/AdvertsPage.jsx
// Your adverts, a page of its own (owner, 14 Dec 21:39): cards 4 across and 3 down, then "Load more"
// for the next 12 (from the server, page by page: useAds). Narrower screens take 3, then 2 across.
// A finished advert's card plays its short silent preview.
//
// If the server sent more than 12 at once (one from before paging), the rest are shown 12 at a
// time from what is already here; when what is here runs out, the next page is asked for.

import React, { useState } from 'react';
import AdPoster from './AdPoster';
import { ADS_PAGE_SIZE } from './adsConfig';
import { DOOR_LABEL, ago, cardStage } from './adsStages';

export default function AdvertsPage({ cards = [], loading = false, error = null, hasMore = false, loadingMore = false,
  onMore, onOpen, onRetry, onStart }) {
  const [shown, setShown] = useState(ADS_PAGE_SIZE);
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
          <span>Start one from an idea, a story or a picture.</span>
          <button type="button" className="ads-button is-go" onClick={onStart}>Go to Start</button>
        </div>
      )}
      <div className="ads-cards">
        {list.map((c) => {
          const st = cardStage(c);
          return (
            <div key={c.id} className={`ads-card tone-${st.tone}`}>
              <button type="button" className="ads-card-th" onClick={() => onOpen(c)} aria-label={`Open ${c.title}`}>
                <AdPoster card={c} play />
                <span className={`ads-tag tone-${st.tone}`}>{st.label}</span>
              </button>
              <div className="ads-card-b">
                <b title={c.title}>{c.title}</b>
                <small>{DOOR_LABEL[c.door] || ''}{c.updated_at ? ` · ${ago(c.updated_at)}` : ''}</small>
                {st.progress != null && <span className="ads-prog"><i style={{ width: `${st.progress}%` }} /></span>}
                <button type="button" className="ads-button is-sm" onClick={() => onOpen(c)}>{c.studio === false ? 'Watch' : 'Open'}</button>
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
    </div>
  );
}
