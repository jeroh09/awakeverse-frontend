// src/components/Ads/t_ads_u7.jsx
// U7: the Finish view (contract section 10) against sample 15005 SOLVARI summer (finished: the
// advert, the 6 s cut and the film made) and 15003 TALVO filmed here. The end card and its
// preview, every choice saved, out of date until finished again, the package, the logo,
// downloads, a finish that fails and one whose extra version fails, Stop, and the way back.

import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';

jest.mock('../../contexts/UserContext', () => ({
  useUser: () => ({ user: { credits_balance: 1240 }, getSubscriptionInfo: () => null }),
}));
jest.mock('../../api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));
jest.mock('./adsApi', () => ({ ...jest.requireActual('./adsApi'), adsSaveFile: jest.fn(() => Promise.resolve({})) }));

const F = require('./adsFixtures');
const api = require('./adsApi');
const AdsMode = require('./AdsMode').default;
const { versionsOf } = require('./FinishView');

beforeAll(() => {
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  window.HTMLMediaElement.prototype.pause = () => {};
});
beforeEach(() => {
  F.resetSamples();
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0, drawMs: 0, filmMs: 0, finishMs: 0, credits: 1240 });
  api.adsSaveFile.mockClear();
});

const SLOW = { timeout: 5000 };
const adNow = async (id) => (await api.adsGet(id)).ad;
const dock = () => document.querySelector('.ads-fn-dock');
const preview = () => document.querySelector('.ads-fn-frame');
const open = async (id) => {
  window.history.replaceState(null, '', `/app#ads/ad/${id}`);
  render(<AdsMode />);
  await screen.findByRole('heading', { name: 'Finish' });
  const panel = screen.getByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
};
const row = (label) => screen.getByText(label, { selector: '.ads-fn-dlrow b' }).closest('.ads-fn-dlrow');
const leave = (el, value) => { fireEvent.focus(el); fireEvent.change(el, { target: { value } }); fireEvent.blur(el); };

test('versionsOf: the advert, the 6 s cut, the other shape and the film, each with whether it was chosen', () => {
  const ad = { ratio: '16:9', finish: { captions: false }, package: { cut_6s: false, other_shape: true }, outputs: { advert_url: 'a', film_url: 'f' } };
  expect(versionsOf(ad).map((v) => [v.key, v.label, v.chosen, !!v.url])).toEqual([
    ['advert', 'The advert', true, true], ['cut_6s', 'The 6 s cut', false, false], ['other_shape', 'Vertical 9:16', true, false], ['film', 'The advert alone', true, true]]);
  expect(versionsOf(ad)[0].says).toBe('16:9, with the end card');
});

test('a finished advert opens on Finish: the end card as it will look, Finished, and its downloads', async () => {
  await open(15005);
  expect(screen.getByRole('img', { name: 'The end card: Soft hold, SOLVARI' })).toBeTruthy();
  expect(within(preview()).getByText('Shop now')).toBeTruthy();
  expect(within(preview()).getByText('Summer in a glass.')).toBeTruthy();   // a caption of the spoken lines
  expect(within(dock()).getByText('Finished')).toBeTruthy();
  expect(within(row('The advert')).getByRole('button', { name: 'Download The advert' })).toBeTruthy();
  expect(within(row('The 6 s cut')).getByRole('button', { name: 'Download The 6 s cut' })).toBeTruthy();
  expect(within(row('Landscape 16:9')).getByText('Not chosen')).toBeTruthy();
  fireEvent.click(within(row('The advert alone')).getByRole('button', { name: 'Download The advert alone' }));
  expect(api.adsSaveFile).toHaveBeenCalledWith(15005, 'film');
  await waitFor(() => expect(within(row('The advert alone')).getByRole('button', { name: 'Download The advert alone' }).textContent).toBe('Download'));
});

test('The advert plays the finished advert in the frame', async () => {
  await open(15005);
  fireEvent.click(screen.getByRole('button', { name: 'The advert' }));
  expect(screen.getByLabelText('The finished advert').getAttribute('src')).toMatch(/solvari-summer\.mp4/);
});

test('a choice is shown at once and saved; the advert is then out of date until finished again', async () => {
  await open(15005);
  fireEvent.click(screen.getByRole('radio', { name: 'Brand slate' }));
  expect(screen.getByRole('img', { name: 'The end card: Brand slate, SOLVARI' })).toBeTruthy();
  await waitFor(() => expect(within(dock()).getByText('Changes to bring in')).toBeTruthy());
  expect((await adNow(15005)).finish.end_card).toBe('slate');
  expect(screen.getByText('These are from before your latest changes. Finish again to bring them in.')).toBeTruthy();
  fireEvent.click(within(dock()).getByRole('button', { name: 'Finish again' }));
  await waitFor(() => expect(within(dock()).getByText('Finished')).toBeTruthy(), SLOW);
  const ad = await adNow(15005);
  expect(ad.finish_stale).toBe(false);
  expect(ad.outputs.advert_url).not.toMatch(/solvari-summer\.mp4/);
});

test('the words, the colour, the name switch, captions and the AI label', async () => {
  await open(15005);
  leave(screen.getByLabelText('Offer'), '3 for 2 this week');
  await waitFor(() => expect(within(preview()).getByText('3 for 2 this week')).toBeTruthy());
  leave(screen.getByLabelText('Brand colour'), '#FFE9A8');
  await waitFor(async () => expect((await adNow(15005)).finish.ink).toBe('#111111'));   // dark writing on a light colour
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show the name on the end card' }));
  await waitFor(() => expect(within(preview()).queryByText('SOLVARI')).toBeNull());
  fireEvent.click(screen.getByRole('checkbox', { name: 'Captions of the spoken lines' }));
  await waitFor(() => expect(within(preview()).queryByText('Summer in a glass.')).toBeNull());
  fireEvent.click(screen.getByRole('radio', { name: 'Corner mark' }));
  expect(within(preview()).getByText('AI')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Small print' }));
  expect(within(preview()).getByText('Made with AI')).toBeTruthy();
  await waitFor(async () => {
    const f = (await adNow(15005)).finish;
    expect([f.brand.offer, f.brand_color, f.show_name, f.captions, f.ai_label]).toEqual(['3 for 2 this week', '#FFE9A8', false, false, 'inline']);
  });
});

test('a refused change goes back, with the reason', async () => {
  await open(15005);
  const real = api.adsSaveFinish;
  api.adsSaveFinish = jest.fn(() => Promise.reject({ response: { status: 400, data: { code: 'bad_words', error: 'The offer is too long for the end card.' } } }));
  try {
    fireEvent.click(screen.getByRole('radio', { name: 'Brand slate' }));
    expect(screen.getByRole('img', { name: /Brand slate/ })).toBeTruthy();   // shown at once
    await waitFor(() => expect(screen.getByRole('img', { name: /Soft hold/ })).toBeTruthy());   // then put back
    expect(screen.getByRole('alert').textContent).toBe('The offer is too long for the end card.');
    expect((await adNow(15005)).finish.end_card).toBe('hold');
  } finally {
    api.adsSaveFinish = real;
  }
});

test('the package: the other shape is made on the next finish; an extra version that fails is told', async () => {
  await open(15005);
  leave(screen.getByLabelText('Offer'), 'Out now nowide');
  const wide = screen.getByRole('button', { name: /Landscape 16:9/, pressed: false });
  fireEvent.click(wide);
  await waitFor(() => expect(screen.getByRole('button', { name: /Landscape 16:9/, pressed: true })).toBeTruthy());
  expect(within(row('Landscape 16:9')).getByText('Not made yet')).toBeTruthy();
  await waitFor(async () => expect((await adNow(15005)).package.other_shape).toBe(true));
  fireEvent.click(within(dock()).getByRole('button', { name: 'Finish again' }));
  await waitFor(() => expect(within(dock()).getByText('Finished, nearly')).toBeTruthy(), SLOW);
  expect(within(dock()).getByText('The other shape couldn’t be made this time. Press Finish to try again.')).toBeTruthy();
});

test('the advert’s own logo, after “ours to use”, shows on the end card', async () => {
  await open(15005);
  fireEvent.click(screen.getByRole('checkbox', { name: 'This logo is ours to use.' }));
  await act(async () => {
    fireEvent.change(screen.getByTestId('ads-bk-logo-file'), { target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] } });
  });
  await waitFor(() => expect(preview().querySelector('.ads-fn-logo')).toBeTruthy());
  expect((await adNow(15005)).finish.logo_url).toBeTruthy();
});

test('a finish that fails says so, and the advert stays as it was', async () => {
  await open(15005);
  leave(screen.getByLabelText('Name'), 'SOLVARI fail');
  await waitFor(async () => expect((await adNow(15005)).finish.brand.name).toBe('SOLVARI fail'));
  fireEvent.click(within(dock()).getByRole('button', { name: 'Finish again' }));
  await waitFor(() => expect(screen.getByText(/The finishing step didn’t work this time. The film is safe/)).toBeTruthy(), SLOW);
  expect((await adNow(15005)).stage).toBe('finished');
});

test('filmed but not finished: Ready to finish; Stop while finishing; Scenes and new takes goes back to the board', async () => {
  F.settings.finishMs = 60000;
  await api.adsApproveScene(15003, 6);
  await api.adsApproveScene(15003, 7);
  await api.adsShoot(15003);
  await waitFor(async () => expect((await adNow(15003)).stage).toBe('finishing'), SLOW);
  await open(15003);
  expect(within(dock()).getByText('Finishing…')).toBeTruthy();
  fireEvent.click(within(dock()).getByRole('button', { name: 'Stop finishing' }));
  await waitFor(() => expect(within(dock()).getByText('Ready to finish')).toBeTruthy());
  expect(screen.getByText('Finishing was stopped. The versions made before are kept.')).toBeTruthy();
  expect(within(row('The advert')).getByText('Not made yet')).toBeTruthy();
  expect(within(row('The advert alone')).getByRole('button', { name: 'Download The advert alone' })).toBeTruthy();
  expect(within(dock()).getByRole('button', { name: 'Finish the advert' })).toBeTruthy();
  fireEvent.click(within(dock()).getByRole('button', { name: 'Scenes and new takes' }));
  await screen.findByRole('heading', { name: 'Your scenes' });
});
