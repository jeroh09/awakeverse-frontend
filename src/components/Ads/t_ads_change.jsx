// src/components/Ads/t_ads_change.jsx
// Changing a scene after the advert is filmed, the shelf kept fresh, and the job's own words
// (UX note of 17 Dec 2026), against the sample adverts: 15005 SOLVARI summer (filmed, finished,
// people kept until two hours ago) and 15004 VERDO plant care (being filmed).

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { SHELF_POLL, cardWorking } from './useAds';
import AdPoster from './AdPoster';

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
const sheet = () => screen.getByRole('dialog', { name: /^Scene \d$/ });
const openFilmed = async () => {
  window.history.replaceState(null, '', '/app#ads/ad/15005');
  render(<AdsMode />);
  fireEvent.click(await screen.findByRole('button', { name: 'Scenes and new takes' }));
  await screen.findByRole('heading', { name: 'Your scenes' });
  const panel = screen.getByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
  return panel;
};

describe('the sample server', () => {
  test('every scene has its action; PATCH action marks a filmed scene changed; empty is bad_action', async () => {
    const ad = await adNow(15005);
    expect(ad.scenes.every((sc) => typeof sc.action === 'string' && sc.action.length > 0)).toBe(true);
    await expect(api.adsSceneAction(15005, 2, '  ')).rejects.toMatchObject({ response: { status: 400, data: { code: 'bad_action' } } });
    const r = await api.adsSceneAction(15005, 2, 'Ice tumbles into a tall glass, then a lemon slice drops in');
    const sc = r.ad.scenes[1];
    expect(sc.action).toMatch(/lemon slice/);
    expect(sc.clip.changed).toBe(true);
    expect(sc.clip.url).toMatch(/clip-15005-2\.mp4$/);   // the old clip still plays
    expect(r.ad.outputs.advert_url).toBeTruthy();         // the film is untouched
  });
  test('a fixed picture on a filmed advert must be approved before its new take (409 not_ready); the take clears changed', async () => {
    await api.adsFixScene(15005, 4, 'more water beads');
    await waitFor(async () => expect((await adNow(15005)).scenes[3].clip.changed).toBe(true), SLOW);
    await expect(api.adsReshoot(15005, 4)).rejects.toMatchObject({ response: { status: 409, data: { code: 'not_ready' } } });
    await api.adsApproveScene(15005, 4);
    await api.adsReshoot(15005, 4);
    await waitFor(async () => expect((await adNow(15005)).stage).toBe('finished'), SLOW);
    const ad = await adNow(15005);
    expect(ad.scenes[3].clip.changed).toBe(false);
    expect(ad.scenes[3].clip.url).toMatch(/take2/);
    expect(ad.scenes[0].clip.url).not.toMatch(/take/);   // only that scene is filmed again
  });
  test('the job says what is happening: filming scene by scene, then the finishing touches', async () => {
    F.settings.filmMs = 50;
    F.settings.finishMs = 60000;
    await api.adsReshoot(15005, 4);
    let ad = await adNow(15005);
    expect(ad.job).toMatchObject({ kind: 'reshoot', phase: 'filming', message: 'Filming scene 4 (1 of 1)' });
    await waitFor(async () => expect((await adNow(15005)).job.kind).toBe('finish'), SLOW);
    ad = await adNow(15005);
    expect(ad.job).toMatchObject({ phase: 'finishing_touches', message: 'Adding the finishing touches, about 4 minutes left' });
    expect(JSON.stringify(ad.job)).not.toMatch(/1080/);
  });
});

describe('changing a filmed scene on the board', () => {
  test('each filmed card has Change; Change what happens saves, the card says Changed, and Shoot new take films only it', async () => {
    await openFilmed();
    expect(within(card(1)).getByRole('button', { name: 'Change scene 1' })).toBeTruthy();
    fireEvent.click(within(card(4)).getByRole('button', { name: 'Change scene 4' }));
    const s = sheet();
    expect(within(s).getByText('Change this scene')).toBeTruthy();
    fireEvent.click(within(s).getByRole('radio', { name: 'Change what happens' }));
    const box = within(s).getByLabelText('What happens in scene 4');
    expect(box.value).toBe('Close-up: the SOLVARI label, beads of water');
    fireEvent.change(box, { target: { value: 'Close-up: the SOLVARI label, a hand turns the bottle' } });
    fireEvent.click(within(s).getByRole('button', { name: 'Save what happens' }));
    expect(await within(s).findByText('Changed: shoot a new take to see it')).toBeTruthy();
    expect(within(s).getByRole('button', { name: 'Shoot a new take' }).disabled).toBe(false);
    fireEvent.click(within(s).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Scene \d$/ })).toBeNull());
    expect(within(card(4)).getByText('Changed: shoot a new take')).toBeTruthy();
    fireEvent.click(within(card(4)).getByRole('button', { name: 'Shoot new take' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Shoot a new take' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Make the new take' }));
    await waitFor(async () => expect((await adNow(15005)).scenes[3].clip.changed).toBe(false), SLOW);
  });
  test('Correct the picture on a filmed scene: drawn again, then Approve on the card before its new take', async () => {
    await openFilmed();
    fireEvent.click(within(card(4)).getByRole('button', { name: 'Change scene 4' }));
    const s = sheet();
    fireEvent.change(within(s).getByLabelText('What should change?'), { target: { value: 'more water beads' } });
    fireEvent.click(within(s).getByRole('button', { name: 'Correct the picture' }));
    await waitFor(async () => expect((await adNow(15005)).scenes[3].clip.changed).toBe(true), SLOW);
    expect(await within(s).findByText(/Approve this scene’s new picture first/)).toBeTruthy();
    fireEvent.click(await within(s).findByRole('button', { name: 'Approve the new picture' }));
    await waitFor(() => expect(within(s).getByRole('button', { name: 'Shoot a new take' }).disabled).toBe(false), SLOW);
  });
});

describe('the assistant on a filmed advert', () => {
  test('offers a scene_action card; applied, the scene is changed and its new take can be filmed from the card', async () => {
    const panel = await openFilmed();
    fireEvent.change(within(panel).getByLabelText('Message the assistant'), { target: { value: 'scene 4: a hand turns the bottle' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Send' }));
    const cardBox = (await within(panel).findByText('Scene 4 · what happens')).closest('.ads-as-card');
    expect(within(panel).queryByText(/script is fixed/i)).toBeNull();
    fireEvent.click(within(cardBox).getByRole('button', { name: 'Apply' }));
    const take = await within(panel).findByRole('button', { name: 'Shoot a new take of scene 4' }, SLOW);
    expect((await adNow(15005)).scenes[3].clip.changed).toBe(true);
    fireEvent.click(take);
    await waitFor(async () => expect((await adNow(15005)).scenes[3].clip.changed).toBe(false), SLOW);
  });
});

describe('Your adverts', () => {
  test('a card shows the list item’s thumbnail_url; a still that fails shows the placeholder, never a video or nothing', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const item = { id: 12421, title: 'SOLVARI summer', thumbnail_url: 'https://cdn.example/still_12421.jpg', preview_url: 'https://cdn.example/p.mp4',
      outputs: { thumbnail_url: null }, job: { thumbnail_url: null } };
    const { container, rerender } = render(<AdPoster card={item} />);
    const img = container.querySelector('img.ads-poster');
    expect(img.getAttribute('src')).toBe('https://cdn.example/still_12421.jpg');
    fireEvent.error(img);
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('.ads-poster.is-blank').textContent).toBe('SS');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('still_12421.jpg'));
    rerender(<AdPoster card={{ ...item, thumbnail_url: 'https://cdn.example/still_12421_v2.jpg' }} />);   // a new still is tried at once
    expect(container.querySelector('img.ads-poster').getAttribute('src')).toBe('https://cdn.example/still_12421_v2.jpg');
    rerender(<AdPoster card={{ ...item, thumbnail_url: null, preview_url: null }} />);
    expect(container.querySelector('.ads-poster.is-blank')).toBeTruthy();
    warn.mockRestore();
  });
  test('cardWorking: drawing, shooting, finishing or a running job', () => {
    expect(cardWorking({ stage: 'shooting' })).toBe(true);
    expect(cardWorking({ stage: 'finished', job: { status: 'processing' } })).toBe(true);
    expect(cardWorking({ stage: 'finished', job: { status: 'complete' } })).toBe(false);
    expect(cardWorking({ stage: 'shooting', studio: false })).toBe(false);
  });
  test('the list is asked again each time Your adverts opens, and shows the job’s words under the bar', async () => {
    window.history.replaceState(null, '', '/app#ads/adverts');
    render(<AdsMode />);
    const verdo = (await screen.findByRole('button', { name: 'Open VERDO plant care' })).closest('.ads-card');
    expect(within(verdo).getByText('Filming scene 3 (3 of 4)')).toBeTruthy();
    const spy = jest.spyOn(api, 'adsList');
    fireEvent.click(screen.getAllByRole('button', { name: /^Start$/ })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /^Your adverts$/ })[0]);
    await waitFor(() => expect(spy).toHaveBeenCalled());
    spy.mockRestore();
  });
  test('while a card is working the list is polled (every 12 s; shortened here), and stops when none is', async () => {
    SHELF_POLL.ms = 40;
    const spy = jest.spyOn(api, 'adsList');
    try {
      window.history.replaceState(null, '', '/app#ads/adverts');
      render(<AdsMode />);
      await screen.findByRole('button', { name: 'Open VERDO plant care' });
      const first = spy.mock.calls.length;
      await waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(first + 1), SLOW);
      await api.adsCancelJob(15004);   // VERDO stops being filmed, on the server: nothing works now
      await waitFor(() => expect(within(screen.getByRole('button', { name: 'Open VERDO plant care' }).closest('.ads-card'))
        .queryByText('Filming scene 3 (3 of 4)')).toBeNull(), SLOW);
      const settled = spy.mock.calls.length;
      await new Promise((r) => setTimeout(r, 200));
      expect(spy.mock.calls.length).toBeLessThanOrEqual(settled + 1);
    } finally {
      spy.mockRestore();
      SHELF_POLL.ms = 12000;
    }
  });
});
