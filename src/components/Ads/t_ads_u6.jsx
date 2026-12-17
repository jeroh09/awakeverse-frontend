// src/components/Ads/t_ads_u6.jsx
// U6: a filmed advert (contract sections 8, 9, 12) against sample 15005 SOLVARI summer: four
// scenes filmed (three moments in one call, then a label shot), people seen in full and their
// 24 hours passed, five new takes left. The board one step back from the finish, the clips, the
// film, new takes (and the people_new question), Stop.

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { callsOf, scenesSaid } from './adsStages';

jest.mock('../../contexts/UserContext', () => ({
  useUser: () => ({ user: { credits_balance: 1240 }, getSubscriptionInfo: () => null }),
}));
jest.mock('../../api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));

const F = require('./adsFixtures');
const api = require('./adsApi');
const AdsMode = require('./AdsMode').default;

beforeAll(() => {
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  window.HTMLMediaElement.prototype.pause = () => {};
});
beforeEach(() => {
  F.resetSamples();
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0, drawMs: 0, filmMs: 0, finishMs: 0, credits: 1240, keptHours: 24 });
});

const SLOW = { timeout: 4000 };
const adNow = async (id) => (await api.adsGet(id)).ad;
const card = (n) => screen.getByRole('button', { name: `Open scene ${n}` }).closest('.ads-sb-card');
const dock = () => document.querySelector('.ads-sb-dock');
const sheet = () => screen.getByRole('dialog', { name: /^Scene \d$/ });
const track = () => screen.getByRole('navigation', { name: 'Where this advert is' });
const openFilmed = async () => {
  window.history.replaceState(null, '', '/app#ads/ad/15005');
  render(<AdsMode />);
  fireEvent.click(await screen.findByRole('button', { name: 'Scenes and new takes' }));
  await screen.findByRole('heading', { name: 'Your scenes' });
  const panel = screen.getByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
  return panel;
};

describe('pieces', () => {
  test('callsOf: a run of moments is one call of at most 15 s and 8 pictures; a label or screen shot is its own', () => {
    const m = (n, seconds = 2) => ({ n, kind: 'montage', seconds });
    expect(callsOf([m(1), m(2), { n: 3, kind: 'label', seconds: 4 }, m(4), m(5)])).toEqual([[1, 2], [3], [4, 5]]);
    expect(callsOf([m(1, 6), m(2, 6), m(3, 6)])).toEqual([[1, 2], [3]]);
    expect(callsOf([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => m(n, 1.2)))).toEqual([[1, 2, 3, 4, 5, 6, 7, 8], [9]]);
  });
  test('scenesSaid', () => {
    expect(scenesSaid([4])).toBe('scene 4');
    expect(scenesSaid([3, 1, 2])).toBe('scenes 1–3');
    expect(scenesSaid([1, 3, 4])).toBe('scenes 1, 3 and 4');
  });
});

describe('a filmed advert', () => {
  test('opens on the finish; the board is one step back, from the button or the track', async () => {
    window.history.replaceState(null, '', '/app#ads/ad/15005');
    render(<AdsMode />);
    await screen.findByRole('button', { name: 'Scenes and new takes' });
    expect(screen.queryByRole('heading', { name: 'Your scenes' })).toBeNull();
    fireEvent.click(within(track()).getByRole('button', { name: /Shoot/ }));
    await screen.findByRole('heading', { name: 'Your scenes' });
    expect(within(track()).getByRole('button', { name: /Shoot/ }).getAttribute('aria-current')).toBe('step');
    fireEvent.click(within(track()).getByRole('button', { name: /Finish/ }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Your scenes' })).toBeNull());
    expect(within(track()).queryByRole('button', { name: /Talk/ })).toBeNull();   // talk is closed once filmed
  });

  test('the board: every clip on its card, New take on each, the takes left and the people’s 24 hours', async () => {
    await openFilmed();
    expect(screen.getByText('Shot. A new take of a scene is free: 5 left.')).toBeTruthy();
    expect(screen.getByText(/The 24 hours to keep the people have passed/)).toBeTruthy();
    [1, 2, 3, 4].forEach((n) => {
      expect(within(card(n)).getByText('Shot')).toBeTruthy();
      expect(within(card(n)).getByRole('button', { name: 'New take' })).toBeTruthy();
    });
    const clip = within(card(1)).getByLabelText('Scene 1: the clip');
    expect(clip.tagName).toBe('VIDEO');
    expect(clip.getAttribute('poster')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(dock().querySelector('.ads-sb-meter b').textContent).toBe('4 of 4 shot');
    expect(within(dock()).getByText('new takes left')).toBeTruthy();
    expect(within(dock()).getByRole('button', { name: 'Go to the finish →' })).toBeTruthy();
  });

  test('Watch the advert plays the film in a sheet', async () => {
    await openFilmed();
    fireEvent.click(screen.getByRole('button', { name: '▶ Watch the advert' }));
    const d = screen.getByRole('dialog', { name: 'The advert' });
    expect(d.querySelector('video').getAttribute('src')).toMatch(/solvari-summer-film/);
  });

  test('a scene’s sheet: the clip and the picture, and what a new take films', async () => {
    await openFilmed();
    fireEvent.click(screen.getByRole('button', { name: 'Open scene 2' }));
    const s = sheet();
    expect(within(s).getByLabelText('Scene 2: the clip').tagName).toBe('VIDEO');
    fireEvent.click(within(s).getByRole('button', { name: 'The picture' }));
    expect(within(s).getByAltText(/^Scene 2:/)).toBeTruthy();
    expect(within(s).getByText(/A new take shoots scene 2 again with the same picture, then the advert is joined again/)).toBeTruthy();
    expect(within(s).queryByLabelText('What should change?')).toBeNull();   // the pictures are fixed once filmed
  });

  test('a new take with people after their 24 hours: the server asks, Yes sends it again, and the take is made', async () => {
    await openFilmed();
    fireEvent.click(within(card(2)).getByRole('button', { name: 'New take' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Make a new take' }));
    const ask = within(sheet()).getByRole('group', { name: 'Make a new take?' });
    expect(within(ask).getByText('4 new takes will be left after this one.')).toBeTruthy();
    fireEvent.click(within(ask).getByRole('button', { name: 'Make the new take' }));
    const warn = await within(sheet()).findByText(/will bring new people. Say yes to go ahead/);
    expect((await adNow(15005)).reshoots_left).toBe(5);   // nothing started yet
    fireEvent.click(within(warn.closest('.ads-sb-warnbox')).getByRole('button', { name: 'Yes, go ahead' }));
    await waitFor(async () => expect((await adNow(15005)).reshoots_left).toBe(4), SLOW);
    await waitFor(async () => expect((await adNow(15005)).stage).toBe('finished'), SLOW);
    const ad = await adNow(15005);
    expect(ad.scenes[1].clip.url).toMatch(/take2/);   // only scene 2 is filmed again (17 Dec)
    expect([0, 2, 3].every((i) => !/take/.test(ad.scenes[i].clip.url))).toBe(true);
    expect(Date.parse(ad.people_kept_until)).toBeGreaterThan(Date.now());
  });

  test('a label shot’s new take never asks about people', async () => {
    await openFilmed();
    fireEvent.click(within(card(4)).getByRole('button', { name: 'New take' }));
    expect(within(sheet()).getByText(/A new take shoots scene 4 again/)).toBeTruthy();
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Make a new take' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Make the new take' }));
    await waitFor(async () => expect((await adNow(15005)).reshoots_left).toBe(4), SLOW);
    expect(document.querySelector('.ads-sb-warnbox')).toBeNull();
  });

  test('while a new take is made: its scenes say Filming…, the dock offers Stop; Stop keeps the take before', async () => {
    F.settings.filmMs = 60000;
    await openFilmed();
    fireEvent.click(within(card(4)).getByRole('button', { name: 'New take' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Make a new take' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Make the new take' }));
    await waitFor(() => expect(within(sheet()).getByText('Making the new take…')).toBeTruthy());
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Close' }));
    expect(within(card(4)).getByText('Shooting…')).toBeTruthy();
    expect(within(card(1)).getByRole('button', { name: 'New take' }).disabled).toBe(false);   // the sheet says to wait
    fireEvent.click(within(dock()).getByRole('button', { name: 'Stop the new take' }));
    await waitFor(() => expect(screen.getByText(/The new take was stopped. The take before is kept/)).toBeTruthy());
    expect(within(card(4)).getByText('Shot')).toBeTruthy();
    const ad = await adNow(15005);
    expect(ad.reshoots_left).toBe(5);
    expect(ad.scenes[3].clip.url).toMatch(/clip-15005-4\.mp4$/);
  });

  test('an advert with a new take being made opens on the board', async () => {
    F.settings.filmMs = 60000;
    await api.adsReshoot(15005, 4);
    window.history.replaceState(null, '', '/app#ads/ad/15005');
    render(<AdsMode />);
    await screen.findByRole('heading', { name: 'Your scenes' });
    expect(within(card(4)).getByText('Shooting…')).toBeTruthy();
    expect(within(dock()).getByText(/You can leave this page\./)).toBeTruthy();
  });

  test('a film made from the board finishes by itself, then the board can still be opened for new takes', async () => {
    jest.setTimeout(10000);
    window.history.replaceState(null, '', '/app#ads/ad/15003');
    render(<AdsMode />);
    await screen.findByRole('heading', { name: 'Your scenes' });
    await screen.findByText('credits');
    fireEvent.click(within(card(6)).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(card(6)).getByLabelText('Approved')).toBeTruthy());
    fireEvent.click(within(card(7)).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(dock()).getByRole('button', { name: 'Shoot the advert' }).disabled).toBe(false));
    fireEvent.click(within(dock()).getByRole('button', { name: 'Shoot the advert' }));
    fireEvent.click(within(dock()).getByRole('button', { name: 'Shoot now' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Scenes and new takes' }, SLOW));
    await screen.findByRole('heading', { name: 'Your scenes' });
    const panel = screen.getByRole('complementary', { name: 'Assistant' });
    await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
    await waitFor(() => expect(within(dock()).getByText(/^Shot/)).toBeTruthy(), { timeout: 5000 });   // the finish is done
    expect(within(track()).getByRole('button', { name: /Finish/ }).className).toMatch(/is-done/);
    expect(screen.getAllByRole('button', { name: 'New take' })).toHaveLength(7);
  });
});
