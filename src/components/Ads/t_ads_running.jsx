// src/components/Ads/t_ads_running.jsx
// The app-wide bar for adverts being made (17 Dec 2026): GET /api/ads/running, the bar's lines,
// how an advert that leaves the list ended, going back to the very advert from anywhere (AdsMode
// mounting, or already open), leaving out the advert on screen, the nudge from an open advert,
// and the samples' own answer.

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

jest.mock('../../contexts/UserContext', () => ({
  useUser: () => ({ user: { credits_balance: 1240 }, getSubscriptionInfo: () => null }),
}));
jest.mock('../../api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));

const F = require('./adsFixtures');
const api = require('./adsApi');
const avail = require('./useAdsAvailable');
const R = require('./useAdsRunning');
const AdsRunningBar = require('./AdsRunningBar').default;
const { runningLine, endedLine, percentOf } = require('./AdsRunningBar');
const AdsMode = require('./AdsMode').default;

const FILMING = { id: 15003, title: 'TALVO, bought in its own shop', stage: 'shooting', ratio: '9:16', look: 'photoreal',
  thumbnail_url: 'https://cdn.test/t.png', job: { id: 90001, kind: 'shoot', status: 'processing', progress: 0.5, message: 'Filming your scenes' },
  scenes: { done: 2, total: 3 } };
const DRAWING = { id: 15010, title: 'VERDO', stage: 'scene_review', ratio: '9:16', look: 'anime', thumbnail_url: null,
  job: { id: 4, kind: 'draw', status: 'processing', progress: 0.25, message: 'Drawing' }, scenes: null };

let spies = [];
const spy = (name, impl) => { const s = jest.spyOn(api, name).mockImplementation(impl); spies.push(s); return s; };
const nudge = () => act(async () => { R.nudgeAdsRunning(); await new Promise((r) => setTimeout(r, 0)); });

beforeAll(() => {
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  window.HTMLMediaElement.prototype.pause = () => {};
});
beforeEach(() => {
  F.resetSamples();
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0, drawMs: 0, filmMs: 0, finishMs: 0, credits: 1240 });
  avail.forgetAdsAvailable();
  R.setOpenAdvert(null);
  R.takePendingOpen();
  window.history.replaceState(null, '', '/app');
});
afterEach(() => { spies.forEach((s) => s.mockRestore()); spies = []; });

describe('the lines', () => {
  test('filming counts scenes; drawing shows its percent; queued says so', () => {
    expect(runningLine(FILMING)).toEqual({ verb: 'Filming', detail: '2 of 3 scenes filmed' });
    expect(percentOf(FILMING)).toBe(67);
    expect(runningLine(DRAWING)).toEqual({ verb: 'Drawing pictures', detail: '25%' });
    expect(runningLine({ job: { kind: 'finish', status: 'queued' } })).toEqual({ verb: 'Finishing', detail: 'Waiting to start' });
    expect(runningLine({ job: { kind: 'reshoot', status: 'processing' }, scenes: { done: 0, total: 1 } }).detail).toBe('0 of 1 scene filmed');
  });
  test('how it ended: ready, pictures ready, stopped, failed; still going is nothing', () => {
    const last = { id: 1, title: 'X', thumbnail_url: 'u', job: { kind: 'shoot' } };
    expect(R.endingOf({ id: 1, title: 'X', stage: 'finished', job: { kind: 'finish', status: 'complete' } }, last).outcome).toBe('ready');
    expect(R.endingOf({ id: 1, title: 'X', stage: 'finishing', job: { kind: 'finish', status: 'processing' } }, last)).toBeNull();
    expect(R.endingOf({ id: 1, title: 'X', stage: 'scene_review', job: { kind: 'shoot', status: 'failed', error: 'The studio machine couldn’t be reached.' } }, last))
      .toMatchObject({ outcome: 'failed', note: 'The studio machine couldn’t be reached.', thumbnail_url: 'u' });
    expect(R.endingOf({ id: 1, title: 'X', stage: 'scene_review', job: { kind: 'shoot', status: 'stopped', message: 'Paid for 6 s' } }, last))
      .toMatchObject({ outcome: 'stopped', note: 'Paid for 6 s' });
    expect(R.endingOf(null, last)).toBeNull();
    expect(endedLine({ outcome: 'ready', kind: 'draw' }).verb).toBe('Pictures ready');
    expect(endedLine({ outcome: 'ready', kind: 'finish' }).verb).toBe('Ready to watch');
    expect(endedLine({ outcome: 'failed', note: 'n' })).toEqual({ verb: 'Didn’t finish', detail: 'n' });
  });
});

describe('the bar', () => {
  test('nothing being made: no bar', async () => {
    const run = spy('adsRunning', () => Promise.resolve({ ads: [], poll_ms: 20000 }));
    const { container } = render(<AdsRunningBar onOpen={() => {}} />);
    await waitFor(() => expect(run).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });

  test('an account without the Ad studio: never asks, no bar', async () => {
    spy('adsAvailable', () => Promise.reject(Object.assign(new Error('404'), { response: { status: 404 } })));
    const run = spy('adsRunning', () => Promise.resolve({ ads: [FILMING] }));
    const { container } = render(<AdsRunningBar onOpen={() => {}} />);
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(run).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe('');
  });

  test('a 404 from /running hides it for good', async () => {
    const run = spy('adsRunning', () => Promise.reject(Object.assign(new Error('404'), { response: { status: 404 } })));
    const { container } = render(<AdsRunningBar onOpen={() => {}} />);
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    await nudge();
    expect(run).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).toBe('');
  });

  test('filming: one line with the title and the scene count; pressing it goes back to that advert', async () => {
    spy('adsRunning', () => Promise.resolve({ ads: [FILMING, DRAWING], poll_ms: 5000 }));
    const onOpen = jest.fn();
    render(<AdsRunningBar onOpen={onOpen} />);
    const row = await screen.findByRole('button', { name: /Filming “TALVO, bought in its own shop” 2 of 3 scenes filmed/ });
    expect(screen.queryByText('“VERDO”')).toBeNull();                       // one line at a time
    fireEvent.click(screen.getByRole('button', { name: '+1 more' }));
    expect(screen.getByText('“VERDO”')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show less' }).getAttribute('aria-expanded')).toBe('true');
    const heard = [];
    const hear = (e) => heard.push(e.detail.id);
    window.addEventListener(R.ADS_OPEN_EVENT, hear);
    fireEvent.click(row);
    window.removeEventListener(R.ADS_OPEN_EVENT, hear);
    expect(onOpen).toHaveBeenCalledWith(15003);
    expect(heard).toEqual([15003]);
    expect(window.location.hash).toBe('#ads/ad/15003');
    expect(R.takePendingOpen()).toBe(15003);
  });

  test('shares the podcast pill\'s corner: lifted above it while that pill shows', async () => {
    spy('adsRunning', () => Promise.resolve({ ads: [FILMING] }));
    const { container, rerender } = render(<AdsRunningBar onOpen={() => {}} />);
    await screen.findByText('Filming');
    expect(container.firstChild.className).toBe('ads-run');
    rerender(<AdsRunningBar onOpen={() => {}} abovePill />);
    expect(container.firstChild.className).toBe('ads-run is-above');
  });

  test('when it leaves the list: how it ended, until closed', async () => {
    let now = [FILMING];
    spy('adsRunning', () => Promise.resolve({ ads: now, poll_ms: 5000 }));
    const get = spy('adsGet', () => Promise.resolve({ ad: { id: 15003, title: 'TALVO, bought in its own shop', stage: 'scene_review',
      job: { id: 90001, kind: 'shoot', status: 'failed', error: 'The studio machine couldn’t be reached, so scene 3 wasn’t filmed.' } } }));
    render(<AdsRunningBar onOpen={() => {}} />);
    await screen.findByText('Filming');
    now = [];
    await nudge();
    await screen.findByText('Didn’t finish');
    expect(get).toHaveBeenCalledWith(15003);
    expect(screen.getByText('The studio machine couldn’t be reached, so scene 3 wasn’t filmed.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close the note about TALVO, bought in its own shop' }));
    expect(screen.queryByText('Didn’t finish')).toBeNull();
  });

  test('a shoot that hands on to the finish is not called ended: it shows again as finishing', async () => {
    let now = [FILMING];
    spy('adsRunning', () => Promise.resolve({ ads: now }));
    spy('adsGet', () => Promise.resolve({ ad: { id: 15003, title: 'T', stage: 'finishing', job: { kind: 'finish', status: 'processing' } } }));
    render(<AdsRunningBar onOpen={() => {}} />);
    await screen.findByText('Filming');
    now = [];
    await nudge();
    await act(() => new Promise((r) => setTimeout(r, 10)));
    expect(screen.queryByText('Didn’t finish')).toBeNull();
    expect(screen.queryByText('Ready to watch')).toBeNull();
    now = [{ ...FILMING, stage: 'finishing', scenes: null, job: { id: 90001, kind: 'finish', status: 'processing', progress: 0.3 } }];
    await nudge();
    await screen.findByText('Finishing');
  });

  test('the advert on screen is left out while the Ads view shows; shown again elsewhere', async () => {
    spy('adsRunning', () => Promise.resolve({ ads: [FILMING] }));
    const host = document.createElement('div');
    host.className = 'ads-root';
    document.body.appendChild(host);
    const rects = jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function rect() {
      return this === host && host.isConnected ? [{}] : [];
    });
    act(() => R.setOpenAdvert(15003));
    const { container } = render(<AdsRunningBar onOpen={() => {}} />);
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(container.innerHTML).toBe('');
    host.remove();                        // the user went to another view; Ads may stay mounted
    await nudge();
    await screen.findByText('Filming');
    rects.mockRestore();
  });
});

describe('back in the Ad studio', () => {
  test('Ads mounting after the bar was pressed opens that advert, not Start', async () => {
    spy('adsRunning', () => Promise.resolve({ ads: [] }));
    R.openAdvertFromBar(15005);
    window.history.replaceState(null, '', '/app#ads');     // even if the app rewrote the address
    render(<AdsMode />);
    expect(await screen.findByRole('heading', { name: 'SOLVARI summer' })).toBeTruthy();
    expect(R.getOpenAdvert()).toBe(15005);
    expect(window.location.hash).toBe('#ads/ad/15005');   // written back, so a reload comes back here
  });

  test('Ads already open on another page: the bar opens the advert there', async () => {
    render(<AdsMode />);
    await act(() => new Promise((r) => setTimeout(r, 10)));
    expect(R.getOpenAdvert()).toBeNull();
    act(() => { R.openAdvertFromBar(15005); });
    expect(await screen.findByRole('heading', { name: 'SOLVARI summer' })).toBeTruthy();
    expect(R.getOpenAdvert()).toBe(15005);
    expect(R.takePendingOpen()).toBeNull();      // used, so a later visit to Ads starts as usual
    expect(window.location.hash).toBe('#ads/ad/15005');
  });

  test('a reload of #ads/ad/<id> still opens it (nothing pending)', async () => {
    window.history.replaceState(null, '', '/app#ads/ad/15005');
    const { unmount } = render(<AdsMode />);
    expect(await screen.findByRole('heading', { name: 'SOLVARI summer' })).toBeTruthy();
    unmount();
    expect(R.getOpenAdvert()).toBeNull();
  });
});

describe('the samples and the open advert', () => {
  test('the samples answer /running in the server’s shape, with a filming count', async () => {
    const keys = ['id', 'job', 'look', 'ratio', 'scenes', 'stage', 'thumbnail_url', 'title'];
    let r = await api.adsRunning();
    const before = r.ads.map((x) => x.id);
    r.ads.forEach((x) => expect(Object.keys(x).sort()).toEqual(keys));
    expect(r.poll_ms).toBe(r.ads.length ? 5000 : 20000);
    await api.adsShoot(15003).catch(() => null);
    const ad = (await api.adsGet(15003)).ad;
    r = await api.adsRunning();
    if (ad.job && ['queued', 'processing'].includes(ad.job.status)) {
      const it = r.ads.find((x) => x.id === 15003);
      expect(Object.keys(it).sort()).toEqual(keys);
      expect(it.job.kind).toBe('shoot');
      expect(it.scenes.total).toBeGreaterThan(0);
      expect(r.poll_ms).toBe(5000);
    } else {
      expect(r.ads.map((x) => x.id)).toEqual(before);
    }
  });

  test('an open advert tells the bar at once when its job starts or ends', () => {
    const useAd = require('./useAd').default;
    const seen = [];
    const hear = () => seen.push(1);
    window.addEventListener(R.ADS_JOB_EVENT, hear);
    let ad = { id: 1, studio: true, job: null };
    spy('adsGet', () => Promise.resolve({ ad }));
    function Probe({ set }) { const h = useAd(1); set.current = h.setAd; return null; }
    const set = { current: null };
    render(<Probe set={set} />);
    act(() => set.current({ id: 1, studio: true, job: null }));
    const before = seen.length;
    act(() => set.current({ id: 1, studio: true, job: { id: 7, kind: 'shoot', status: 'processing' } }));
    expect(seen.length).toBe(before + 1);
    act(() => set.current({ id: 1, studio: true, job: { id: 7, kind: 'shoot', status: 'processing', progress: 0.5 } }));
    expect(seen.length).toBe(before + 1);            // progress alone: no nudge
    act(() => set.current({ id: 1, studio: true, job: { id: 7, kind: 'shoot', status: 'failed' } }));
    expect(seen.length).toBe(before + 2);
    window.removeEventListener(R.ADS_JOB_EVENT, hear);
  });
});
