// src/components/Ads/CheckList.jsx
// The assistant's "Check" tab, on a story (contract section 2): the quick check read from the
// script. ✓ is fine; ! is something to look at, not always a block. Saving the script runs it
// again. Each item that has a place to fix it links there in one tap.

import React from 'react';

const GO = {
  voices: { label: 'Open Who speaks', tab: 'cast' },
  people: { label: 'Open Who speaks', tab: 'cast' },
  small_text: { label: 'Open Words', tab: 'words' },
  form: { label: 'Ask the assistant', ask: 'Please set my words out as scenes. Keep my words as they are.' },
  scenes: { label: 'Ask the assistant', ask: 'The scenes are out of date. What should I do?' },
};

export default function CheckList({ ad, onTab, onAsk, streaming = false }) {
  const items = ad.check || [];
  const toLook = items.filter((c) => !c.ok).length;
  return (
    <div className="ads-ck">
      <p className="ads-as-lead">What to look at before planning. Saving the script runs the check again.</p>
      {items.length === 0 && <div className="ads-as-hello">Nothing to check yet. Save your script and the check runs.</div>}
      {items.length > 0 && toLook === 0 && <div className="ads-ck-clear">All clear. Plan the scenes when you’re ready.</div>}
      {items.map((c) => {
        const go = !c.ok && GO[c.key];
        return (
          <div key={c.key} className={`ads-ck-item tone-${c.ok ? 'aqua' : 'sun'}`}>
            <i aria-hidden="true">{c.ok ? '✓' : '!'}</i>
            <div>
              <b>{c.title}</b>
              <span>{c.text}</span>
              {go && (
                <button type="button" className="ads-link" disabled={!!go.ask && streaming}
                        onClick={() => (go.ask ? onAsk(go.ask) : onTab(go.tab))}>{go.label}</button>
              )}
            </div>
            <span className="ads-bk-sr">{c.ok ? 'Fine' : 'To look at'}</span>
          </div>
        );
      })}
    </div>
  );
}
