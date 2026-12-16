// src/components/Ads/t_ads_del.jsx
// Deleting an advert (16 Dec): from its card on Your adverts and from its own page, always after
// asking; Keep it changes nothing; refused while something is being made; the route sent.
// Its own file, because deleting changes the sample list the other files count on.

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

jest.mock('../../contexts/UserContext', () => ({
  useUser: () => ({ user: { credits_balance: 1240, display_name: 'Tester' }, getSubscriptionInfo: () => null }),
}));
jest.mock('../../api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));

beforeAll(() => {
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  window.HTMLMediaElement.prototype.pause = () => {};
  require('./adsFixtures').settings.delay = 0;
});
afterEach(() => { window.history.replaceState(null, '', '/'); });

const AdsMode = require('./AdsMode').default;
const titles = () => [...document.querySelectorAll('.ads-card-b b')].map((b) => b.textContent);
// A studio advert on the first page with nothing being made for it.
const idle = async () => {
  const shown = titles();
  const { ads } = await require('./adsFixtures').call('list', {});
  return ads.find((c) => shown.includes(c.title) && c.studio !== false && !(c.job && ['queued', 'processing'].includes(c.job.status))).title;
};

describe('delete an advert', () => {
  test('from its card: asks first; Keep it keeps it; Delete takes the card away', async () => {
    window.history.replaceState(null, '', '/app#ads/adverts');
    render(<AdsMode />);
    await waitFor(() => expect(document.querySelectorAll('.ads-card')).toHaveLength(12));
    const name = titles().find((t) => t === 'SOLVARI summer');
    expect(name).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Delete SOLVARI summer' }));
    let sheet = screen.getByRole('dialog', { name: 'Delete “SOLVARI summer”?' });
    expect(within(sheet).getByText(/go for good/)).toBeTruthy();
    expect(within(sheet).getByText(/Save any version you want to keep first/)).toBeTruthy();   // it's finished
    fireEvent.click(within(sheet).getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(titles()).toContain('SOLVARI summer');

    fireEvent.click(screen.getByRole('button', { name: 'Delete SOLVARI summer' }));
    sheet = screen.getByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(titles()).not.toContain('SOLVARI summer');
    expect(screen.getByRole('heading', { name: 'Your adverts' })).toBeTruthy();
  });

  test('while something is being made: says so, and there is no Delete to press', async () => {
    window.history.replaceState(null, '', '/app#ads/adverts');
    render(<AdsMode />);
    await waitFor(() => expect(document.querySelectorAll('.ads-card')).toHaveLength(12));
    const F = require('./adsFixtures');
    const card = (await F.call('list', {})).ads.find((c) => c.job && c.job.status === 'processing');
    expect(card).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: `Delete ${card.title}` }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByText(/being made for it just now/)).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: 'Delete' }).disabled).toBe(true);
    // and the server refuses too
    await expect(F.call('remove', card.id)).rejects.toMatchObject({ response: { status: 409, data: { code: 'busy' } } });
  });

  test('from the advert’s own page: Delete advert, then back on Your adverts without it', async () => {
    window.history.replaceState(null, '', '/app#ads/adverts');
    render(<AdsMode />);
    await waitFor(() => expect(document.querySelectorAll('.ads-card')).toHaveLength(12));
    const first = await idle();
    fireEvent.click(screen.getByRole('button', { name: `Open ${first}` }));
    await waitFor(() => expect(screen.getByRole('heading', { name: first })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Delete advert' }));
    const sheet = screen.getByRole('dialog', { name: `Delete “${first}”?` });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Your adverts' })).toBeTruthy());
    expect(window.location.hash).toBe('#ads/adverts');
    await waitFor(() => expect(document.querySelectorAll('.ads-card').length).toBeGreaterThan(0));
    expect(titles()).not.toContain(first);
  });

  test('a failed delete stays open and says why in plain words', async () => {
    const F = require('./adsFixtures');
    const spy = jest.spyOn(F, 'call');
    window.history.replaceState(null, '', '/app#ads/adverts');
    render(<AdsMode />);
    await waitFor(() => expect(document.querySelectorAll('.ads-card')).toHaveLength(12));
    const t = await idle();
    spy.mockImplementation((name, ...args) => {
      if (name === 'remove') return Promise.reject(Object.assign(new Error('HTTP 500'), { response: { status: 500, data: {} } }));
      return jest.requireActual('./adsFixtures').call(name, ...args);
    });
    fireEvent.click(screen.getByRole('button', { name: `Delete ${t}` }));
    const sheet = screen.getByRole('dialog');
    const del = within(sheet).getByRole('button', { name: 'Delete' });
    expect(del.disabled).toBe(false);
    fireEvent.click(del);
    await waitFor(() => expect(within(sheet).getByRole('alert').textContent).toMatch(/couldn’t be deleted/));
    expect(titles()).toContain(t);
    spy.mockRestore();
  });

  test('the route: DELETE /ads/<id>', async () => {
    jest.resetModules();
    jest.doMock('./adsConfig', () => ({ ...jest.requireActual('./adsConfig'), ADS_FIXTURES_ON: false }));
    const api = require('../../api').default;
    api.delete.mockResolvedValue({ data: { deleted: true, id: 5 } });
    const { adsDelete } = require('./adsApi');
    await expect(adsDelete(5)).resolves.toBe(true);
    expect(api.delete).toHaveBeenCalledWith('/ads/5', expect.any(Object));
  });
});
