// src/components/Ads/t_ads_u1.jsx
// U1 of the Ad studio: where an advert opens, Start, the rolodex, Your adverts, Brand kit, opening
// and making an advert (from the sample adverts), the Header's Ads item and its close fix, and the
// #ads view in AppViewContext.

import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { placeOf, trackAt, cardStage, ago, metaOf, jobTold, lookLabel, setLookLabels } from './adsStages';
import { samplesAllowed } from './adsConfig';

jest.mock('../../contexts/UserContext', () => ({
  useUser: () => ({ user: { credits_balance: 1240, display_name: 'Tester' }, getSubscriptionInfo: () => null }),
}));
jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true, logout: () => {} }) }));
jest.mock('../ProfileButton', () => () => null);
jest.mock('../../api', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.resolve({ data: [] })), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));

beforeAll(() => {
  // jsdom has no media playback or ResizeObserver
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  window.HTMLMediaElement.prototype.pause = () => {};
  require('./adsFixtures').settings.delay = 0;
});
afterEach(() => { window.history.replaceState(null, '', '/'); });

describe('adsStages', () => {
  test('placeOf follows the stage alone (a failed shoot is back at scene_review)', () => {
    expect(placeOf({ stage: 'talk' })).toBe('talk');
    ['scenes_planned', 'drawing', 'scene_review', 'shooting'].forEach((s) => expect(placeOf({ stage: s })).toBe('board'));
    ['shot', 'finishing', 'finished'].forEach((s) => expect(placeOf({ stage: s })).toBe('finish'));
    expect(placeOf({ stage: 'scene_review', job: { kind: 'shoot', status: 'failed' } })).toBe('board');
    expect(placeOf({ stage: 'shot', job: { kind: 'finish', status: 'failed' } })).toBe('finish');
    expect(placeOf(null)).toBe('talk');
  });
  test('jobTold: a failure from job.error, a stop from job.message, nothing otherwise', () => {
    expect(jobTold({ job: { status: 'failed', error: 'Filming stopped part-way. Nothing was charged.' } }))
      .toEqual({ tone: 'warn', text: 'Filming stopped part-way. Nothing was charged.' });
    expect(jobTold({ job: { status: 'stopped', message: '5 seconds were filmed and paid for.' } }))
      .toEqual({ tone: 'note', text: '5 seconds were filmed and paid for.' });
    expect(jobTold({ job: { status: 'processing', message: 'Stopping after the clip being filmed now.' } })).toBeNull();
    expect(jobTold({ job: null })).toBeNull();
  });
  test('the sample adverts: only in development on localhost, never in a production build', () => {
    expect(samplesAllowed({ nodeEnv: 'development', hostname: 'localhost' })).toBe(true);
    expect(samplesAllowed({ nodeEnv: 'development', hostname: '127.0.0.1' })).toBe(true);
    expect(samplesAllowed({ nodeEnv: 'production', hostname: 'localhost' })).toBe(false);
    expect(samplesAllowed({ nodeEnv: 'production', hostname: 'awakeverse.com', asked: true })).toBe(false);
    expect(samplesAllowed({ nodeEnv: 'development', hostname: 'awakeverse.vercel.app' })).toBe(false);
    expect(samplesAllowed({ nodeEnv: 'development', hostname: '', asked: true })).toBe(true);
    expect(samplesAllowed({ nodeEnv: 'development', hostname: 'localhost', wanted: false })).toBe(false);
  });
  test('look names come from the server, with our own as the fallback', () => {
    expect(lookLabel('stylized_real')).toBe('Realistic');
    expect(lookLabel('comic_book')).toBe('Comic book');
    setLookLabels({ stylized_real: 'Real life' });
    expect(lookLabel('stylized_real')).toBe('Real life');
    expect(lookLabel('anime')).toBe('Anime');
    setLookLabels(null);
    expect(lookLabel('stylized_real')).toBe('Realistic');
  });
  test('trackAt follows the four steps', () => {
    expect(trackAt({ stage: 'talk' })).toBe(1);
    expect(trackAt({ stage: 'scene_review' })).toBe(2);
    expect(trackAt({ stage: 'shooting' })).toBe(3);
    expect(trackAt({ stage: 'shot' })).toBe(4);
    expect(trackAt({ stage: 'finished' })).toBe(5);
  });
  test('cardStage: label, tone and progress', () => {
    expect(cardStage({ stage: 'shooting', job: { status: 'processing', progress: 0.42 } })).toEqual({ label: 'Shooting', tone: 'shoot', progress: 42 });
    expect(cardStage({ stage: 'scene_review' }).tone).toBe('pics');
    expect(cardStage({ stage: 'finished', studio: false }).label).toBe('Old advert · watch only');
    expect(cardStage({ stage: 'scene_review', job: { status: 'failed' } })).toEqual({ label: 'Needs a look', tone: 'warn', progress: null });
    expect(cardStage({ stage: 'scene_review', job: { status: 'stopped' } }).label).toBe('Pictures to approve');
  });
  test('ago and metaOf in plain words', () => {
    const now = Date.parse('2026-12-14T12:00:00Z');
    expect(ago('2026-12-14T11:55:00Z', now)).toBe('5 minutes ago');
    expect(ago('2026-12-13T11:00:00Z', now)).toBe('yesterday');
    expect(metaOf({ length: 20, ratio: '9:16', look: 'photoreal' })).toEqual(['20 s', 'Vertical 9:16', 'Photoreal']);
  });
});

describe('AdsMode (sample adverts)', () => {
  const AdsMode = require('./AdsMode').default;
  const { parseAdsHash, hashOfRoute } = require('./AdsMode');

  test('the Ads hash: #ads, #ads/adverts, #ads/kit, #ads/ad/<id>', () => {
    expect(parseAdsHash('#ads')).toEqual({ page: 'start' });
    expect(parseAdsHash('#ads/adverts')).toEqual({ page: 'adverts' });
    expect(parseAdsHash('#ads/kit')).toEqual({ page: 'kit' });
    expect(parseAdsHash('#ads/kit/9')).toEqual({ page: 'kit', kid: 9 });
    expect(hashOfRoute({ page: 'kit', kid: 9 })).toBe('#ads/kit/9');
    expect(parseAdsHash('#ads/ad/15003')).toEqual({ page: 'ad', id: 15003 });
    expect(parseAdsHash('#ads/ad/abc')).toEqual({ page: 'start' });
    expect(hashOfRoute({ page: 'ad', id: 7 })).toBe('#ads/ad/7');
  });

  test('Start: three doors with Learn more and Get started, the rolodex and the kit', async () => {
    render(<AdsMode />);
    expect(screen.getByRole('heading', { name: 'What have you got?' })).toBeTruthy();
    ['An idea', 'A story', 'A picture'].forEach((t) => expect(screen.getByRole('heading', { name: t })).toBeTruthy());
    expect(screen.getAllByRole('button', { name: 'Learn more' })).toHaveLength(3);
    expect(document.querySelectorAll('video.ads-door-video')).toHaveLength(3);
    await waitFor(() => expect(screen.getByText('1 of 8')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Next advert' }));
    expect(screen.getByText('2 of 8')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('New adverts start with SOLVARI. 2 kits saved.')).toBeTruthy());
  });

  test('a door video that fails falls back to its poster, then to the drawn picture', async () => {
    render(<AdsMode />);
    const v = document.querySelector('.ads-door.is-idea video');
    fireEvent.error(v);
    const img = document.querySelector('.ads-door.is-idea img.ads-door-video');
    expect(img).toBeTruthy();
    fireEvent.error(img);
    expect(document.querySelector('.ads-door.is-idea img.ads-door-video')).toBeNull();
    expect(document.querySelector('.ads-door.is-idea svg')).toBeTruthy();
    await waitFor(() => screen.getByText('1 of 8'));
  });

  // These two run before any test makes a new advert, so the list is exactly the 17 samples.
  test('Your adverts: the first page of 12, then Load more asks the server for the next page', async () => {
    const api = require('./adsApi');
    const spy = jest.spyOn(api, 'adsList');
    window.history.replaceState(null, '', '/app#ads/adverts');
    render(<AdsMode />);
    await waitFor(() => expect(document.querySelectorAll('.ads-card')).toHaveLength(12));
    expect(spy).toHaveBeenLastCalledWith({ limit: 12 });
    fireEvent.click(screen.getByRole('button', { name: /Load more/ }));
    await waitFor(() => expect(document.querySelectorAll('.ads-card')).toHaveLength(17));
    expect(spy).toHaveBeenLastCalledWith({ limit: 12, cursor: 'c12' });
    expect(screen.queryByRole('button', { name: /Load more/ })).toBeNull();
    spy.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Open TALVO, bought in its own shop' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'TALVO, bought in its own shop' })).toBeTruthy());
    const track = screen.getByRole('navigation', { name: 'Where this advert is' });
    expect(within(track).getByText(/Pictures/).closest('span').className).toMatch(/is-now/);
    expect(screen.getByRole('heading', { name: 'Your scenes' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Your adverts' }));   // the Ads bar at the top
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Your adverts' })).toBeTruthy());
  });

  test('an old advert opens to watch only', async () => {
    window.history.replaceState(null, '', '/app#ads/adverts');
    render(<AdsMode />);
    await waitFor(() => expect(document.querySelectorAll('.ads-card')).toHaveLength(12));
    fireEvent.click(screen.getByRole('button', { name: /Load more/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Open SOLVARI spring' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/old Ad setup/)).toBeTruthy();
    // its film comes from the advert itself (outputs.film_url), not the card
    await waitFor(() => expect(dialog.querySelector('video').getAttribute('src')).toMatch(/old-14010\.mp4$/));
    expect(within(dialog).getByRole('button', { name: 'Download' })).toBeTruthy();
  });

  test('a finished advert’s card shows a still and never plays; a frame of its video if the still fails', async () => {
    window.history.replaceState(null, '', '/app#ads/adverts');
    render(<AdsMode />);
    await waitFor(() => expect(document.querySelectorAll('.ads-card')).toHaveLength(12));
    expect(document.querySelector('.ads-cards video[autoplay]')).toBeNull();
    const summer = screen.getByRole('button', { name: 'Open SOLVARI summer' });
    const img = summer.querySelector('img.ads-poster');
    expect(img).toBeTruthy();
    expect(summer.querySelector('video')).toBeNull();
    fireEvent.error(img);   // the still won't load → one paused frame of the preview
    const v = summer.querySelector('video');
    expect(v.getAttribute('src')).toMatch(/solvari-summer-preview\.mp4#t=0\.8$/);
    expect(v.autoplay).toBe(false);
    expect(v.loop).toBe(false);
    expect(v.muted).toBe(true);
    expect(screen.getByRole('button', { name: 'Open TALVO, bought in its own shop' }).querySelector('video')).toBeNull();
    fireEvent.error(v);     // the video won't load either → the coloured card
    expect(summer.querySelector('video')).toBeNull();
    expect(summer.querySelector('.ads-poster.is-blank')).toBeTruthy();
  });

  test('the advert page tells a stopped job and a failed one (the stage stays where the user should be)', async () => {
    window.history.replaceState(null, '', '/app#ads/ad/15003');
    const first = render(<AdsMode />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Drawing was stopped/));
    first.unmount();
    window.history.replaceState(null, '', '/app#ads/ad/14004');
    render(<AdsMode />);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'TALVO gift guide' })).toBeTruthy());
    expect(screen.getByRole('alert').textContent).toMatch(/stopped part-way/);
    expect(screen.getByRole('heading', { name: 'Your scenes' })).toBeTruthy();
  });

  test('an old advert reached by its link opens to watch only', async () => {
    window.history.replaceState(null, '', '/app#ads/ad/14010');
    render(<AdsMode />);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'SOLVARI spring' })).toBeTruthy());
    expect(screen.getByText(/old Ad setup/)).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Where this advert is' })).toBeNull();
    fireEvent.error(document.querySelector('.ads-watch video'));   // a file that won't play → its still
    expect(document.querySelector('.ads-watch video')).toBeNull();
    expect(screen.getByText('The video couldn’t be played here.')).toBeTruthy();
  });

  test('door videos come from /available, and a door it leaves out uses our copy', () => {
    const AdsStart = require('./AdsStart').default;
    render(<AdsStart info={{ doors: ['idea', 'story', 'picture'],
      door_media: { idea: { video_url: 'https://cdn.test/idea-new.mp4', poster_url: 'https://cdn.test/idea-new.jpg' } } }}
      cards={[]} loading={false} busy={null} error={null} onNew={() => {}} onOpen={() => {}} onAll={() => {}} onKit={() => {}} />);
    expect(document.querySelector('.ads-door.is-idea video').getAttribute('src')).toBe('https://cdn.test/idea-new.mp4');
    expect(document.querySelector('.ads-door.is-story video').getAttribute('src')).toMatch(/content\/ads\/doors\/ads-door-story\.mp4$/);
  });

  test('Learn more opens a note on the door; Get started there makes the advert', async () => {
    render(<AdsMode />);
    await waitFor(() => screen.getByText('1 of 8'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Learn more' })[2]);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/turned painterly/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Get started' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'New advert' })).toBeTruthy());
    expect(document.querySelector('.ads-cmd-det').textContent).toMatch(/^From a picture · /);
    expect(window.location.hash).toMatch(/^#ads\/ad\/\d+$/);
  });

  test('Get started on a door makes an advert and opens it on Talk', async () => {
    render(<AdsMode />);
    await waitFor(() => screen.getByText('1 of 8'));
    const story = document.querySelector('.ads-door.is-story');
    fireEvent.click(within(story).getByRole('button', { name: 'Get started' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'New advert' })).toBeTruthy());
    const track = screen.getByRole('navigation', { name: 'Where this advert is' });
    expect(within(track).getByText('Talk').closest('span').className).toMatch(/is-now/);
    expect(within(track).getByText('Talk').closest('span').className).toMatch(/is-on/);
  });

  test('the bar: Brand kit opens its page on the default kit, with every category; credits show', async () => {
    render(<AdsMode />);
    expect(screen.getByText('1,240')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Brand kit' }));
    expect(screen.getByRole('heading', { name: 'Brand kit', level: 1 })).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Colours' })).toBeTruthy());
    ['Logo', 'Words', 'Products', 'Places', 'Narrator voice', 'End card', 'Branding', 'Font']
      .forEach((t) => expect(screen.getByRole('heading', { name: t })).toBeTruthy());
    expect(window.location.hash).toBe('#ads/kit/7');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Your adverts' })).toBeTruthy());
  });
});

describe('adsApi against the samples', () => {
  const api = require('./adsApi');
  test('Stop: a shoot stops after its clip, the advert opens again; nothing running → a plain 409', async () => {
    const r = await api.adsCancelJob(15004);
    expect(r.ad.job.status).toBe('stopped');
    expect(r.ad.stage).toBe('scene_review');
    expect(r.ad.job.message).toMatch(/paid for/);
    const e = await api.adsCancelJob(15004).catch((x) => x);
    expect(e.response.status).toBe(409);
    expect(api.adsError(e)).toBe('Nothing is being made just now.');
  });
  test('Download opens the save link directly; a version not made is a plain 404', async () => {
    const open = jest.fn();
    const r = await api.adsSaveFile(15005, 'cut_6s', open);
    expect(r.filename).toBe('SOLVARI_summer_cut_6s.mp4');
    expect(open).toHaveBeenCalledWith(r.save_url);
    const e = await api.adsSaveFile(15005, 'other_shape', open).catch((x) => x);
    expect(e.response.data.code).toBe('not_ready');
    expect(open).toHaveBeenCalledTimes(1);
  });
  test('a 402 reads the films’ fields; our sentence is `error`, the machine code is `code`', () => {
    const e = { response: { status: 402, data: { error: 'You need 40 more credits to film this advert.', code: 'insufficient_credits',
      needed: 220, available: 180, short_by: 40, title: 'Top up to film', message: 'You need 40 more credits.', action: 'top_up' } } };
    expect(api.adsCreditsBlocked(e)).toEqual({ blocked: true, needed: 220, available: 180, shortBy: 40,
      title: 'Top up to film', message: 'You need 40 more credits.', action: 'top_up' });
    expect(api.adsError(e)).toBe('You need 40 more credits to film this advert.');
  });
});

describe('Your adverts with a server from before paging', () => {
  const AdvertsPage = require('./AdvertsPage').default;
  test('the whole list at once: shown 12 at a time, no server call', () => {
    const cards = Array.from({ length: 16 }, (_, i) => ({ id: i + 1, title: `Advert ${i + 1}`, door: 'idea', stage: 'talk', studio: true }));
    const onMore = jest.fn();
    render(<AdvertsPage cards={cards} hasMore={false} onMore={onMore} onOpen={() => {}} onStart={() => {}} />);
    expect(document.querySelectorAll('.ads-card')).toHaveLength(12);
    fireEvent.click(screen.getByRole('button', { name: 'Load more (4 more)' }));
    expect(document.querySelectorAll('.ads-card')).toHaveLength(16);
    expect(onMore).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Load more/ })).toBeNull();
  });
});

describe('the shell', () => {
  const { AppViewProvider, useAppView, VIEW_STATES } = require('../../contexts/AppViewContext');
  const Header = require('../Header/Header').default;

  test('AppViewContext: #ads opens the Ads view', async () => {
    window.history.replaceState(null, '', '/app#ads/ad/15003');
    let seen = null;
    function Probe() { seen = useAppView().currentView; return null; }
    render(<AppViewProvider><Probe /></AppViewProvider>);
    await waitFor(() => expect(seen).toBe('ads'));
    expect(VIEW_STATES.ADS).toBe('ads');
  });

  test('Header: the Ads item shows after Film, and closing the menu no longer throws', async () => {
    const errors = [];
    const onErr = (e) => { errors.push(e.message || String(e)); e.preventDefault(); };
    window.addEventListener('error', onErr);
    render(<AppViewProvider><Header /></AppViewProvider>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ads' })).toBeTruthy());
    const labels = [...document.querySelectorAll('nav button')].map((b) => b.textContent);
    expect(labels.indexOf('Ads')).toBe(labels.indexOf('Film') + 1);
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Close navigation' })); });
    expect(screen.getByRole('button', { name: 'Open navigation' }).getAttribute('aria-expanded')).toBe('false');
    window.removeEventListener('error', onErr);
    expect(errors.filter((m) => /setIsProfileOpen/.test(m))).toEqual([]);
  });
});

describe('Ads off for this user', () => {
  test('a 404 from /available hides the Header item (and ChatApp would send #ads back to chat)', async () => {
    const api = require('./adsApi');
    const avail = require('./useAdsAvailable');
    const spy = jest.spyOn(api, 'adsAvailable').mockImplementation(() => Promise.reject(Object.assign(new Error('404'), { response: { status: 404 } })));
    avail.forgetAdsAvailable();
    const { AppViewProvider } = require('../../contexts/AppViewContext');
    const Header = require('../Header/Header').default;
    render(<AppViewProvider><Header /></AppViewProvider>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Film' })).toBeTruthy());
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Ads' })).toBeNull();
    spy.mockRestore();
    avail.forgetAdsAvailable();
  });
});
