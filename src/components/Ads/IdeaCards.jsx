// src/components/Ads/IdeaCards.jsx
// The idea door, step 3: three ideas side by side, flat and the same height, so all three can be
// read at once (owner, 15 Dec: this replaces the fanned carousel, which hid the side cards). Each
// card: Use this (asks first, since it fixes the length and frame for good) and Redo. The chosen
// card gets a white ring and the others fade. On a phone the cards stack.

import React from 'react';

const APPEARS = {
  in_story: { label: 'In the story', tip: 'What you advertise is used inside the story' },
  hero_shot: { label: 'A hero shot', tip: 'A held, beautiful moment of the thing itself' },
  end_card_only: { label: 'On the end card', tip: 'The story carries the feeling; the brand lands on the end card' },
};
// Three colours for each card's band, in turn.
export const BANDS = [['#2F5233', '#94B447', '#D5E5A3'], ['#FF4F8B', '#6E8BFF', '#F4E1C1'], ['#FFC43D', '#FF7A3D', '#2EC4B6'],
  ['#1B1F3B', '#B0A8B9', '#E94F37'], ['#5E8C8F', '#A9C5C8', '#E7EFEF']];
export const Band = ({ i, className = 'ads-id-band' }) => (
  <span className={className} aria-hidden="true">{BANDS[i % BANDS.length].map((c) => <i key={c} style={{ background: c }} />)}</span>
);

export default function IdeaCards({ concepts, chosen, busy, locked, onUse, onRedo }) {
  const n = concepts.length;
  const waiting = !!busy;

  if (busy === 'pitch') {
    return (
      <div className="ads-id-ideas" aria-busy="true" role="group" aria-label="Three ideas, on their way">
        {[0, 1, 2].map((i) => <div key={i} className="ads-id-idea is-skel" />)}
        <p className="ads-id-pitching">Pitching three ideas… up to a minute.</p>
      </div>
    );
  }

  return (
    <div className={`ads-id-ideas${chosen != null ? ' has-chosen' : ''}`} role="group" aria-label="Three ideas">
      {concepts.map((c, i) => {
        const ap = APPEARS[c.appears] || APPEARS.in_story;
        const redoing = busy === `redo:${i}`;
        const isChosen = chosen === i;
        return (
          <article key={i} className={`ads-id-idea${isChosen ? ' is-chosen' : ''}`} role="group" aria-label={`Idea ${i + 1} of ${n}: ${c.title}`}>
            <Band i={i} />
            {redoing ? <div className="ads-id-ib"><div className="ads-id-skelin" /><p className="ads-dim">A new idea is on its way…</p></div> : (
              <div className="ads-id-ib">
                {isChosen ? <span className="ads-id-got">Chosen</span> : <span className="ads-id-n">Idea {i + 1}</span>}
                {c.from_idea && <span className="ads-id-fromyou">From your idea</span>}
                <h3>{c.title}</h3>
                <span className="ads-id-hook" title="What we see and hear in the first two seconds">{c.hook}</span>
                <p>{c.story}</p>
                <dl>
                  <dt>Shows it</dt><dd title={ap.tip}>{ap.label}</dd>
                  {c.lens && <><dt>Look</dt><dd>{c.lens}</dd></>}
                  {c.tone && <><dt>Tone</dt><dd>{c.tone}</dd></>}
                  {c.sound && <><dt>Sound</dt><dd>{c.sound}</dd></>}
                </dl>
                {c.why && <p className="ads-id-why"><b>Why it works:</b> {c.why}</p>}
              </div>
            )}
            {!redoing && (
              <div className="ads-id-acts">
                <button type="button" className={`ads-button is-sm${isChosen ? '' : ' is-go'}`}
                        disabled={waiting || isChosen} onClick={() => onUse(i)}
                        title={isChosen ? 'This is the idea you chose' : locked ? 'Use this idea instead (the length and frame stay)' : 'Use this idea. It fixes the length and frame'}>
                  {busy === `choose:${i}` ? 'Choosing…' : isChosen ? 'Chosen ✓' : 'Use this'}
                </button>
                {!isChosen && (
                  <button type="button" className="ads-button is-sm" disabled={waiting} onClick={() => onRedo(i)}
                          title="Replace just this idea with a different one">Redo</button>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
