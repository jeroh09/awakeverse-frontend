// src/components/Ads/t_ads_kitup.jsx
// A kit's own photos (backend question 12, contract section 11, step 8b): Upload a photo in
// Products and Places, after "These photos are ours to use"; the check (Checking…, then ready,
// painted, refused or failed, with Check again); only a checked photo can be THE product.

import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { usable } from './KitPictures';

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
  F.resetKits();
  Object.assign(F.settings, { delay: 0, checkMs: 0 });
});

const SLOW = { timeout: 3000 };
const openKit = async (kid) => {
  window.history.replaceState(null, '', `/app#ads/kit/${kid}`);
  render(<AdsMode />);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Colours' })).toBeTruthy());
};
const section = (name) => screen.getByRole('group', { name });
const kitNow = async (kid) => (await api.adsGetKit(kid)).kit;
const png = (name) => new File(['x'], name, { type: 'image/png' });
const send = async (sec, role, files) => {
  await act(async () => { fireEvent.change(within(sec).getByTestId(`ads-bk-${role}-file`), { target: { files } }); });
};
const tileOf = (sec, name) => within(sec).getByText(name).closest('.ads-bk-pic');

test('usable: a picture kept from an advert, a ready photo or a painted one', () => {
  expect([{}, { status: 'ready' }, { status: 'painted' }, { status: 'checking' }, { status: 'refused' }].map(usable))
    .toEqual([true, true, true, false, false]);
});

test('Upload a photo waits for “ours to use”, then the photo is checked and becomes the kit’s first product', async () => {
  await openKit(9);   // MARRO: no pictures yet
  const sec = section('Products');
  const up = within(sec).getByRole('button', { name: 'Upload a photo' });
  expect(up.disabled).toBe(true);
  fireEvent.click(within(sec).getByRole('checkbox', { name: 'These photos are ours to use.' }));
  expect(up.disabled).toBe(false);
  F.settings.checkMs = 400;
  await send(sec, 'product', [png('jar.png')]);
  await waitFor(() => expect(within(tileOf(sec, 'jar.png')).getByText('Checking…')).toBeTruthy());
  await waitFor(() => expect(within(tileOf(sec, 'jar.png')).queryByText('Checking…')).toBeNull(), SLOW);
  expect(within(tileOf(sec, 'jar.png')).getByText('The product')).toBeTruthy();
  expect(within(tileOf(sec, 'jar.png')).getByText('Words we read: SAMPLE')).toBeTruthy();
  const kit = await kitNow(9);
  expect(kit.pictures[0]).toMatchObject({ role: 'product', from: 'upload', status: 'ready' });
  expect(kit.product_id).toBe(kit.pictures[0].id);
});

test('a place photo goes to Places; a file of the wrong kind or too big is told and not sent', async () => {
  await openKit(9);
  const sec = section('Places');
  fireEvent.click(within(sec).getByRole('checkbox', { name: 'These photos are ours to use.' }));
  const big = new File(['x'], 'huge.png', { type: 'image/png' });
  Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
  await send(sec, 'place', [new File(['x'], 'shop.gif', { type: 'image/gif' }), big, png('shop.png')]);
  await waitFor(() => expect(within(sec).getByRole('alert')).toBeTruthy());
  expect(within(sec).getByRole('alert').textContent).toMatch(/shop\.gif: use a PNG, JPEG or WebP\. huge\.png: bigger than 10 MB\./);
  await waitFor(() => expect(within(tileOf(sec, 'shop.png')).queryByText('Checking…')).toBeNull(), SLOW);
  expect((await kitNow(9)).pictures.map((p) => [p.name, p.role])).toEqual([['shop.png', 'place']]);
  expect(within(section('Products')).getByText('No products yet.')).toBeTruthy();
});

test('a photo with people is painted, with its note', async () => {
  await openKit(9);
  const sec = section('Products');
  fireEvent.click(within(sec).getByRole('checkbox', { name: 'These photos are ours to use.' }));
  await send(sec, 'product', [png('people-at-the-bar.png')]);
  await waitFor(() => expect(within(tileOf(sec, 'people-at-the-bar.png')).getByText('Painted')).toBeTruthy(), SLOW);
  expect(within(tileOf(sec, 'people-at-the-bar.png')).getByText(/repainted in a painterly style/)).toBeTruthy();
});

test('a refused photo can’t be the product; Check again asks the server; a failed one passes the second time', async () => {
  await openKit(7);   // SOLVARI: already has its product
  const sec = section('Products');
  fireEvent.click(within(sec).getByRole('checkbox', { name: 'These photos are ours to use.' }));
  await send(sec, 'product', [png('refuse-me.png'), png('blurry.png')]);
  await waitFor(() => expect(within(tileOf(sec, 'refuse-me.png')).getByText('Can’t be used')).toBeTruthy(), SLOW);
  await waitFor(() => expect(within(tileOf(sec, 'blurry.png')).getByText('Not checked')).toBeTruthy(), SLOW);
  const refused = tileOf(sec, 'refuse-me.png');
  expect(within(refused).getByText(/real people we couldn’t repaint/)).toBeTruthy();
  expect(within(refused).queryByRole('button', { name: 'Make it the product' })).toBeNull();
  const blurry = tileOf(sec, 'blurry.png');
  fireEvent.click(within(blurry).getByRole('button', { name: 'Check again' }));
  await waitFor(() => expect(within(tileOf(sec, 'blurry.png')).queryByText('Not checked')).toBeNull(), SLOW);
  await waitFor(() => expect(within(tileOf(sec, 'blurry.png')).queryByText('Checking…')).toBeNull(), SLOW);
  fireEvent.click(within(tileOf(sec, 'blurry.png')).getByRole('button', { name: 'Make it the product' }));
  await waitFor(() => expect(within(tileOf(sec, 'blurry.png')).getByText('The product')).toBeTruthy());
});

test('the server keeps a photo still being checked from being the product', async () => {
  F.settings.checkMs = 60000;
  const r = await api.adsKitUpload(9, png('slow.png'), 'product');
  await expect(api.adsPatchKit(9, { product_id: r.picture_id })).rejects.toMatchObject({ response: { status: 409, data: { code: 'not_ready' } } });
});
