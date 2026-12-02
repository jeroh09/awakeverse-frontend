// src/landing/hooks/useLandingSeason.js
//
// The landing page's season (2026-12-01). Same dates as the studio and Film
// (components/Film/useFilmSeason.js): by the visitor's own date, on by itself, off by
// itself. There is no switch on the landing page — visitors aren't signed in.
//
//   christmas   1 December – 6 January   red accent, white ink, snow, fairy lights
//
// While a landing screen using this hook is open, <body data-landing-season="christmas">
// is set; styles/season.css keys every Christmas rule off that attribute. Outside the
// season nothing is set and the page is exactly as before. Purely presentational.
//
// (Halloween has no landing look yet. To add one: a SEASONS entry here + its rules in
// season.css under body[data-landing-season="halloween"].)

import { useEffect } from 'react';
import '../styles/season.css';

const ATTR = 'data-landing-season';

const SEASONS = [
  { id: 'christmas', test: (d) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6) },
];

export function landingSeason(d = new Date()) {
  const s = SEASONS.find((x) => x.test(d));
  return s ? s.id : null;
}

// Counted, so two components using the hook never strip each other's attribute.
let users = 0;

export default function useLandingSeason() {
  const season = landingSeason();

  useEffect(() => {
    if (!season) return undefined;
    users += 1;
    document.body.setAttribute(ATTR, season);
    return () => {
      users = Math.max(0, users - 1);
      if (!users) document.body.removeAttribute(ATTR);
    };
  }, [season]);

  return season;   // 'christmas' | null
}