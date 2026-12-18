// src/components/Ads/AdsMode.jsx
// The Ad studio: the app's Ads place (currentView === VIEW_STATES.ADS, behind ADS_UI_ON).
// One glass bar over four pages: Start, Your adverts, Brand kit, and one open advert.
//
// The page is kept in the hash as a sub-path of #ads, so a reload comes back to it:
//   #ads   #ads/adverts   #ads/kit   #ads/kit/<kit id>   #ads/ad/<id>
// It is written with replaceState, not pushState: ChatApp's popstate handler sends any Back that
// isn't a chat to the launcher, so Ads adds no history entries of its own (the browser's Back
// leaves Ads, as it leaves Film).

import React, { useCallback, useEffect, useRef, useState } from 'react';
import AdsBar from './AdsBar';
import AdsStart from './AdsStart';
import AdvertsPage from './AdvertsPage';
import BrandKitPage from './BrandKitPage';
import AdvertShell from './AdvertShell';
import WatchOnly from './WatchOnly';
import useAds, { SHELF_POLL, cardWorking } from './useAds';
import useAdsAvailable from './useAdsAvailable';
import { ADS_OPEN_EVENT, setOpenAdvert, takePendingOpen } from './useAdsRunning';
import './ads.css';

export function parseAdsHash(hash) {
  const parts = String(hash || '').replace(/^#/, '').split('?')[0].split('/');
  if (parts[0] !== 'ads') return { page: 'start' };
  if (parts[1] === 'adverts') return { page: 'adverts' };
  if (parts[1] === 'kit') return /^\d+$/.test(parts[2] || '') ? { page: 'kit', kid: Number(parts[2]) } : { page: 'kit' };
  if (parts[1] === 'ad' && /^\d+$/.test(parts[2] || '')) return { page: 'ad', id: Number(parts[2]) };
  return { page: 'start' };
}
export function hashOfRoute(r) {
  if (r.page === 'adverts') return '#ads/adverts';
  if (r.page === 'kit') return r.kid != null ? `#ads/kit/${r.kid}` : '#ads/kit';
  if (r.page === 'ad' && r.id != null) return `#ads/ad/${r.id}`;
  return '#ads';
}

export default function AdsMode() {
  const avail = useAdsAvailable();
  const ads = useAds();
  // An advert asked for from the app-wide bar comes first; else the address (a reload comes back).
  const [route, setRoute] = useState(() => {
    const asked = takePendingOpen();
    return asked != null ? { page: 'ad', id: asked } : parseAdsHash(window.location.hash);
  });
  const [watching, setWatching] = useState(null);
  const root = useRef(null);
  const bar = useRef(null);

  const go = useCallback((r, { keepScroll = false } = {}) => {
    setRoute(r);
    const h = hashOfRoute(r);
    if (window.location.hash !== h) {
      try { window.history.replaceState({ isAppRoot: true, view: 'ads', timestamp: Date.now() }, '', `/app${h}`); }
      catch (_) { /* a sandboxed frame may refuse */ }
    }
    if (root.current && !keepScroll) root.current.scrollTop = 0;
  }, []);
  // Another kit on the Brand kit page: the address follows it, the page stays where it is.
  const pickKit = useCallback((kid) => go({ page: 'kit', kid }, { keepScroll: true }), [go]);

  // The app-wide bar: it leaves out the advert open here, and pressing it while Ads is already
  // showing opens that advert.
  useEffect(() => { setOpenAdvert(route.page === 'ad' ? route.id : null); }, [route]);
  useEffect(() => () => setOpenAdvert(null), []);
  // Opened from the bar while the app was elsewhere: the app's own view switch may have written
  // plain #ads, so write the advert's address once (a reload then comes back to it).
  // It runs once, on the route Ads opened with (kept in a ref, so it needs no lint exception).
  const firstRoute = useRef(route);
  useEffect(() => {
    const r = firstRoute.current;
    if (r.page === 'ad' && window.location.hash !== hashOfRoute(r)) go(r, { keepScroll: true });
  }, [go]);
  useEffect(() => {
    const open = (e) => {
      const id = e && e.detail && Number(e.detail.id);
      takePendingOpen();
      if (Number.isInteger(id)) go({ page: 'ad', id });
    };
    window.addEventListener(ADS_OPEN_EVENT, open);
    return () => window.removeEventListener(ADS_OPEN_EVENT, open);
  }, [go]);

  // The shelf is asked again each time Your adverts or Start opens (not only the first time), and
  // every 12 s while any card is being made; it stops once none is (UX note, 17 Dec).
  const { refresh: refreshAds } = ads;
  const shelf = route.page === 'adverts' || route.page === 'start';
  const opened = useRef(false);
  useEffect(() => {
    if (!opened.current) { opened.current = true; return; }   // the first look is useAds' own
    if (shelf) refreshAds({ keep: true });
  }, [route.page, shelf, refreshAds]);
  const working = ads.cards.some(cardWorking);
  useEffect(() => {
    if (!shelf || !working) return undefined;
    const t = setInterval(() => refreshAds({ keep: true }), SHELF_POLL.ms);
    return () => clearInterval(t);
  }, [shelf, working, refreshAds]);

  // Start fills the window under the bar: the bar's height is a CSS variable.
  useEffect(() => {
    const el = bar.current;
    const host = root.current;
    if (!el || !host || typeof ResizeObserver === 'undefined') return undefined;
    const set = () => host.style.setProperty('--ads-bar-h', `${el.offsetHeight}px`);
    const barRo = new ResizeObserver(set);
    barRo.observe(el);
    set();
    return () => barRo.disconnect();
  }, []);

  const openCard = useCallback((card) => {
    if (!card) return;
    if (card.studio === false) setWatching(card);
    else go({ page: 'ad', id: card.id });
  }, [go]);
  const startNew = useCallback(async (door) => {
    const ad = await ads.create({ door });
    if (ad) go({ page: 'ad', id: ad.id });
    else go({ page: 'start' });
  }, [ads, go]);
  const back = useCallback(() => { ads.refresh(); go({ page: 'adverts' }); }, [ads, go]);
  // An advert was deleted (from its card or its own page): off the list, then Your adverts.
  const deleted = useCallback((id) => { ads.drop(id); go({ page: 'adverts' }, { keepScroll: route.page === 'adverts' }); },
    [ads, go, route.page]);

  return (
    <div className="ads-root" ref={root}>
      <div ref={bar} className="ads-barwrap">
        <AdsBar page={route.page} busy={ads.busy} onGo={go} onNew={startNew} />
      </div>
      {route.page === 'start' && (
        <AdsStart info={avail.info} cards={ads.cards} loading={ads.loading} busy={ads.busy} error={ads.error}
                  onNew={startNew} onOpen={openCard} onAll={() => go({ page: 'adverts' })} onKit={() => go({ page: 'kit' })}
                  onClearError={ads.clearError} />
      )}
      {route.page === 'adverts' && (
        <AdvertsPage cards={ads.cards} loading={ads.loading} error={ads.error} hasMore={ads.hasMore}
                     loadingMore={ads.loadingMore} onMore={ads.loadMore} onOpen={openCard}
                     onRetry={ads.refresh} onStart={() => go({ page: 'start' })} onDeleted={deleted} />
      )}
      {route.page === 'kit' && <BrandKitPage kitId={route.kid == null ? null : route.kid} onSelect={pickKit} cards={ads.cards} />}
      {route.page === 'ad' && <AdvertShell key={route.id} id={route.id} onBack={back} onKit={() => go({ page: 'kit' })}
                                            onDeleted={deleted} />}
      {watching && <WatchOnly card={watching} onClose={() => setWatching(null)} />}
    </div>
  );
}
