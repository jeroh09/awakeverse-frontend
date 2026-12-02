// src/components/Film/useFilmSeason.js
// NOCTURNE GLASS (2026-10-19; Christmas added 2026-10-20) — the Film + Studio look switches.
//
// Two attributes on <body>, both pure CSS hooks (nothing reads them in JS):
//   data-film-ui="nocturne"       while any Film or Studio screen using this hook is open — lets
//                                 the portalled pop-ups take the glass look without any change
//                                 to those components.
//   data-film-season="halloween"  1 October – 2 November   (pumpkin, embers)
//   data-film-season="christmas"  1 December – 6 January   (red, snow)
//                                 by the user's local date, unless the user switched that
//                                 season off; the choice is remembered in this browser, per
//                                 season. Outside both seasons nothing happens.
// Both are removed when the last screen using the hook closes, so no other page is touched.
// Purely presentational — no film, chat, credit or render state is read or written.

import { useCallback, useEffect, useState } from 'react';
// The pop-ups' glass (New film, Ad setup, the end-card picker, the series pop-ups, the
// credits card). Loaded here because every Film screen that can open a pop-up uses this
// hook; its rules only apply while <body data-film-ui="nocturne"> is set.
import './FilmNocturnePopups.css';

const SEASON_ATTR = 'data-film-season';
const UI_ATTR = 'data-film-ui';

// The seasons. Each keeps its own saved choice ('on' | 'off'; absent = on). Halloween keeps
// the original key, so a choice saved before Christmas existed still counts.
const SEASONS = [
  { id: 'halloween', label: 'Halloween', ends: '2 November', prefKey: 'awakeverse.filmSeason',
    test: (d) => d.getMonth() === 9 || (d.getMonth() === 10 && d.getDate() <= 2) },
  { id: 'christmas', label: 'Christmas', ends: '6 January', prefKey: 'awakeverse.filmSeason.christmas',
    test: (d) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6) },
];

// How many open screens want each attribute (My Films, the workspace and the studio each use
// the hook; counting means one closing never strips the look from another still open).
let uiUsers = 0;
let seasonUsers = 0;

export function currentSeason(d = new Date()) {
  return SEASONS.find((s) => s.test(d)) || null;
}

export function inHalloweenWindow(d = new Date()) {
  return SEASONS[0].test(d);
}

const readPref = (key) => {
  if (!key) return null;
  try { return window.localStorage.getItem(key); } catch (_) { return null; }   // private mode
};

export default function useFilmSeason() {
  const season = currentSeason();
  const id = season ? season.id : null;
  const prefKey = season ? season.prefKey : null;
  const inWindow = !!season;
  const [pref, setPref] = useState(() => readPref(prefKey));
  const on = inWindow && pref !== 'off';

  // the season can change while a screen stays open (midnight on 30 November → 1 December):
  // read that season's own saved choice
  useEffect(() => { setPref(readPref(prefKey)); }, [prefKey]);

  useEffect(() => {
    uiUsers += 1;
    document.body.setAttribute(UI_ATTR, 'nocturne');
    return () => {
      uiUsers = Math.max(0, uiUsers - 1);
      if (!uiUsers) document.body.removeAttribute(UI_ATTR);
    };
  }, []);

  useEffect(() => {
    if (!on || !id) return undefined;
    seasonUsers += 1;
    document.body.setAttribute(SEASON_ATTR, id);
    return () => {
      seasonUsers = Math.max(0, seasonUsers - 1);
      if (!seasonUsers) document.body.removeAttribute(SEASON_ATTR);
    };
  }, [on, id]);

  const toggle = useCallback(() => {
    if (!prefKey) return;
    setPref((p) => {
      const next = p !== 'off' ? 'off' : 'on';
      try { window.localStorage.setItem(prefKey, next); } catch (_) { /* private mode */ }
      return next;
    });
  }, [prefKey]);

  return {
    inWindow, on, toggle,
    id,                                          // 'halloween' | 'christmas' | null
    label: season ? season.label : '',           // 'Halloween' | 'Christmas'
    ends: season ? season.ends : '',             // '2 November' | '6 January'
  };
}