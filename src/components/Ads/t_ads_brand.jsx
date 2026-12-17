// src/components/Ads/t_ads_brand.jsx
// One advert's brand kit (contract section 11, PUT /api/ads/<id>/brand): the chip in the
// advert's header, the sheet to pick a kit or none, what copying says, a new advert copying the
// default kit, no kits yet, and fixed once filming has begun.

import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { kitHolds } from './AdBrand';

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
  F.resetKits();
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0 });
});

const adNow = async (id) => (await api.adsGet(id)).ad;
const open = async (id) => {
  window.history.replaceState(null, '', `/app#ads/ad/${id}`);
  render(<AdsMode />);
  const panel = await screen.findByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
};
const sheet = () => screen.getByRole('dialog', { name: 'Brand kit for this advert' });
const kitIn = (name) => within(sheet()).getByRole('radio', { name: new RegExp(`^${name}`) });

test('kitHolds says what a kit holds, in a few words', () => {
  expect(kitHolds({ logo: { url: 'l' }, words: { cta: 'Go' }, narrator_voice: 'Warm',
    pictures: [{ role: 'product' }, { role: 'product', status: 'checking' }, { role: 'place', status: 'ready' }, { role: 'place' }] }))
    .toBe('Logo · End card words · 1 product · 2 places · Narrator voice');
  expect(kitHolds({})).toBe('Colours only so far');
});

test('the chip shows the kit the advert follows; another kit is copied in after asking, and says what it copied', async () => {
  await open(15001);
  fireEvent.click(screen.getByRole('button', { name: 'Brand kit: SOLVARI. Change it' }));
  await waitFor(() => expect(kitIn('MARRO')).toBeTruthy());
  expect(within(kitIn('SOLVARI')).getByText('In use')).toBeTruthy();
  expect(within(kitIn('SOLVARI')).getByText('Default')).toBeTruthy();
  expect(within(kitIn('SOLVARI')).getByText('Logo · End card words · 1 product · 1 place · Narrator voice')).toBeTruthy();
  const use = within(sheet()).getByRole('button', { name: 'Use SOLVARI' });
  expect(use.disabled).toBe(true);   // nothing changed yet
  fireEvent.click(kitIn('MARRO'));
  expect(kitIn('MARRO').getAttribute('aria-checked')).toBe('true');
  expect(within(sheet()).getByText(/Using MARRO replaces this advert’s end card words and colours/)).toBeTruthy();
  fireEvent.click(within(sheet()).getByRole('button', { name: 'Use MARRO' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('button', { name: 'Brand kit: MARRO. Change it' })).toBeTruthy();
  expect(screen.getByText('Copied MARRO: the end card’s words and colours.')).toBeTruthy();
  const ad = await adNow(15001);
  expect(ad.brand.kit_id).toBe(9);
  expect([ad.finish.brand.name, ad.finish.brand_color, ad.finish.end_card]).toEqual(['MARRO', '#3A1A50', 'slate']);
  fireEvent.click(screen.getByRole('button', { name: 'Close this note' }));
  expect(screen.queryByText(/Copied MARRO/)).toBeNull();
});

test('SOLVARI copies its logo, product picture and place too', async () => {
  await open(15002);   // MARRO opening night follows no kit
  fireEvent.click(screen.getByRole('button', { name: 'No brand kit. Change it' }));
  await waitFor(() => expect(kitIn('SOLVARI')).toBeTruthy());
  expect(within(kitIn('No brand kit')).getByText('In use')).toBeTruthy();
  fireEvent.click(kitIn('SOLVARI'));
  fireEvent.click(within(sheet()).getByRole('button', { name: 'Use SOLVARI' }));
  await screen.findByText('Copied SOLVARI: the end card’s words and colours, the logo, the product picture and a place.');
  const ad = await adNow(15002);
  expect(ad.product.url).toBeTruthy();
  expect(ad.places.map((p) => p.name)).toEqual(['Café, inside']);
  expect(ad.finish.logo_url).toBeTruthy();
});

test('No brand kit keeps the advert’s values as its own', async () => {
  await open(15001);
  const before = (await adNow(15001)).finish;
  fireEvent.click(screen.getByRole('button', { name: 'Brand kit: SOLVARI. Change it' }));
  await waitFor(() => expect(kitIn('No brand kit')).toBeTruthy());
  fireEvent.click(kitIn('No brand kit'));
  expect(within(sheet()).getByText(/stops following its kit/)).toBeTruthy();
  fireEvent.click(within(sheet()).getByRole('button', { name: 'Use no kit' }));
  await screen.findByText(/no longer follows a brand kit/);
  expect(screen.getByRole('button', { name: 'No brand kit. Change it' })).toBeTruthy();
  const ad = await adNow(15001);
  expect(ad.brand).toBeNull();
  expect(ad.finish).toEqual(before);
});

test('Not now changes nothing', async () => {
  await open(15001);
  fireEvent.click(screen.getByRole('button', { name: 'Brand kit: SOLVARI. Change it' }));
  await waitFor(() => expect(kitIn('MARRO')).toBeTruthy());
  fireEvent.click(kitIn('MARRO'));
  fireEvent.click(within(sheet()).getByRole('button', { name: 'Not now' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect((await adNow(15001)).brand.kit_id).toBe(7);
});

test('a new advert copies the default kit', async () => {
  const r = await api.adsCreate({ door: 'picture' });
  expect(r.ad.brand).toMatchObject({ kit_id: 7, name: 'SOLVARI' });
  expect(r.ad.finish.brand.cta).toBe('Order now');
  F.resetKits(true);
  expect((await api.adsCreate({ door: 'story' })).ad.brand).toBeNull();
});

test('no kits yet: the sheet says so and leads to the Brand kit page', async () => {
  F.resetKits(true);
  await open(15002);
  fireEvent.click(screen.getByRole('button', { name: 'No brand kit. Change it' }));
  await waitFor(() => expect(within(sheet()).getByText(/You have no brand kits yet/)).toBeTruthy());
  fireEvent.click(within(sheet()).getByRole('button', { name: 'Make one on the Brand kit page' }));
  await waitFor(() => expect(window.location.hash).toBe('#ads/kit'));
});

test('once filming has begun the kit is fixed: the chip can’t be opened, and the server says no', async () => {
  await expect(api.adsSetBrand(15005, 9)).rejects.toMatchObject({ response: { status: 409, data: { code: 'locked' } } });
  // the kit shows in the bar's Details menu on the talk and finish pages (on the board the board's
  // tools take its place, owner 17 Dec): a filmed advert's finish page shows it fixed
  window.history.replaceState(null, '', '/app#ads/ad/15005');
  render(<AdsMode />);
  await screen.findByRole('heading', { level: 1, name: 'SOLVARI summer' });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(screen.queryByRole('button', { name: /Change it$/ })).toBeNull();
  expect(screen.getByText('Brand kit: SOLVARI').getAttribute('title')).toBe('The brand kit is fixed once shooting has begun.');
});
