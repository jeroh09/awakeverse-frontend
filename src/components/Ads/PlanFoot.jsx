// src/components/Ads/PlanFoot.jsx
// The foot of a talk screen: "Plan the scenes →" (contract section 7). Free: a text model writes
// one scene per VISUAL: block of the script, and nothing is drawn. The advert then moves to the
// board. If the words aren't set out as scenes yet, the server says so (409 not_ready) in plain words.
// The cut style is chosen in the bar's Cut menu, before planning too, so the planner plans for it.
// On an advert's page the button sits at the end of the bar (owner, 17 Dec: everything but the work
// goes into the one bar), through BarSlot; without a bar it is the screen's foot, as before.

import React, { useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { adsError, adsPlanScenes } from './adsApi';
import { BarSlot } from './CommandBar';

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
  const slot = useContext(BarSlot);
  const button = (
    <button type="button" className="ads-button is-go" onClick={plan} disabled={busy || !!blocked}
            title={blocked || 'Planning the scenes is free. Nothing is drawn yet.'}>
      {busy ? 'Planning…' : 'Plan the scenes →'}
    </button>
  );
  if (slot) {
    return createPortal(
      <>
        {blocked && <span className="ads-cmd-need">{blocked}</span>}
        {button}
        {error && <div className="ads-alert ads-cmd-err" role="alert">{error}</div>}
      </>,
      slot,
    );
  }
  return (
    <div className="ads-tk-foot">
      <span>{blocked || 'Planning the scenes is free. Nothing is drawn yet.'}</span>
      {button}
      {error && <div className="ads-alert" role="alert">{error}</div>}
    </div>
  );
}
