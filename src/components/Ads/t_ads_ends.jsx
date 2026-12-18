// src/components/Ads/t_ads_ends.jsx
// The merged ads set of 18 Dec: start and end pictures (15003 TALVO, cut "story": scene 1 has its
// own end, scene 2 flows into scene 3, scene 4's end is still to draw), the user's own idea on the
// idea door (15006), and the running bar's finishing words.

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { runningLine } from './AdsRunningBar';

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
const openBoard = async () => {
  window.history.replaceState(null, '', '/app#ads/ad/15003');
  render(<AdsMode />);
  await screen.findByRole('heading', { name: 'Your scenes' });
};

describe('the sample server: ends', () => {
  test('PATCH end saves words only; "" clears; fast is no_ends; a screen shot is bad_end', async () => {
    let r = await api.adsSceneEnd(15003, 5, 'The bag swings out of frame');
    expect(r.ad.scenes[4]).toMatchObject({ end: 'The bag swings out of frame', ends_on: 'own', end_picture: { status: 'waiting' } });
    r = await api.adsSceneEnd(15003, 5, '');
    expect(r.ad.scenes[4]).toMatchObject({ end: '', ends_on: null, end_picture: null });
    await expect(api.adsSceneEnd(15003, 7, 'x')).rejects.toMatchObject({ response: { status: 400, data: { code: 'bad_end' } } });
    await api.adsCutStyle(15003, 'fast');
    await expect(api.adsSceneEnd(15003, 5, 'x')).rejects.toMatchObject({ response: { status: 409, data: { code: 'no_ends' } } });
  });
  test('which: "end" draws only the end; no_end without one; Draw draws a missing end', async () => {
    await expect(api.adsRedrawScene(15003, 2, null, { which: 'end' })).rejects.toMatchObject({ response: { status: 409, data: { code: 'no_end' } } });
    await api.adsFixScene(15003, 1, 'more light', { which: 'end' });
    await waitFor(async () => expect((await adNow(15003)).scenes[0].end_picture.status).toBe('ready'), SLOW);
    const ad = await adNow(15003);
    expect(ad.scenes[0].end_picture.versions).toBe(2);
    expect(ad.scenes[0].picture.versions).toBe(1);   // the start is untouched
    await api.adsDrawScenes(15003, null);
    await waitFor(async () => expect((await adNow(15003)).scenes[3].end_picture.status).toBe('ready'), SLOW);
  });
});

describe('the board: start and end', () => {
  test('a scene with its own end shows start → end; one that flows says so; a missing end is drawn by Draw', async () => {
    await openBoard();
    expect(within(card(1)).getByAltText(/^Scene 1, how it ends:/)).toBeTruthy();
    expect(within(card(2)).getByText('→ flows into scene 3')).toBeTruthy();
    expect(within(card(4)).getByText('End not drawn yet')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Draw the other 1' })).toBeTruthy();   // every start is drawn; 4's end is missing
  });
  test('the sheet: How it ends saves without drawing; then the end picture can be drawn', async () => {
    await openBoard();
    fireEvent.click(screen.getByRole('button', { name: 'Open scene 5' }));
    const box = within(sheet()).getByLabelText('How scene 5 ends');
    fireEvent.change(box, { target: { value: 'The bag swings out of frame' } });
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Save how it ends' }));
    const draw = await within(sheet()).findByRole('button', { name: 'Draw the end picture' });
    expect((await adNow(15003)).scenes[4].end_picture.status).toBe('waiting');
    fireEvent.click(draw);
    await waitFor(async () => expect((await adNow(15003)).scenes[4].end_picture.status).toBe('ready'), SLOW);
  });
});

describe('the idea door: your own idea', () => {
  test('POST concepts with own_idea pitches three from it, tagged; "" drops it', async () => {
    let r = await api.adsConcepts(15006, { own_idea: 'A plant texts its owner like a needy friend' });
    expect(r.ad.idea.own_idea).toMatchObject({ text: 'A plant texts its owner like a needy friend', pitched: true });
    expect(r.ad.idea.concepts.every((c) => c.from_idea)).toBe(true);
    r = await api.adsConcepts(15006, { own_idea: '' });
    expect(r.ad.idea.own_idea).toBeNull();
    expect(r.ad.idea.concepts.some((c) => c.from_idea)).toBe(false);
  });
  test('the Ideas step: I have my own idea, Built from your idea, From your idea, Use fresh ideas instead', async () => {
    await api.adsConcepts(15006, {});
    window.history.replaceState(null, '', '/app#ads/ad/15006');
    render(<AdsMode />);
    fireEvent.click(await screen.findByRole('button', { name: /Ideas$/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'I have my own idea' }));
    fireEvent.change(screen.getByLabelText('Your own idea'), { target: { value: 'A plant texts its owner' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pitch three from my idea' }));
    expect(await screen.findByText('A plant texts its owner', { selector: '.ads-id-own span' })).toBeTruthy();
    expect(screen.getAllByText('From your idea')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Use fresh ideas instead' }));
    await waitFor(() => expect(screen.queryAllByText('From your idea')).toHaveLength(0), SLOW);
  });
});

describe('the running bar', () => {
  test('the finishing touches and the joining show the job’s own words', () => {
    expect(runningLine({ job: { kind: 'finish', phase: 'finishing_touches', message: 'Adding the finishing touches, about 4 minutes left' } }).detail)
      .toBe('Adding the finishing touches, about 4 minutes left');
    expect(runningLine({ job: { kind: 'reshoot', phase: 'joining', message: 'Putting the film together' }, scenes: { done: 1, total: 1 } }).detail)
      .toBe('Putting the film together');
    expect(runningLine({ job: { kind: 'shoot', phase: 'filming', message: 'x' }, scenes: { done: 2, total: 3 } }).detail).toBe('2 of 3 scenes shot');
  });
});
