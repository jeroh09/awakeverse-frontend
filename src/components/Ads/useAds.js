// src/components/Ads/useAds.js
// The user's adverts (AdCards, newest first), a page at a time, and making a new one.
// GET /api/ads?limit=12 → { ads, next_cursor, has_more }; then ?limit=12&cursor=<next_cursor> for
// the next page (backend question 6). A server from before step 7c ignores limit and sends the
// whole list with no cursor: then everything is already here and Your adverts shows it 12 at a time.
// The shelf is never stale (17 Dec): the list is asked again every time Your adverts (or Start)
// opens, and every 12 s while a card shows a working state (AdsMode). Those looks keep the pages
// already loaded: the first page replaces its own cards, the rest stay under it.

import { useCallback, useEffect, useRef, useState } from 'react';
import { adsCreate, adsDelete, adsError, adsList } from './adsApi';
import { ADS_PAGE_SIZE } from './adsConfig';

const pageOf = (r) => ({
  list: Array.isArray(r && r.ads) ? r.ads : [],
  cursor: (r && r.next_cursor) || null,
  more: !!(r && r.has_more && r.next_cursor),
});
// Add a page under what is shown. A card that moved up meanwhile (it changed) is kept once.
const joined = (shown, page) => {
  const seen = new Set(shown.map((c) => c.id));
  return [...shown, ...page.filter((c) => !seen.has(c.id))];
};

// A card that is being made: drawing, shooting or finishing, or a job still running.
export const cardWorking = (c) => !!c && c.studio !== false && (['drawing', 'shooting', 'finishing'].includes(c.stage)
  || !!(c.job && ['queued', 'processing'].includes(c.job.status)));
export const SHELF_POLL = { ms: 12000 };   // an object, so a test can shorten it

export default function useAds() {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState(null);      // the door being created, or 'delete'
  const [error, setError] = useState(null);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);

  // The first page again (after a create, a delete, or coming back from an advert).
  // keep: a fresh look that keeps the later pages already loaded (on opening the shelf, and its polls).
  const refresh = useCallback(async ({ keep = false } = {}) => {
    try {
      const page = pageOf(await adsList({ limit: ADS_PAGE_SIZE }));
      if (!live.current) return;
      if (keep) {
        setCards((shown) => (shown.length > page.list.length ? joined(page.list, shown) : page.list));
        setCursor((c) => c || page.cursor); setHasMore((m) => m || page.more);
      } else {
        setCards(page.list); setCursor(page.cursor); setHasMore(page.more);
      }
      setError(null);
    } catch (e) {
      if (live.current) setError(adsError(e, 'Your adverts could not be loaded. Please try again.'));
    } finally {
      if (live.current) setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const loadMore = useCallback(async () => {
    if (!hasMore || !cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = pageOf(await adsList({ limit: ADS_PAGE_SIZE, cursor }));
      if (!live.current) return;
      setCards((shown) => joined(shown, page.list)); setCursor(page.cursor); setHasMore(page.more);
    } catch (e) {
      if (live.current) setError(adsError(e, 'More adverts could not be loaded. Please try again.'));
    } finally {
      if (live.current) setLoadingMore(false);
    }
  }, [hasMore, cursor, loadingMore]);

  // → the new advert, or null (the error is kept in `error`)
  const create = useCallback(async (body) => {
    if (busy) return null;
    setBusy(body && body.door ? body.door : 'create');
    setError(null);
    try {
      const r = await adsCreate(body);
      const ad = r && r.ad;
      if (ad) refresh();
      return ad || null;
    } catch (e) {
      if (live.current) setError(adsError(e, 'The advert could not be started. Please try again.'));
      return null;
    } finally {
      if (live.current) setBusy(null);
    }
  }, [busy, refresh]);

  const remove = useCallback(async (id) => {
    setBusy('delete');
    try { await adsDelete(id); setCards((c) => c.filter((x) => x.id !== id)); return true; }
    catch (e) { if (live.current) setError(adsError(e)); return false; }
    finally { if (live.current) setBusy(null); }
  }, []);

  // Take an advert off the list once it's been deleted elsewhere (DeleteAdSheet calls the server).
  const drop = useCallback((id) => { setCards((c) => c.filter((x) => x.id !== id)); }, []);

  return { cards, loading, hasMore, loadingMore, loadMore, busy, error, refresh, create, remove, drop, clearError: () => setError(null) };
}
