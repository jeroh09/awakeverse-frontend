// src/components/Ads/useAd.js
// One open advert: load it, keep it fresh while something is being made, and take the advert that
// every change answers with ({ ad }) in place of the old one.
//
// Polling (contract section 2): every 1 s while pictures, clips or the user's own photos are
// arriving (a draw, shoot or new take; an upload being checked; a document from the chat's (+)
// being read), every 3 s while any other job is queued or running (a finish). It stops by itself
// when nothing is happening.

import { useCallback, useEffect, useRef, useState } from 'react';
import { adsError, adsGet } from './adsApi';
import { nudgeAdsRunning } from './useAdsRunning';

const FAST = new Set(['draw', 'shoot', 'reshoot']);
export function pollEvery(ad) {
  if (!ad || ad.studio === false) return null;
  const job = ad.job;
  const running = job && (job.status === 'queued' || job.status === 'processing');
  const checking = (ad.uploads || []).some((u) => u.status === 'checking')
    || (ad.attachments || []).some((a) => a.status === 'checking');   // a document from the chat's (+) being read
  if (checking || (running && FAST.has(job.kind))) return 1000;
  if (running) return 3000;
  return null;
}

export default function useAd(id) {
  const [ad, setAdState] = useState(null);
  const [error, setError] = useState(null);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);

  const setAd = useCallback((next) => { if (next && live.current) setAdState(next); }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await adsGet(id);
      if (live.current && r && r.ad) { setAdState(r.ad); setError(null); }
    } catch (e) {
      if (live.current) setError(adsError(e, 'This advert could not be opened. Please try again.'));
    }
  }, [id]);
  useEffect(() => { setAdState(null); setError(null); refresh(); }, [refresh]);

  // The app-wide bar hears at once when this advert starts or ends something (Shoot, a drawing,
  // Stop, the finish), instead of on its next slow look.
  const runKey = ad && ad.job ? `${ad.job.id}:${ad.job.status === 'queued' || ad.job.status === 'processing'}` : '';
  const seenKey = useRef(null);
  useEffect(() => {
    if (seenKey.current !== null && seenKey.current !== runKey) nudgeAdsRunning();
    seenKey.current = runKey;
  }, [runKey]);

  const every = pollEvery(ad);
  useEffect(() => {
    if (!every) return undefined;
    const t = setTimeout(refresh, every);
    return () => clearTimeout(t);
  }, [every, ad, refresh]);

  return { ad, error, setAd, refresh };
}
