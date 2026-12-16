// src/components/Ads/PlanFoot.jsx
// The foot of a talk screen: "Plan the scenes →" (contract section 7). Free: a text model writes
// one scene per VISUAL: block of the script, and nothing is drawn. The advert then moves to the
// board. If the words aren't set out as scenes yet, the server says so (409 not_ready) in plain words.
// The cut style can be chosen here too, before planning, so the planner plans for it (cuts contract).

import React, { useState } from 'react';
import { adsError, adsPlanScenes } from './adsApi';
import { CutStyleSelect } from './CutParts';

export default function PlanFoot({ ad, setAd, onTold = () => {}, blocked = null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const plan = async () => {
    setBusy(true); setError(null);
    try {
      const r = await adsPlanScenes(ad.id);
      onTold((r && r.told) || []);
      if (r && r.ad) setAd(r.ad);
    } catch (e) {
      setError(adsError(e, 'The scenes couldn’t be planned. Please try again.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ads-tk-foot">
      <span>{blocked || 'Planning the scenes is free. Nothing is drawn yet.'}</span>
      <CutStyleSelect ad={ad} setAd={setAd} />
      <button type="button" className="ads-button is-go" onClick={plan} disabled={busy || !!blocked}>
        {busy ? 'Planning…' : 'Plan the scenes →'}
      </button>
      {error && <div className="ads-alert" role="alert">{error}</div>}
    </div>
  );
}
