// src/components/Ads/IdeaCarousel.jsx
// The idea door, step 3: three ideas spread on one lit base, like cards fanned on a table (owner,
// 14 Dec). The one in the middle is full size; the two at the sides lean out but stay readable,
// and clicking one brings it to the middle. ‹ › and the arrow keys move too. In the middle: Use
// this (asks first, since it fixes the length and frame for good) and Redo this one. Copied from
// the old Ad setup's concepts, in the new look.

import React, { useEffect, useRef, useState } from 'react';

const APPEARS = {
  in_story: { label: 'In the story', tip: 'What you advertise is used inside the story' },
  hero_shot: { label: 'A hero shot', tip: 'A held, beautiful moment of the thing itself' },
  end_card_only: { label: 'On the end card', tip: 'The story carries the feeling; the brand lands on the end card' },
};
const STRIPS = [['#FFC43D', '#FF7A3D'], ['#FF4F8B', '#6E8BFF'], ['#2EC4B6', '#FFC43D'], ['#FF7A3D', '#FF4F8B'], ['#6E8BFF', '#2EC4B6']];

// Where card i sits when `mid` is in the middle: -1 left, 0 middle, 1 right (wrapping round, as
// on a table: with three ideas, each side always has one).
export function placeOfCard(i, mid, n) {
  if (n <= 1) return 0;
  if (n === 2) return i === mid ? 0 : (i < mid ? -1 : 1);
  const d = ((i - mid) % n + n) % n;
  return d === 0 ? 0 : d === 1 ? 1 : d === n - 1 ? -1 : 2;   // 2: out of sight (more than three)
}

function Strip({ i }) {
  const [a, b] = STRIPS[i % STRIPS.length];
  return (
    <svg viewBox="0 0 300 96" preserveAspectRatio="none" aria-hidden="true" className="ads-id-strip">
      <rect width="300" height="96" fill={a} />
      <path d="M0 70q60-40 120-10t180-30v66H0z" fill={b} />
      <circle cx={70 + (i % 3) * 80} cy="34" r="20" fill="#F5F5DC" opacity=".85" />
    </svg>
  );
}

export default function IdeaCarousel({ concepts, chosen, busy, locked, onUse, onRedo }) {
  const n = concepts.length;
  const [mid, setMid] = useState(() => (chosen != null ? chosen : Math.min(1, Math.max(0, n - 1))));
  const box = useRef(null);
  useEffect(() => { if (mid >= n && n) setMid(n - 1); }, [n, mid]);
  const move = (by) => setMid((m) => ((m + by) % n + n) % n);
  const waiting = !!busy;

  if (busy === 'pitch') {
    return (
      <div className="ads-id-car is-loading" aria-busy="true" aria-label="Pitching three ideas">
        <span className="ads-id-base" aria-hidden="true" />
        {[-1, 0, 1].map((d) => <div key={d} className={`ads-id-idea is-skel ${d === 0 ? 'is-mid' : 'is-side'}`} style={{ '--d': d }} />)}
        <p className="ads-id-pitching">Pitching three ideas… this can take up to a minute.</p>
      </div>
    );
  }

  return (
    <div className="ads-id-car" ref={box} tabIndex={0} role="group" aria-roledescription="carousel"
         aria-label={`Three ideas. Idea ${mid + 1} of ${n} is in the middle. Use the arrow keys to move between them.`}
         onKeyDown={(e) => {
           if (e.target !== box.current) return;
           if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
           if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
         }}>
      <span className="ads-id-base" aria-hidden="true" />
      {concepts.map((c, i) => {
        const d = placeOfCard(i, mid, n);
        const isMid = d === 0;
        const ap = APPEARS[c.appears] || APPEARS.in_story;
        const redoing = busy === `redo:${i}`;
        return (
          <article key={i} className={`ads-id-idea ${isMid ? 'is-mid' : 'is-side'}${d === 2 ? ' is-away' : ''}${chosen === i ? ' is-chosen' : ''}`}
                   style={{ '--d': d === 2 ? 0 : d }} role="group" aria-roledescription="slide"
                   aria-label={`Idea ${i + 1} of ${n}: ${c.title}`} aria-hidden={d === 2 || undefined}
                   onClick={isMid ? undefined : () => setMid(i)}>
            <Strip i={i} />
            {chosen === i && <span className="ads-id-got">Chosen</span>}
            {redoing ? <div className="ads-id-ib"><div className="ads-id-skelin" /><p className="ads-dim">A new idea is on its way…</p></div> : (
              <div className="ads-id-ib">
                <span className="ads-tag">Idea {i + 1}</span>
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
                  <button type="button" className={`ads-button is-sm${chosen === i ? '' : ' is-go'}`} tabIndex={isMid ? 0 : -1}
                          disabled={waiting || chosen === i} onClick={(e) => { e.stopPropagation(); onUse(i); }}
                          title={chosen === i ? 'This is the idea you chose' : locked ? 'Use this idea instead (the length and frame stay)' : 'Use this idea. It fixes the length and frame'}>
                    {busy === `choose:${i}` ? 'Choosing…' : chosen === i ? 'Chosen ✓' : 'Use this'}
                  </button>
                  <button type="button" className="ads-button is-sm" tabIndex={isMid ? 0 : -1} disabled={waiting}
                          onClick={(e) => { e.stopPropagation(); onRedo(i); }} title="Replace just this idea with a different one">Redo this one</button>
                </div>
            )}
          </article>
        );
      })}
      {n > 1 && (
        <>
          <button type="button" className="ads-id-nav is-l" onClick={() => move(-1)} aria-label="Previous idea">‹</button>
          <button type="button" className="ads-id-nav is-r" onClick={() => move(1)} aria-label="Next idea">›</button>
          <div className="ads-id-dots" aria-hidden="true">{concepts.map((_, i) => <i key={i} className={i === mid ? 'is-on' : ''} />)}</div>
        </>
      )}
    </div>
  );
}
