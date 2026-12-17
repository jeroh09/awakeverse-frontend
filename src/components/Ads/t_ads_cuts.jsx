// src/components/Ads/t_ads_cuts.jsx
// How the advert is cut (ADS_CUTS_CONTRACT_2026-12-16): the cut style picker, the timeline strip,
// each shot's seconds edited on its card (sent on blur or after a pause, never per keystroke), the
// join toggle between cards (hidden where a flow can't be), Reset timing, the over-length blocker,
// the two new chat cards, and the style picker in a talk screen's foot. Against the sample adverts:
// 15003 TALVO is cut story (19 s of shots for a 17 s film, scene 3 flows on, scene 6 set by hand),
// 15004 VERDO is being filmed, 15001 SOLVARI has no scenes yet.

import React from 'react';
import { render, screen, fireEvent, waitFor, within, act, cleanup } from '@testing-library/react';
import { callsOf, canFlow, cutStyleLabel, secs } from './adsStages';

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
  Element.prototype.scrollIntoView = () => {};
});
beforeEach(() => {
  F.resetSamples();
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0, drawMs: 0, filmMs: 0, credits: 1240 });
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

const openBoard = async (id) => {
  window.history.replaceState(null, '', `/app#ads/ad/${id}`);
  render(<AdsMode />);
  await screen.findByRole('heading', { name: 'Your scenes' });
  const panel = screen.getByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
  return panel;
};
const cut = () => screen.getByRole('region', { name: 'How it’s cut' });
const bar = () => screen.getByRole('toolbar', { name: 'The board’s tools' });
const pill = (name) => within(bar()).getByRole('button', { name });
const style = (name) => within(cut()).getByRole('radio', { name: new RegExp(`^${name}`) });
const seconds = (n) => screen.getByRole('textbox', { name: `Scene ${n} seconds` });
const joinOf = (n) => screen.getByRole('button', { name: new RegExp(`^Scene ${n} (flows on|cuts) from`) });
const adNow = async (id) => (await api.adsGet(id)).ad;

describe('the helpers', () => {
  test('callsOf keeps shots that flow on together in one call when they fit, and never splits a shot', () => {
    const m = (n, s, join = 'cut') => ({ n, kind: 'montage', seconds: s, join });
    // 6 + 6 fit; the flowing pair 3–4 (8 s) would not fit after them, so it starts a call of its own
    expect(callsOf([m(1, 6), m(2, 6), m(3, 4), m(4, 4, 'flow')])).toEqual([[1, 2], [3, 4]]);
    // the same shots cut: greedy as before
    expect(callsOf([m(1, 6), m(2, 6), m(3, 2), m(4, 4)])).toEqual([[1, 2, 3], [4]]);
    // a chain too long for one call breaks where it must
    expect(callsOf([m(1, 8), m(2, 8, 'flow'), m(3, 4, 'flow')])).toEqual([[1], [2, 3]]);
    // a label is still its own call
    expect(callsOf([m(1, 3), { n: 2, kind: 'label', seconds: 4 }, m(3, 3, 'flow')])).toEqual([[1], [2], [3]]);
  });

  test('canFlow: never the first shot, a label or screen shot, or the shot right after one', () => {
    const S = [{ kind: 'montage' }, { kind: 'montage' }, { kind: 'label' }, { kind: 'montage' }, { kind: 'montage' }];
    expect([0, 1, 2, 3, 4].map((i) => canFlow(S, i))).toEqual([false, true, false, false, true]);
    expect(secs(2.25)).toBe('2.3 s');
    expect(secs(8)).toBe('8 s');
    expect(cutStyleLabel({ cut_style: 'fast', cut_style_chosen: false })).toBe('Fast (default)');
    expect(cutStyleLabel({ cut_style: 'story', cut_style_chosen: true })).toBe('Story');
  });
});

describe('the board', () => {
  test('shows the style, a strip as wide as each shot, the seconds against the film, and the server’s notes', async () => {
    await openBoard(15003);
    expect(style('Story').getAttribute('aria-checked')).toBe('true');
    expect(style('Fast').getAttribute('aria-checked')).toBe('false');
    const segs = bar().querySelectorAll('.ads-cut-seg');   // the timeline sits in the command bar
    expect(segs).toHaveLength(7);
    // 22 s is the widest the strip goes (17 s film + 5 s allowance): scene 7 (5 s) is wider than scene 3 (1.5 s)
    expect(parseFloat(segs[6].style.width)).toBeGreaterThan(parseFloat(segs[2].style.width));
    expect(segs[2].className).toMatch(/is-flow/);
    expect(segs[5].className).toMatch(/is-fixed/);
    expect(within(cut()).getByText(/of shots · 17 s planned · up to 22 s/)).toBeTruthy();
    expect(within(cut()).getByText('The shots add up to 19 s, 2 s past the 17 s planned. That is allowed when the story needs it.')).toBeTruthy();
  });

  test('a join toggle sits between moments only; it turns a cut into a flow and back', async () => {
    const timing = jest.spyOn(api, 'adsSceneTiming');
    await openBoard(15003);
    expect(screen.queryByRole('button', { name: /^Scene 1 (flows on|cuts) from/ })).toBeNull();   // the first shot
    expect(screen.queryByRole('button', { name: /^Scene 7 (flows on|cuts) from/ })).toBeNull();   // a screen shot
    expect(joinOf(3).getAttribute('aria-pressed')).toBe('true');
    expect(joinOf(2).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(joinOf(2));
    await waitFor(() => expect(joinOf(2).getAttribute('aria-pressed')).toBe('true'));
    expect(timing).toHaveBeenCalledWith(15003, 2, { join: 'flow' });
    fireEvent.click(joinOf(3));
    await waitFor(() => expect(joinOf(3).getAttribute('aria-pressed')).toBe('false'));
    expect((await adNow(15003)).scenes[2].join).toBe('cut');
  });

  test('a length is sent once, after a pause or on leaving the box, and the other shots are re-timed', async () => {
    const timing = jest.spyOn(api, 'adsSceneTiming');
    await openBoard(15003);
    jest.useFakeTimers();
    fireEvent.focus(seconds(2));
    fireEvent.change(seconds(2), { target: { value: '4' } });
    fireEvent.change(seconds(2), { target: { value: '4.5' } });
    expect(timing).not.toHaveBeenCalled();           // not on every keystroke
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing).toHaveBeenCalledWith(15003, 2, { seconds: 4.5 });
    fireEvent.blur(seconds(2));                       // leaving the box doesn't send it again
    expect(timing).toHaveBeenCalledTimes(1);
    await act(async () => { for (let k = 0; k < 6; k += 1) { jest.runOnlyPendingTimers(); await Promise.resolve(); } });   // the sample server's answer
    jest.useRealTimers();
    await waitFor(() => expect(seconds(2).closest('.ads-sec').className).toMatch(/is-fixed/));
    const ad = await adNow(15003);
    expect(ad.scenes[1]).toMatchObject({ seconds: 4.5, seconds_fixed: true });
    // story: the moments not set by hand share what is left of the 17 s; scenes 6 (set) and 7 (screen) keep theirs
    expect(ad.scenes[5].seconds).toBe(3);
    expect(ad.scenes[6].seconds).toBe(4);
    expect(seconds(1).value).toBe(String(ad.scenes[0].seconds));
  });

  test('a length out of range is caught before it is sent', async () => {
    const timing = jest.spyOn(api, 'adsSceneTiming');
    await openBoard(15003);
    fireEvent.change(seconds(1), { target: { value: '0.5' } });
    fireEvent.blur(seconds(1));
    expect(await screen.findByText('A moment can be 1.5–15 s.')).toBeTruthy();
    fireEvent.change(seconds(7), { target: { value: '3' } });
    fireEvent.blur(seconds(7));
    expect(await screen.findByText('A label or screen shot can be 4–15 s.')).toBeTruthy();
    expect(timing).not.toHaveBeenCalled();
  });

  test('shots past the most the film may run hold Shoot, in the server’s words', async () => {
    await openBoard(15003);
    fireEvent.change(seconds(1), { target: { value: '12' } });
    fireEvent.blur(seconds(1));
    await waitFor(() => expect(within(cut()).getByText(/of shots/).className).toMatch(/is-over/));
    const dock = document.querySelector('.ads-sb-dock');
    await waitFor(() => expect(within(dock).getByRole('button', { name: 'Shoot the advert' }).disabled).toBe(true));
    const ad = await adNow(15003);
    expect(ad.estimate.can_shoot).toBe(false);
    expect(ad.estimate.blockers.join(' ')).toMatch(/can run at most 22 s of film/);
  });

  test('a new style asks before it clears the lengths the user set; Fast makes every shot even and every join a cut', async () => {
    const put = jest.spyOn(api, 'adsCutStyle');
    await openBoard(15003);
    fireEvent.click(style('Fast'));
    expect(within(cut()).getByText('Fast times every shot again, so the length you set goes.')).toBeTruthy();
    fireEvent.click(within(cut()).getByRole('button', { name: 'Keep my lengths' }));
    expect(put).not.toHaveBeenCalled();
    fireEvent.click(style('Fast'));
    fireEvent.click(within(cut()).getByRole('button', { name: 'Cut it fast' }));
    await waitFor(() => expect(style('Fast').getAttribute('aria-checked')).toBe('true'));
    expect(put).toHaveBeenCalledWith(15003, 'fast');
    const ad = await adNow(15003);
    expect(ad.scenes.every((sc) => sc.join === 'cut' && !sc.seconds_fixed)).toBe(true);
    expect(new Set(ad.scenes.slice(0, 6).map((sc) => sc.seconds)).size).toBe(1);
    expect(bar().querySelectorAll('.ads-cut-seg.is-flow')).toHaveLength(0);
  });

  test('Freeform keeps every shot as it is and marks it the user’s own; Reset timing is only offered outside freeform', async () => {
    await openBoard(15003);
    expect(within(cut()).getByRole('button', { name: 'Reset timing' })).toBeTruthy();   // scene 6 was set by hand
    fireEvent.click(style('Freeform'));
    await waitFor(() => expect(style('Freeform').getAttribute('aria-checked')).toBe('true'));
    const ad = await adNow(15003);
    expect(ad.scenes.map((sc) => sc.seconds)).toEqual([3, 2, 1.5, 2, 2.5, 3, 5]);
    expect(ad.scenes.every((sc) => sc.seconds_fixed)).toBe(true);
    expect(within(cut()).queryByRole('button', { name: 'Reset timing' })).toBeNull();
  });

  test('Reset timing puts the style’s own timing back', async () => {
    const retime = jest.spyOn(api, 'adsRetime');
    await openBoard(15003);
    fireEvent.click(within(cut()).getByRole('button', { name: 'Reset timing' }));
    await waitFor(() => expect(within(cut()).queryByRole('button', { name: 'Reset timing' })).toBeNull());
    expect(retime).toHaveBeenCalledWith(15003);
    expect((await adNow(15003)).scenes.some((sc) => sc.seconds_fixed)).toBe(false);
  });

  test('a refusal is said on the card, in the server’s words', async () => {
    jest.spyOn(api, 'adsSceneTiming').mockRejectedValueOnce({ response: { status: 409, data: { code: 'locked', error: 'The scenes are fixed once filming has begun.' } } });
    await openBoard(15003);
    fireEvent.click(joinOf(2));
    expect(await screen.findByText('The scenes are fixed once filming has begun.')).toBeTruthy();
  });

  test('once filming has begun, the style and the seconds can only be read', async () => {
    await openBoard(15004);
    expect(style('Fast').disabled).toBe(true);
    expect(screen.queryByRole('textbox', { name: /^Scene \d seconds$/ })).toBeNull();
    expect(within(cut()).getByText('Fixed while the advert is filmed.')).toBeTruthy();
  });
});

describe('the command bar', () => {
  test('one bar holds the step, the cut, the timeline, the seconds and your pictures; one menu opens at a time', async () => {
    await openBoard(15003);
    expect(pill(/^Step 2 · Pictures/).getAttribute('aria-expanded')).toBe('false');
    expect(pill(/^Cut ?Story/)).toBeTruthy();
    expect(pill(/Your pictures 2/)).toBeTruthy();   // the product and, since 17 Dec, the logo
    expect(within(bar()).getByTitle('The shots, against the film’s seconds').textContent).toBe('19 s / 17 s');
    fireEvent.click(pill(/^Cut/));
    expect(pill(/^Cut/).getAttribute('aria-expanded')).toBe('true');
    expect(cut().closest('.ads-cmd-pop').className).toMatch(/is-open/);
    fireEvent.click(pill(/^Step/));                     // opening another closes the first
    expect(pill(/^Cut/).getAttribute('aria-expanded')).toBe('false');
    const step = document.getElementById('ads-cmd-step');
    expect(step.className).toMatch(/is-open/);
    expect(within(step).getByRole('navigation', { name: 'Where this advert is' })).toBeTruthy();
    expect(within(step).getByText('Approve every picture, then shoot. Drawing is free.')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(pill(/^Step/).getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(pill(/Your pictures/));
    expect(screen.getByRole('region', { name: 'Your pictures' }).closest('.ads-cmd-pop').className).toMatch(/is-open/);
    fireEvent.mouseDown(document.body);                  // a click outside closes it
    expect(pill(/Your pictures/).getAttribute('aria-expanded')).toBe('false');
  });

  test('above the bar only the advert’s name; filmed, the step is Shoot', async () => {
    await openBoard(15003);
    expect(screen.getByRole('heading', { level: 1, name: 'TALVO, bought in its own shop' }).className).toBe('ads-adname');
    expect(screen.queryByRole('button', { name: 'Delete advert' })).toBeNull();
    expect(screen.queryByRole('button', { name: '← Your adverts' })).toBeNull();
    expect(within(bar()).queryByRole('button', { name: /From a picture/ })).toBeNull();   // the board’s tools take its place
    cleanup();
    await openBoard(15004);
    expect(pill(/^Step 3 · Shoot/)).toBeTruthy();
    expect(within(bar()).queryByRole('button', { name: /Your pictures/ })).toBeNull();
  });
});

describe('the chat and the talk screen', () => {
  test('the assistant offers a cut style with the first plan; applying it chooses the style', async () => {
    window.history.replaceState(null, '', '/app#ads/ad/15001');
    render(<AdsMode />);
    const panel = await screen.findByRole('complementary', { name: 'Assistant' });
    await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
    fireEvent.change(within(panel).getByRole('textbox', { name: 'Message the assistant' }), { target: { value: 'Start again with a plan' } });
    // the sample replies with a plan only when the script has no scenes yet
    F.call('saveScript', 15001, 'A café.');
    fireEvent.click(within(panel).getByRole('button', { name: 'Send' }));
    const offer = await within(panel).findByText('Cut it story (each shot as long as its moment needs, about 2–8 s)');
    const card = offer.closest('.ads-as-card');
    expect(card.className).toMatch(/tone-ultra/);
    expect(within(card).getByText('Nothing is drawn.')).toBeTruthy();
    await waitFor(() => expect(within(card).getByRole('button', { name: 'Apply' }).disabled).toBe(false));
    fireEvent.click(within(card).getByRole('button', { name: 'Apply' }));
    await within(card).findByText('✓ Applied');
    expect(await adNow(15001)).toMatchObject({ cut_style: 'story', cut_style_chosen: true });
  });

  test('a timing card sets one shot', async () => {
    const panel = await openBoard(15003);
    fireEvent.change(within(panel).getByRole('textbox', { name: 'Message the assistant' }), { target: { value: 'Make scene 2 8 seconds' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Send' }));
    const offer = await within(panel).findByText('Scene 2: 8 s');
    const card = offer.closest('.ads-as-card');
    await waitFor(() => expect(within(card).getByRole('button', { name: 'Apply' }).disabled).toBe(false));
    fireEvent.click(within(card).getByRole('button', { name: 'Apply' }));
    await within(card).findByText('✓ Applied');
    expect((await adNow(15003)).scenes[1]).toMatchObject({ seconds: 8, seconds_fixed: true });
  });

  test('a new advert has the same bar: step, details and cut, so a style can be chosen before planning', async () => {
    const put = jest.spyOn(api, 'adsCutStyle');
    window.history.replaceState(null, '', '/app#ads/ad/15001');
    render(<AdsMode />);
    const tools = await screen.findByRole('toolbar', { name: 'The advert’s tools' });
    expect(within(tools).getByRole('button', { name: /^Step 1 · Talk/ })).toBeTruthy();
    expect(within(tools).getByRole('button', { name: 'Plan the scenes →' })).toBeTruthy();   // the next step ends the bar
    const details = within(tools).getByRole('button', { name: /^From a picture · 15 s · 9:16 · Photoreal/ });
    fireEvent.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('true');
    const panel = document.getElementById('ads-cmd-details');
    expect(within(panel).getByText('Vertical 9:16')).toBeTruthy();
    expect(within(panel).getByRole('button', { name: 'Brand kit: SOLVARI. Change it' })).toBeTruthy();
    const cutPill = within(tools).getByRole('button', { name: /^Cut ?Fast \(default\)/ });
    fireEvent.click(cutPill);
    expect(details.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(within(cut()).getByRole('radio', { name: /^Flowing/ }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(15001, 'flowing'));
    await waitFor(() => expect(within(tools).getByRole('button', { name: /^Cut ?Flowing/ })).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Delete advert' })).toBeNull();
  });

  test('freeform plans use the lengths written into the script exactly; flowing plans flow where they can', async () => {
    await F.call('saveScript', 15001, 'VISUAL: The café opens. (8 s)\n\nVISUAL: A cup is poured. (4 s)\n\nVISUAL: Close-up: the label.');
    await F.call('cutStyle', 15001, 'freeform');
    let { ad } = await F.call('plan', 15001);
    expect(ad.scenes.map((sc) => [sc.what, sc.seconds, sc.seconds_fixed])).toEqual([
      ['The café opens.', 8, true], ['A cup is poured.', 4, true], ['Close-up: the label.', 4, true]]);
    expect(ad.estimate.planned_seconds).toBe(16);
    ({ ad } = await F.call('cutStyle', 15001, 'flowing'));
    expect(ad.scenes.map((sc) => sc.join)).toEqual(['cut', 'flow', 'cut']);
    await expect(F.call('sceneTiming', 15001, 3, { join: 'flow' })).rejects.toMatchObject({ response: { data: { code: 'cannot_flow' } } });
    await expect(F.call('sceneTiming', 15001, 1, {})).rejects.toMatchObject({ response: { data: { code: 'bad_timing' } } });
    await expect(F.call('cutStyle', 15001, 'slow')).rejects.toMatchObject({ response: { data: { code: 'bad_cut_style' } } });
  });
});
