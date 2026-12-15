// src/components/Ads/t_ads_kit.jsx
// The Brand kit page against the sample kits (contract section 11): choosing a kit, every field
// saving itself, a change the server refuses going back, the default, a new kit, deleting one,
// the logo, and keeping a picture from an advert.

import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { mergeKit } from './useBrandKits';
import { picturesOf } from './KitPictures';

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
  F.settings.delay = 0;
});
beforeEach(() => { F.resetKits(); window.history.replaceState(null, '', '/app#ads/kit'); });

const openKit = async (hash = '#ads/kit') => {
  window.history.replaceState(null, '', `/app${hash}`);
  render(<AdsMode />);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Colours' })).toBeTruthy());
};
const field = (label) => screen.getByLabelText(label);
const typeAndLeave = (el, value) => { fireEvent.focus(el); fireEvent.change(el, { target: { value } }); fireEvent.blur(el); };
const kitNow = async (kid) => (await api.adsGetKit(kid)).kit;

describe('helpers', () => {
  test('mergeKit lays words and finish over the kit, as the server does', () => {
    const kit = { id: 1, name: 'A', is_default: true, words: { offer: 'x', cta: 'y', url: 'z' }, finish: { end_card: 'hold', captions: true } };
    expect(mergeKit(kit, { words: { cta: 'Buy' } }).words).toEqual({ offer: 'x', cta: 'Buy', url: 'z' });
    expect(mergeKit(kit, { finish: { end_card: 'slate' } }).finish).toEqual({ end_card: 'slate', captions: true });
    expect(mergeKit(kit, { name: 'B' }).is_default).toBe(true);
  });
  test('picturesOf: the product, the user’s checked photos (not the logo), and drawn scenes', () => {
    const ad = {
      product: { url: 'p.jpg' },
      uploads: [{ id: 'u1', role: 'product', status: 'ready', url: 'a.jpg', name: 'a' }, { id: 'u2', role: 'logo', status: 'ready', url: 'l.png' },
        { id: 'u3', role: 'place', status: 'checking', url: 'c.jpg' }, { id: 'u4', role: 'place', status: 'painted', url: 'd.jpg', name: 'd' }],
      scenes: [{ n: 1, what: 'Counter', picture: { status: 'ready', url: 's1.jpg' } }, { n: 2, picture: { status: 'drawing', url: null } }],
    };
    expect(picturesOf(ad).map((p) => [p.source, p.n])).toEqual([['product', undefined], ['upload', 'u1'], ['upload', 'u4'], ['scene', 1]]);
  });
});

describe('the Brand kit page', () => {
  test('opens on the default kit, lists the kits, and follows the one chosen', async () => {
    await openKit();
    expect(window.location.hash).toBe('#ads/kit/7');
    const tabs = screen.getByRole('tablist', { name: 'Your brand kits' });
    expect(within(tabs).getByRole('tab', { name: /SOLVARI · default/ }).getAttribute('aria-selected')).toBe('true');
    expect(field('Kit name').value).toBe('SOLVARI');
    expect(screen.getByText('Default: new adverts start with this kit')).toBeTruthy();
    fireEvent.click(within(tabs).getByRole('tab', { name: 'MARRO' }));
    await waitFor(() => expect(field('Kit name').value).toBe('MARRO'));
    expect(window.location.hash).toBe('#ads/kit/9');
    expect(screen.getByRole('button', { name: 'Make it the default' })).toBeTruthy();
  });

  test('a link to one kit opens that kit', async () => {
    await openKit('#ads/kit/9');
    expect(field('Kit name').value).toBe('MARRO');
  });

  test('words save when you leave the field, and say Saved', async () => {
    await openKit();
    typeAndLeave(field('Offer'), '3 for 2 this week');
    await waitFor(() => expect(screen.getByText('Saved')).toBeTruthy());
    expect((await kitNow(7)).words).toEqual({ offer: '3 for 2 this week', cta: 'Order now', url: 'solvari.example' });
  });

  test('an unchanged field saves nothing', async () => {
    const spy = jest.spyOn(api, 'adsPatchKit');
    await openKit();
    typeAndLeave(field('Call to action'), 'Order now');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test('a typed colour must be a colour; a good one saves and sets the ink', async () => {
    const spy = jest.spyOn(api, 'adsPatchKit');
    await openKit();
    typeAndLeave(field('Brand colour'), 'blue');
    expect(screen.getByText('Use a colour like #1F3A2E.')).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
    typeAndLeave(field('Brand colour'), 'f5e6a0');
    await waitFor(() => expect(spy).toHaveBeenCalledWith(7, { brand_color: '#F5E6A0' }));
    await waitFor(() => expect(screen.getByText('Words on it are dark.')).toBeTruthy());
    spy.mockRestore();
  });

  test('a change the server refuses goes back, and the reason shows', async () => {
    const spy = jest.spyOn(api, 'adsPatchKit').mockImplementation(() => Promise.reject(Object.assign(new Error('400'),
      { response: { status: 400, data: { error: 'That isn’t one of the choices.', code: 'bad_branding' } } })));
    await openKit();
    fireEvent.click(screen.getByRole('radio', { name: /The brand around it too/ }));
    expect(screen.getByRole('radio', { name: /The brand around it too/ }).checked).toBe(true);   // shown at once
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/isn’t one of the choices/));
    expect(screen.getByRole('radio', { name: /Only the product/ }).checked).toBe(true);           // put back
    expect(screen.getByText('Not saved')).toBeTruthy();
    spy.mockRestore();
  });

  test('end card choices and switches save at once', async () => {
    await openKit();
    fireEvent.click(screen.getByRole('radio', { name: /Brand slate/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Captions of the spoken lines' }));
    await waitFor(async () => expect((await kitNow(7)).finish).toEqual({ end_card: 'slate', ai_label: 'none', captions: false, show_name: true }));
  });

  test('make another kit the default', async () => {
    await openKit('#ads/kit/9');
    fireEvent.click(screen.getByRole('button', { name: 'Make it the default' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: /MARRO · default/ })).toBeTruthy());
    expect(screen.getByRole('tab', { name: 'SOLVARI' })).toBeTruthy();
  });

  test('a new kit, started from an advert, opens at once', async () => {
    await openKit();
    fireEvent.click(screen.getByRole('button', { name: '+ New kit' }));
    fireEvent.change(field('New kit name'), { target: { value: 'TALVO' } });
    await waitFor(() => expect(screen.getByLabelText(/Start it from an advert/)).toBeTruthy());
    fireEvent.change(screen.getByLabelText(/Start it from an advert/), { target: { value: '15005' } });
    fireEvent.click(screen.getByRole('button', { name: 'Make the kit' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'TALVO' }).getAttribute('aria-selected')).toBe('true'));
    expect(window.location.hash).toBe('#ads/kit/20');
    expect(field('Offer').value).toBe('Summer batch, out now');   // from the advert
  });

  test('delete a kit, after asking; the other becomes the default', async () => {
    await openKit();
    fireEvent.click(screen.getByRole('button', { name: 'Delete this kit' }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByText(/Another kit becomes the default/)).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: /MARRO · default/ })).toBeTruthy());
    expect(screen.queryByRole('tab', { name: /SOLVARI/ })).toBeNull();
    await waitFor(() => expect(window.location.hash).toBe('#ads/kit/9'));
  });

  test('no kits yet: make your first', async () => {
    F.resetKits(true);
    window.history.replaceState(null, '', '/app#ads/kit');
    render(<AdsMode />);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Make your first kit' })).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Kit name'), { target: { value: 'VERDO' } });
    fireEvent.click(screen.getByRole('button', { name: 'Make the kit' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: /VERDO · default/ })).toBeTruthy());
  });

  test('kits not ready on the server: a calm note, no form', async () => {
    const spy = jest.spyOn(api, 'adsBrandKits').mockImplementation(() => Promise.reject(Object.assign(new Error('503'),
      { response: { status: 503, data: { error: 'x', code: 'brand_kits_unavailable' } } })));
    window.history.replaceState(null, '', '/app#ads/kit');
    render(<AdsMode />);
    await waitFor(() => expect(screen.getByText(/Brand kits aren’t ready on the server yet/)).toBeTruthy());
    expect(screen.queryByRole('heading', { name: 'Make your first kit' })).toBeNull();
    spy.mockRestore();
  });

  test('the logo: asks first that it is yours, checks the file, then shows it', async () => {
    await openKit('#ads/kit/9');
    const add = screen.getByRole('button', { name: 'Add a logo' });
    expect(add.disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: 'This logo is ours to use.' }));
    expect(add.disabled).toBe(false);
    const input = screen.getByTestId('ads-bk-logo-file');
    await act(async () => { fireEvent.change(input, { target: { files: [new File(['x'], 'logo.gif', { type: 'image/gif' })] } }); });
    expect(screen.getByText('Use a PNG, JPEG or WebP.')).toBeTruthy();
    await act(async () => { fireEvent.change(input, { target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] } }); });
    await waitFor(() => expect(screen.getByRole('img', { name: 'Your logo' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Use #1F3A2E as the brand colour' }));
    await waitFor(async () => expect((await kitNow(9)).brand_color).toBe('#1F3A2E'));
  });

  test('products: THE product, make another the product, rename, remove after asking', async () => {
    await openKit();
    const products = screen.getByRole('group', { name: 'Products' });
    expect(within(products).getByText('The product')).toBeTruthy();
    expect(within(products).getByText('Amber bottle')).toBeTruthy();
    fireEvent.click(within(products).getByRole('button', { name: 'Rename' }));
    const name = within(products).getByRole('textbox', { name: 'Picture name' });
    fireEvent.change(name, { target: { value: 'Bottle, amber' } });
    fireEvent.blur(name);
    await waitFor(() => expect(within(products).getByText('Bottle, amber')).toBeTruthy());
    fireEvent.click(within(products).getByRole('button', { name: 'Remove' }));
    fireEvent.click(within(products).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(within(products).getByText('No products yet.')).toBeTruthy());
    expect((await kitNow(7)).product_id).toBeNull();
  });

  test('keep a picture from an advert as a product', async () => {
    await openKit('#ads/kit/9');
    const products = screen.getByRole('group', { name: 'Products' });
    fireEvent.click(within(products).getByRole('button', { name: 'Add a product from an advert' }));
    const sheet = screen.getByRole('dialog');
    fireEvent.click(await within(sheet).findByRole('button', { name: 'SOLVARI cold brew' }));
    const pick = await within(screen.getByRole('dialog')).findByRole('button', { name: 'Keep solvari_bottle.jpg as a product' });
    fireEvent.click(pick);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(within(products).getByText('solvari_bottle.jpg')).toBeTruthy();
    expect(within(products).getByText('The product')).toBeTruthy();   // the first product becomes THE product
  });

  test('an advert with no pictures yet says so', async () => {
    await openKit();
    const places = screen.getByRole('group', { name: 'Places' });
    fireEvent.click(within(places).getByRole('button', { name: 'Add a place from an advert' }));
    fireEvent.click(await within(screen.getByRole('dialog')).findByRole('button', { name: 'MARRO opening night' }));
    await waitFor(() => expect(within(screen.getByRole('dialog')).getByText('No pictures here yet')).toBeTruthy());
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '← Other adverts' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'SOLVARI cold brew' })).toBeTruthy();
  });

  test('Font is marked Coming soon', async () => {
    await openKit();
    expect(within(screen.getByRole('group', { name: 'Font' })).getByText('Coming soon')).toBeTruthy();
  });
});
