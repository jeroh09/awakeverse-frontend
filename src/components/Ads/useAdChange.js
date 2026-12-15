// src/components/Ads/useAdChange.js
// One change to the advert at a time, from a row of a tab: which row is busy, and a plain sentence
// for a row the server refused. Every change answers { ad }, which replaces the one shown.

import { useCallback, useEffect, useRef, useState } from 'react';
import { adsError } from './adsApi';

export default function useAdChange(setAd) {
  const [busy, setBusy] = useState(null);
  const [notes, setNotes] = useState({});
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  const run = useCallback(async (key, call, fallback = 'That change couldn’t be saved. Please try again.') => {
    setBusy(key);
    setNotes((n) => ({ ...n, [key]: null }));
    try {
      const r = await call();
      if (r && r.ad) setAd(r.ad);
      return true;
    } catch (e) {
      if (live.current) setNotes((n) => ({ ...n, [key]: adsError(e, fallback) }));
      return false;
    } finally {
      if (live.current) setBusy(null);
    }
  }, [setAd]);
  const clear = useCallback((key) => setNotes((n) => ({ ...n, [key]: null })), []);
  return { busy, notes, run, clear };
}
