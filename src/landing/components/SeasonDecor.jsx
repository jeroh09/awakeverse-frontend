// src/landing/components/SeasonDecor.jsx
//
// Christmas decorations for the hero (2026-12-01). Presentational only; rendered by
// HeroSection while useLandingSeason() returns 'christmas'. Styles: styles/season.css.
//
//   <HeroSnow />     white flecks drifting down across the whole hero section, over the
//                    stage picture but under the input deck and buttons. Hidden for
//                    visitors who prefer reduced motion.
//   <StageLights />  a string of fairy lights along the top edge of the stage picture.
//                    The bulbs come in four groups, one above each set (Chat · Podcast ·
//                    Film · Earn); each group brightens while its set's spotlight is on
//                    (same 12 s loop and 3 s beats as StageHero), so the lights follow
//                    the show.
//   <SeasonTag />    an ivory gift tag (brand ivory) hanging from the end of the light
//                    string at the far right of the stage, mostly in the margin beside it,
//                    swaying a little. It carries the December line and links to Sign Up.
//                    On phones it sits under the stage instead (right-aligned).

import React from 'react';
import { Link } from 'react-router-dom';

// A fixed pseudo-random sequence, so the snow looks the same on every visit and
// nothing changes between renders.
function seq(n, seed) {
  let x = seed;
  return Array.from({ length: n }, () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  });
}

const FLAKES = (() => {
  const r = seq(52 * 5, 7);
  return Array.from({ length: 52 }, (_, i) => ({
    left: `${(r[i * 5] * 100).toFixed(1)}%`,
    size: `${(1.6 + r[i * 5 + 1] * 2.6).toFixed(1)}px`,
    dur: `${(9 + r[i * 5 + 2] * 9).toFixed(1)}s`,
    delay: `${(-r[i * 5 + 3] * 18).toFixed(1)}s`,
    drift: `${Math.round((r[i * 5 + 4] - 0.5) * 70)}px`,
  }));
})();

export function HeroSnow() {
  return (
    <div className="season-snow" aria-hidden="true">
      {FLAKES.map((f, i) => (
        <i key={i} style={{ left: f.left, '--s': f.size, '--d': f.dur, '--dl': f.delay, '--dx': f.drift }} />
      ))}
    </div>
  );
}

// 28 bulbs hanging from a wire with 8 scallops. Each bulb sits on the curve:
// y = top + sag · (1 − (2t − 1)²) within its scallop.
const BULBS = 28;
const SCALLOPS = 8;
const SAG = 12;          // px
const COLOURS = ['warm', 'red', 'white'];
const LIGHTS = Array.from({ length: BULBS }, (_, i) => {
  const t = (i + 0.5) / BULBS;
  const local = t * SCALLOPS - Math.floor(t * SCALLOPS);
  return {
    left: `${(t * 100).toFixed(2)}%`,
    top: `${(4 + SAG * (1 - (2 * local - 1) ** 2)).toFixed(1)}px`,
    group: Math.min(3, Math.floor(t * 4)),   // which set it hangs over
    colour: COLOURS[i % 3],
  };
});
const WIRE = Array.from({ length: SCALLOPS }, (_, i) => {
  const x0 = (i * 100) / SCALLOPS;
  const x1 = ((i + 1) * 100) / SCALLOPS;
  return `Q${(x0 + x1) / 2} ${4 + 2 * SAG} ${x1} 4`;
}).join(' ');

export function StageLights() {
  return (
    <div className="season-lights" aria-hidden="true">
      <svg viewBox="0 0 100 34" preserveAspectRatio="none">
        <path d={`M0 4 ${WIRE}`} vectorEffect="non-scaling-stroke" />
      </svg>
      {LIGHTS.map((b, i) => (
        <span key={i} className={`season-bulb is-${b.colour} g${b.group}`} style={{ left: b.left, top: b.top }} />
      ))}
    </div>
  );
}

// ── the gift tag ─────────────────────────────────────────────────────────────
// Owner's words (2026-12-01): "This December. Make a Christmas Short. A Christmas Ad &
// A Year-end Podcast." Shown in December only (HeroSection decides).
const TAG_LINE = 'This December. Make a Christmas Short. A Christmas Ad & A Year-end Podcast.';

const IconReel = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="7" r="1.6" />
    <circle cx="12" cy="17" r="1.6" /><circle cx="7" cy="12" r="1.6" /><circle cx="17" cy="12" r="1.6" />
  </svg>
);
const IconAd = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 10v4h3l7 4V6L7 10H4z" /><path d="M17.5 9.5a3.5 3.5 0 0 1 0 5" /><path d="M8 14l1 5h2.5l-1-4.4" />
  </svg>
);
const IconMic = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0" /><path d="M12 17.5V21" />
  </svg>
);

export function SeasonTag({ to = '/register' }) {
  return (
    <>
      {/* the light string carries on past the frame to the tag's hook */}
      <svg className="season-tag-wire" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 4 Q55 26 100 16" vectorEffect="non-scaling-stroke" />
      </svg>
      <Link to={to} className="season-tag" aria-label={TAG_LINE}>
        <span className="season-tag__string" aria-hidden="true" />
        <span className="season-tag__card" aria-hidden="true">
          <span className="season-tag__hole" />
          <span className="season-tag__k"><small>This</small>December.</span>
          <span className="season-tag__m">Make</span>
          <span className="season-tag__list">
            <span><IconReel />A Christmas Short</span>
            <span><IconAd />A Christmas Ad</span>
            <span><IconMic />A Year-end Podcast</span>
          </span>
          <span className="season-tag__go">Start yours<b>→</b></span>
        </span>
      </Link>
    </>
  );
}