// src/components/Ads/t_ads_u4.jsx
// U4: the idea door (contract section 4). Brief → Look → Three ideas (the carousel) → Script →
// Plan the scenes, and the Ad room chat filling the brief, against the sample adverts: 15006 (an
// idea at the ideas step) and a new idea advert made from Start.

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { placeOfCard } from './IdeaCarousel';
import { visualBeats } from './IdeaScript';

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
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0 });
});

const openAd = async (id) => {
  window.history.replaceState(null, '', `/app#ads/ad/${id}`);
  render(<AdsMode />);
  const panel = await screen.findByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
  return panel;
};
const newIdea = async () => {
  window.history.replaceState(null, '', '/app#ads');
  render(<AdsMode />);
  await waitFor(() => screen.getByText('1 of 8'));
  fireEvent.click(within(document.querySelector('.ads-door.is-idea')).getByRole('button', { name: 'Get started' }));
  await screen.findByRole('heading', { name: 'What are we advertising?' });
  return screen.getByRole('complementary', { name: 'Assistant' });
};
const steps = () => screen.getByRole('navigation', { name: 'The idea’s steps' });
const step = (name) => within(steps()).getByRole('button', { name: new RegExp(name) });
const leave = (el, value) => { fireEvent.focus(el); fireEvent.change(el, { target: { value } }); fireEvent.blur(el); };
const adNow = async (id) => (await api.adsGet(id)).ad;

describe('pieces', () => {
  test('placeOfCard: three ideas wrap round the middle one', () => {
    expect([0, 1, 2].map((i) => placeOfCard(i, 1, 3))).toEqual([-1, 0, 1]);
    expect([0, 1, 2].map((i) => placeOfCard(i, 0, 3))).toEqual([0, 1, -1]);
    expect([0, 1, 2].map((i) => placeOfCard(i, 2, 3))).toEqual([1, -1, 0]);
    expect([0, 1].map((i) => placeOfCard(i, 1, 2))).toEqual([-1, 0]);
    expect(placeOfCard(0, 0, 1)).toBe(0);
  });
  test('visualBeats: one segment per VISUAL: line, its first phrase', () => {
    expect(visualBeats('TITLE: X\nVISUAL: A pot, a seedling. A phone buzzes.\nNARRATOR (V.O.): Hi\nVISUAL: The screen: “Water me”')).toEqual(['A pot, a seedling', 'The screen']);
  });
});

describe('the brief', () => {
  test('a new idea opens on the brief; the three essentials are needed before the look', async () => {
    await newIdea();
    expect(step('Brief').getAttribute('aria-current')).toBe('step');
    expect(step('Look').disabled).toBe(true);
    expect(screen.getByText('Still needed: what you’re advertising, who it’s for, the one thing to remember')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next: pick a look →' }).disabled).toBe(true);
    leave(screen.getByLabelText(/What are you advertising\?/), 'Trail running shoes');
    leave(screen.getByLabelText(/Who is it for\?/), 'Weekend runners');
    leave(screen.getByLabelText(/The one thing people should remember/), 'Grip on any mud');
    await waitFor(() => expect(screen.getByText('The brief is ready.')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Next: pick a look →' }).disabled).toBe(false);
    expect(step('Look').disabled).toBe(false);
  });

  test('“Fill the brief” fills only the empty fields from your own words', async () => {
    await newIdea();
    leave(screen.getByLabelText(/Who is it for\?/), 'Weekend runners');
    fireEvent.change(screen.getByLabelText('Describe it in your own words'), { target: { value: 'We make TRAILO shoes for city kids. Remember they grip on any mud. 20% off this week.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Fill the brief' }));
    await waitFor(() => expect(screen.getByLabelText(/What are you advertising\?/).value).toBe('TRAILO shoes for city kids'));
    expect(screen.getByLabelText(/Who is it for\?/).value).toBe('Weekend runners');   // kept
    expect(screen.getByLabelText(/The one thing people should remember/).value).toBe('they grip on any mud');
    expect(screen.getByRole('button', { name: /More details/ }).getAttribute('aria-expanded')).toBe('true');   // the offer filled a detail
    expect(screen.getByLabelText(/^Offer/).value).toBe('20% off this week');
  });

  test('length, frame and what kind of thing it is save at once', async () => {
    await newIdea();
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Length' })).getByRole('radio', { name: '30 s' }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Frame' })).getByRole('radio', { name: 'Wide 16:9' }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'What kind of thing it is' })).getByRole('radio', { name: 'Product' }));
    await waitFor(() => expect(within(screen.getByRole('radiogroup', { name: 'Frame' })).getByRole('radio', { name: 'Wide 16:9' }).getAttribute('aria-checked')).toBe('true'));
    const id = Number(window.location.hash.split('/').pop());
    const ad = await adNow(id);
    expect([ad.length, ad.ratio, ad.idea.brief.kind]).toEqual([30, '16:9', 'product']);
  });

  test('the Ad room chat fills the brief as you talk, then asks for what is missing (sent before the chat history arrived: it stays)', async () => {
    const panel = await newIdea();
    const box = within(panel).getByRole('textbox', { name: 'Message the assistant' });
    fireEvent.change(box, { target: { value: 'We make TRAILO shoes for weekend runners' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(screen.getByLabelText(/Who is it for\?/).value).toBe('weekend runners'));
    await waitFor(() => expect(within(panel).getByText(/What is the one thing people should remember\?/)).toBeTruthy());
    expect(within(panel).queryByRole('button', { name: 'Apply' })).toBeNull();   // no cards before an idea is chosen
  });
});

describe('look', () => {
  test('pick up to three looks (your own counts); remove one', async () => {
    await openAd(15006);
    fireEvent.click(step('Look'));
    fireEvent.click(screen.getByRole('tab', { name: 'An era' }));
    fireEvent.click(screen.getByRole('button', { name: /1980s neon/ }));
    await waitFor(() => expect(screen.getByText('Chosen · 3 of 3')).toBeTruthy());
    expect(screen.getByRole('button', { name: /Edo woodblock/ }).disabled).toBe(true);   // full
    fireEvent.click(screen.getByRole('button', { name: 'Remove 1980s neon' }));
    await waitFor(() => expect(screen.getByText('Chosen · 2 of 3')).toBeTruthy());
    expect((await adNow(15006)).idea.lenses).toEqual({ keys: ['nature_documentary'], custom: '1970s seed packet' });
  });
});

describe('three ideas', () => {
  test('the carousel: the middle idea has the buttons; a side idea comes to the middle when clicked; arrows move', async () => {
    await openAd(15006);
    const car = screen.getByRole('group', { name: /Three ideas/ });
    expect(car.getAttribute('aria-label')).toMatch(/Idea 2 of 3 is in the middle/);
    const day = within(car).getByRole('group', { name: 'Idea 1 of 3: Day one' });
    expect(day.className).toMatch(/is-side/);
    fireEvent.click(day);
    expect(day.className).toMatch(/is-mid/);
    fireEvent.click(within(car).getByRole('button', { name: 'Next idea' }));
    expect(car.getAttribute('aria-label')).toMatch(/Idea 2 of 3 is in the middle/);
    fireEvent.keyDown(car, { key: 'ArrowRight' });
    expect(car.getAttribute('aria-label')).toMatch(/Idea 3 of 3 is in the middle/);
  });

  test('Use this asks first, since it fixes the length and frame; then the advert takes the idea’s title', async () => {
    await openAd(15006);
    const car = screen.getByRole('group', { name: /Three ideas/ });
    const mid = within(car).getByRole('group', { name: 'Idea 2 of 3: The plant writes home' });
    fireEvent.click(within(mid).getByRole('button', { name: 'Use this' }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByText(/for good/)).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Not yet' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(within(mid).getByRole('button', { name: 'Use this' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Use it and fix 15 s/ }));
    await waitFor(() => expect(within(mid).getByRole('button', { name: 'Chosen ✓' })).toBeTruthy());
    expect(screen.getByRole('heading', { name: 'The plant writes home', level: 1 })).toBeTruthy();
    expect(screen.getByText('Fixed at 15 s · 9:16')).toBeTruthy();
    fireEvent.click(step('Brief'));
    expect(within(screen.getByRole('radiogroup', { name: 'Length' })).getByRole('radio', { name: '30 s' }).disabled).toBe(true);
  });

  test('Redo this one replaces only that idea', async () => {
    await openAd(15006);
    const car = screen.getByRole('group', { name: /Three ideas/ });
    const mid = within(car).getByRole('group', { name: 'Idea 2 of 3: The plant writes home' });
    fireEvent.click(within(mid).getByRole('button', { name: 'Redo this one' }));
    await waitFor(() => expect(within(car).getByRole('group', { name: 'Idea 2 of 3: Night shift' })).toBeTruthy());
    expect(within(car).getByRole('group', { name: 'Idea 1 of 3: Day one' })).toBeTruthy();
    expect(within(car).getByRole('group', { name: 'Idea 3 of 3: Seed packet' })).toBeTruthy();
  });

  test('pitch three new ones with a note', async () => {
    const spy = jest.spyOn(api, 'adsConcepts');
    await openAd(15006);
    fireEvent.change(screen.getByPlaceholderText(/Mix or change/), { target: { value: 'make it funnier' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pitch three new ones' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(15006, { note: 'make it funnier' }));
    spy.mockRestore();
  });

  test('ideas before the brief is complete are refused, with what is missing', async () => {
    const made = await api.adsCreate({ door: 'idea' });
    const e = await api.adsConcepts(made.ad.id).catch((x) => x);
    expect(e.response.status).toBe(409);
    expect(e.response.data.code).toBe('brief_incomplete');
    expect(e.response.data.missing).toEqual(['what', 'audience', 'one_thing']);
    const w = await api.adsChoose(15001, 0).catch((x) => x);
    expect(w.response.data.code).toBe('wrong_door');
  });
});

describe('the script, then the scenes', () => {
  test('write the script: the timeline, the script, two chat turns; then plan the scenes', async () => {
    const panel = await openAd(15006);
    const car = screen.getByRole('group', { name: /Three ideas/ });
    fireEvent.click(within(within(car).getByRole('group', { name: /Idea 2 of 3/ })).getByRole('button', { name: 'Use this' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Use it and fix/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next: the script →' }).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Next: the script →' }));
    fireEvent.click(screen.getByRole('button', { name: 'Write the script →' }));
    await waitFor(() => expect(screen.getByLabelText('The script')).toBeTruthy());
    expect(screen.getByLabelText('The script').textContent).toMatch(/TITLE: The plant writes home/);
    expect(document.querySelectorAll('.ads-id-tlfilm .ads-id-seg')).toHaveLength(3);
    await waitFor(() => expect(within(panel).getByText(/Three scenes: the worry, the reminder, the win/)).toBeTruthy());
    expect(within(panel).getByRole('tab', { name: /Who speaks/ }).textContent).toBe('Who speaks2');
    expect(within(panel).getByText('Working on the script')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Plan the scenes →' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Your scenes' })).toBeTruthy());
    await screen.findByText('credits');   // the dock has its price
    expect((await adNow(15006)).scenes).toHaveLength(3);
  });

  test('a rewrite with a note', async () => {
    await api.adsChoose(15006, 0);
    await api.adsWriteScript(15006);
    const spy = jest.spyOn(api, 'adsWriteScript');
    await openAd(15006);
    fireEvent.change(screen.getByLabelText('A note for the script'), { target: { value: 'no dialogue' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rewrite' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(15006, 'no dialogue'));
    spy.mockRestore();
  });
});
