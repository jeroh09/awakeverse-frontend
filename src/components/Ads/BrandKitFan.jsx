// src/components/Ads/BrandKitFan.jsx
// The Brand kit on Start: a fan of paint chips that opens the Brand kit page, with a line on the
// default kit (new adverts start with it). The same fan is the picture at the top of that page.

import React, { useEffect, useState } from 'react';
import { adsBrandKits } from './adsApi';

export const KIT = [
  { key: 'colours', label: 'Colours', tone: 'pink', angle: -26 },
  { key: 'logo', label: 'Logo', tone: 'tang', angle: -9 },
  { key: 'products', label: 'Products', tone: 'sun', angle: 9 },
  { key: 'narrator', label: 'Narrator voice', tone: 'aqua', angle: 26 },
];

export function Fan({ big = false }) {
  return (
    <div className={`ads-fan${big ? ' is-big' : ''}`} aria-hidden="true">
      {KIT.map((k) => (
        <span key={k.key} className={`ads-fanchip tone-${k.tone}`} style={{ transform: `rotate(${k.angle}deg)` }}>
          <i /><span>{k.label.split(' ')[0]}</span>
        </span>
      ))}
      <span className="ads-pin" />
    </div>
  );
}

// One line on the kits: the default's name, or how to start. Says nothing while loading, or when
// kits aren't available on the server.
function useKitLine() {
  const [line, setLine] = useState('');
  useEffect(() => {
    let live = true;
    adsBrandKits().then((r) => {
      if (!live) return;
      const kits = (r && r.kits) || [];
      const def = kits.find((k) => k.is_default) || kits[0];
      setLine(def ? `New adverts start with ${def.name}.${kits.length > 1 ? ` ${kits.length} kits saved.` : ''}`
        : 'Save your logo, colours, products and narrator once, for every advert.');
    }, () => {});
    return () => { live = false; };
  }, []);
  return line;
}

export default function BrandKitFan({ onOpen }) {
  const line = useKitLine();
  return (
    <div className="ads-panel ads-kit">
      <div className="ads-panel-head"><h2>Brand kit</h2>
        <button type="button" className="ads-link" onClick={onOpen}>See the kit</button></div>
      <Fan />
      <p className="ads-kit-note">{line || 'Your logo, colours, products and narrator, kept for every advert.'}</p>
    </div>
  );
}
