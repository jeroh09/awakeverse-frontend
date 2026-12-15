// src/components/Ads/useAdsAvailable.js
// Is the Ad studio on for this user? GET /api/ads/available, once per page load: the answer is
// kept for the whole page, so the Header, ChatApp and the Ads view share one call. A 404 (the
// server's ADS_MODE off, or the user not on ADS_USERS) or any error means "off": today's app.
// With ADS_UI_ON false nothing is asked and the answer is always "off".

import { useEffect, useState } from 'react';
import { ADS_UI_ON } from './adsConfig';
import { adsAvailable } from './adsApi';
import { setLookLabels } from './adsStages';

let asked = null;
export function adsAvailableOnce() {
  if (!asked) {
    asked = adsAvailable().then((info) => {
      if (!info || info.on === false) return null;
      setLookLabels(info.look_labels);   // the looks' names, as the server gives them
      return info;
    }, () => null);
  }
  return asked;
}
export function forgetAdsAvailable() { asked = null; }   // for tests

// → { status: 'loading' | 'on' | 'off', info: the /available answer or null }
export default function useAdsAvailable() {
  const [state, setState] = useState(() => ({ status: ADS_UI_ON ? 'loading' : 'off', info: null }));
  useEffect(() => {
    if (!ADS_UI_ON) return undefined;
    let live = true;
    adsAvailableOnce().then((info) => { if (live) setState({ status: info ? 'on' : 'off', info }); });
    return () => { live = false; };
  }, []);
  return state;
}
