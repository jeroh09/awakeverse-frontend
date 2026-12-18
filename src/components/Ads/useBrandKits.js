// src/components/Ads/useBrandKits.js
// The account's brand kits (contract section 11): load them, make one, change one, delete one, and
// the kit's logo and pictures. A change shows at once and is saved; if the server says no, it goes
// back and the reason is shown. `status` is what the page says next to the kit's name.
// A kit's own photo is checked after it arrives (status "checking"): while any is, that kit is
// fetched again every second until the check is done (contract section 11, step 8b).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  adsAddKitPicture, adsBrandKits, adsCheckKitPicture, adsCreateKit, adsDeleteKit, adsDeleteKitLogo, adsDeleteKitPicture,
  adsError, adsGetKit, adsKitLogo, adsKitUpload, adsPatchKit, adsRenameKitPicture,
} from './adsApi';

// A PATCH body laid over a kit, as the server will: words and finish are merged, not replaced.
export function mergeKit(kit, body) {
  const next = { ...kit, ...body, is_default: body.is_default === true ? true : kit.is_default };
  if (body.words) next.words = { ...(kit.words || {}), ...body.words };
  if (body.finish) next.finish = { ...(kit.finish || {}), ...body.finish };
  return next;
}
const codeOf = (e) => e && e.response && e.response.data && e.response.data.code;

export default function useBrandKits() {
  const [kits, setKits] = useState([]);
  const [max, setMax] = useState(20);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);   // 503 brand_kits_unavailable
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(0);
  const [saved, setSaved] = useState(false);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);

  const putKit = useCallback((kit) => {
    if (!kit) return;
    setKits((list) => {
      const others = list.filter((k) => k.id !== kit.id).map((k) => (kit.is_default ? { ...k, is_default: false } : k));
      const at = list.findIndex((k) => k.id === kit.id);
      const next = [...others];
      next.splice(at < 0 ? next.length : at, 0, kit);
      return next;
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await adsBrandKits();
      if (!live.current) return;
      setKits(Array.isArray(r && r.kits) ? r.kits : []);
      if (r && r.max) setMax(r.max);
      setUnavailable(false); setError(null);
    } catch (e) {
      if (!live.current) return;
      if (codeOf(e) === 'brand_kits_unavailable') setUnavailable(true);
      else setError(adsError(e, 'Your brand kits could not be loaded. Please try again.'));
    } finally {
      if (live.current) setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  // Kits with a photo being checked, fetched again every second until the checks are done.
  const checking = kits.filter((k) => (k.pictures || []).some((p) => p.status === 'checking')).map((k) => k.id).join(',');
  useEffect(() => {
    if (!checking) return undefined;
    const t = setTimeout(async () => {
      for (const kid of checking.split(',')) {
        try {
          const r = await adsGetKit(Number(kid));
          if (live.current && r && r.kit) putKit(r.kit);
        } catch (e) { /* the next look tries again */ }
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [checking, kits, putKit]);

  // Run one save: counts as pending, shows "Saved" after, keeps the reason when it fails.
  const run = useCallback(async (work, fallback) => {
    setPending((n) => n + 1); setSaved(false); setError(null);
    try {
      const r = await work();
      if (live.current) setSaved(true);
      return r;
    } catch (e) {
      if (live.current) setError(adsError(e, fallback));
      return null;
    } finally {
      if (live.current) setPending((n) => n - 1);
    }
  }, []);

  const create = useCallback(async (body) => {
    const r = await run(() => adsCreateKit(body), 'The kit could not be made. Please try again.');
    if (r && r.kit) { await refresh(); return r.kit; }
    return null;
  }, [run, refresh]);

  // Shown at once; put back if the server says no.
  const patch = useCallback(async (kid, body) => {
    const before = kits.find((k) => k.id === kid);
    if (!before) return null;
    putKit(mergeKit(before, body));
    const r = await run(() => adsPatchKit(kid, body), 'That change could not be saved. Please try again.');
    if (r && r.kit) { putKit(r.kit); if (body.is_default) refresh(); return r.kit; }
    if (live.current) putKit(before);
    return null;
  }, [kits, putKit, run, refresh]);

  const remove = useCallback(async (kid) => {
    const r = await run(async () => { await adsDeleteKit(kid); return true; }, 'The kit could not be deleted. Please try again.');
    if (r) await refresh();
    return !!r;
  }, [run, refresh]);

  const withKit = useCallback((call, fallback) => async (...args) => {
    const r = await run(() => call(...args), fallback);
    if (r && r.kit) { putKit(r.kit); return r; }
    return null;
  }, [run, putKit]);

  const files = useMemo(() => ({
    setLogo: withKit(adsKitLogo, 'The logo could not be saved. Please try again.'),
    dropLogo: withKit(adsDeleteKitLogo, 'The logo could not be removed. Please try again.'),
    addPicture: withKit(adsAddKitPicture, 'The picture could not be kept. Please try again.'),
    uploadPicture: withKit(adsKitUpload, 'The photo could not be added. Please try again.'),
    checkPicture: withKit(adsCheckKitPicture, 'The photo could not be checked again. Please try again.'),
    renamePicture: withKit(adsRenameKitPicture, 'The name could not be saved. Please try again.'),
    removePicture: withKit(adsDeleteKitPicture, 'The picture could not be removed. Please try again.'),
  }), [withKit]);

  const status = pending > 0 ? 'saving' : error ? 'error' : saved ? 'saved' : 'idle';
  return {
    kits, max, loading, unavailable, error, status, refresh, create, patch, remove, ...files,
    clearError: () => setError(null),
  };
}
