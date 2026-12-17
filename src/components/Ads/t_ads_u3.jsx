// src/components/Ads/t_ads_u3.jsx
// U3: the assistant's Who speaks, Words and Check tabs (contract section 6), against the sample
// adverts 15001 (picture: barista and narrator, three words) and 15002 (story: five people, a check).

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { scenesSay } from './WordsList';
import { filmingBegun } from './adsStages';

jest.mock('../../contexts/UserContext', () => ({
  useUser: () => ({ user: { credits_balance: 1240 }, getSubscriptionInfo: () => null }),
}));
jest.mock('../../api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));

const F = require('./adsFixtures');
const api = require('./adsApi');
const AdsMode = require('./AdsMode').default;
const WhoSpeaks = require('./WhoSpeaks').default;
const WordsList = require('./WordsList').default;

beforeAll(() => {
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  window.HTMLMediaElement.prototype.pause = () => {};
});
beforeEach(() => {
  F.resetSamples();
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0 });
});

const open = async (id, tab = null) => {
  window.history.replaceState(null, '', `/app#ads/ad/${id}`);
  render(<AdsMode />);
  const panel = await screen.findByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
  if (tab) fireEvent.click(within(panel).getByRole('tab', { name: tab }));
  return panel;
};
const person = (panel, name) => within(panel).getAllByText(name).map((el) => el.closest('.ads-ws-who')).find(Boolean);
const adNow = async (id) => (await api.adsGet(id)).ad;

describe('pieces', () => {
  test('scenesSay and filmingBegun', () => {
    expect(scenesSay([])).toBe('');
    expect(scenesSay([3])).toBe('Scene 3');
    expect(scenesSay([1, 3, 5])).toBe('Scenes 1, 3 and 5');
    expect(filmingBegun({ stage: 'scene_review' })).toBe(false);
    expect(filmingBegun({ stage: 'shooting' })).toBe(true);
    expect(filmingBegun({ stage: 'finished' })).toBe(true);
  });
});

describe('the tabs', () => {
  test('counts on the tabs; arrow keys move between them', async () => {
    const panel = await open(15002);
    expect(within(panel).getByRole('tab', { name: /Who speaks/ }).textContent).toBe('Who speaks5');
    expect(within(panel).getByRole('tab', { name: /Words/ }).textContent).toBe('Words2');
    expect(within(panel).getByRole('tab', { name: /Check/ }).textContent).toBe('Check2');
    fireEvent.keyDown(within(panel).getByRole('tab', { name: 'Chat' }), { key: 'ArrowRight' });
    expect(within(panel).getByRole('tab', { name: /Who speaks/ }).getAttribute('aria-selected')).toBe('true');
    expect(within(panel).getByRole('tabpanel', { name: /Who speaks/ })).toBeTruthy();
    fireEvent.keyDown(within(panel).getByRole('tab', { name: /Who speaks/ }), { key: 'End' });
    expect(within(panel).getByRole('tab', { name: /Check/ }).getAttribute('aria-selected')).toBe('true');
  });

  test('a picture advert has no Check tab', async () => {
    const panel = await open(15001);
    expect(within(panel).queryByRole('tab', { name: /Check/ })).toBeNull();
  });
});

describe('Who speaks', () => {
  test('everyone, how they are seen, their lines; the narrator last, heard not seen', async () => {
    const panel = await open(15002, /Who speaks/);
    const ama = person(panel, 'Ama');
    expect(within(ama).getByText('Kept 24 h')).toBeTruthy();
    expect(within(ama).getByText('Lip-synced')).toBeTruthy();
    expect(within(ama).getByText('“To Marro!”', { exact: false })).toBeTruthy();
    expect(within(ama).getByRole('radio', { name: 'Full' }).getAttribute('aria-checked')).toBe('true');
    const narrator = person(panel, 'Narrator');
    expect(within(narrator).getByText('Narrator · heard, not seen')).toBeTruthy();
    expect(within(narrator).queryByRole('radiogroup')).toBeNull();
    const cards = [...panel.querySelectorAll('.ads-ws-who b')].map((b) => b.textContent);
    expect(cards[cards.length - 1]).toBe('Narrator');
  });

  test('change how someone is seen: from full to hands, their faces are no longer kept', async () => {
    const panel = await open(15002, /Who speaks/);
    fireEvent.click(within(person(panel, 'Efua')).getByRole('radio', { name: 'Hands only' }));
    await waitFor(() => expect(within(person(panel, 'Efua')).getByRole('radio', { name: 'Hands only' }).getAttribute('aria-checked')).toBe('true'));
    expect(within(person(panel, 'Efua')).queryByText('Kept 24 h')).toBeNull();
    expect((await adNow(15002)).cast.find((p) => p.key === 'efua').seen_as).toBe('hands');
  });

  test('the people choice changes everyone not set by hand', async () => {
    const panel = await open(15002, /Who speaks/);
    expect(panel.querySelector('.ads-ws-kept')).toBeTruthy();
    fireEvent.click(within(within(panel).getByRole('radiogroup', { name: 'People in this advert' })).getByRole('radio', { name: 'From behind' }));
    await waitFor(() => expect(within(person(panel, 'Kojo')).getByRole('radio', { name: 'From behind' }).getAttribute('aria-checked')).toBe('true'));
    expect(panel.querySelector('.ads-ws-kept')).toBeNull();
    expect((await adNow(15002)).people).toBe('behind');
  });

  test('a voice is changed in place, in words', async () => {
    const panel = await open(15002, /Who speaks/);
    const kojo = person(panel, 'Kojo');
    fireEvent.click(within(kojo).getByRole('button', { name: 'Change voice' }));
    const field = within(kojo).getByRole('textbox', { name: 'Voice' });
    fireEvent.change(field, { target: { value: 'Low, warm man, 30s, Ghanaian English' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(within(person(panel, 'Kojo')).getByText('Low, warm man, 30s, Ghanaian English')).toBeTruthy());
    expect((await adNow(15002)).cast.find((p) => p.key === 'kojo').voice).toBe('Low, warm man, 30s, Ghanaian English');
  });

  test('someone with lines can’t be removed here; someone silent can, after asking', async () => {
    const panel = await open(15002, /Who speaks/);
    expect(within(person(panel, 'Ama')).queryByRole('button', { name: 'Remove' })).toBeNull();
    const chef = person(panel, 'Chef');
    fireEvent.click(within(chef).getByRole('button', { name: 'Remove' }));
    fireEvent.click(within(chef).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(within(panel).queryByText('Chef', { selector: 'b' })).toBeNull());
  });

  test('add someone; the same name twice is refused in plain words', async () => {
    const panel = await open(15001, /Who speaks/);
    fireEvent.click(within(panel).getByRole('button', { name: 'Add someone' }));
    fireEvent.change(within(panel).getByRole('textbox', { name: 'Name' }), { target: { value: 'Regular' } });
    fireEvent.change(within(panel).getByRole('textbox', { name: 'How they look' }), { target: { value: 'Grey scarf, 60s' } });
    fireEvent.change(within(panel).getByRole('textbox', { name: 'How they sound' }), { target: { value: 'Dry, kind man, 60s' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Add them' }));
    await waitFor(() => expect(person(panel, 'Regular')).toBeTruthy());
    expect(within(person(panel, 'Regular')).getByRole('radio', { name: 'Hands only' }).getAttribute('aria-checked')).toBe('true');   // the advert's people choice
    fireEvent.click(within(panel).getByRole('button', { name: 'Add someone' }));
    fireEvent.change(within(panel).getByRole('textbox', { name: 'Name' }), { target: { value: 'barista' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Add them' }));
    await waitFor(() => expect(within(panel).getByRole('alert').textContent).toBe('barista is already in the cast.'));
  });

  test('an added character can be renamed; a script character can’t', async () => {
    await api.adsAddCast(15001, { name: 'Regular' });
    const panel = await open(15001, /Who speaks/);
    expect(within(person(panel, 'Barista')).queryByRole('button', { name: 'Change name' })).toBeNull();
    const regular = within(panel).getByText('Regular').closest('.ads-ws-who');
    fireEvent.click(within(regular).getByRole('button', { name: 'Change name' }));
    const field = within(regular).getByRole('textbox', { name: 'Name' });
    fireEvent.change(field, { target: { value: 'Old regular' } });
    fireEvent.blur(field);
    await waitFor(() => expect(within(panel).getByText('Old regular')).toBeTruthy());
  });

  test('a cast card applied in the chat shows in Who speaks', async () => {
    const panel = await open(15001);
    fireEvent.click(within(panel).getByRole('button', { name: 'A different narrator voice' }));
    const card = (await within(panel).findByText('Deep, slow man, 50s, soft Welsh accent')).closest('.ads-as-card');
    await waitFor(() => expect(within(card).getByRole('button', { name: 'Apply' }).disabled).toBe(false));
    fireEvent.click(within(card).getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(within(card).getByText('✓ Applied')).toBeTruthy());
    fireEvent.click(within(panel).getByRole('tab', { name: /Who speaks/ }));
    expect(within(person(panel, 'Narrator')).getByText('Deep, slow man, 50s, soft Welsh accent')).toBeTruthy();
  });

  test('once filming has begun, Who speaks is shown but fixed', () => {
    const ad = { id: 1, stage: 'shooting', people: 'hands', cast: [{ key: 'a', name: 'Ann', role: 'character', seen_as: 'hands', look: 'x', voice: 'y', lines: [] }] };
    render(<WhoSpeaks ad={ad} setAd={() => {}} />);
    expect(screen.getByText('Who speaks is fixed once shooting has begun.')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Full' }).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Add someone' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change voice' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  test('the server refuses changes once filming has begun', async () => {
    const e = await api.adsPatchCast(15004, 'x', { voice: 'y' }).catch((x) => x);
    expect(e.response.status).toBe(409);
    expect(e.response.data.code).toBe('locked');
  });
});

describe('Words', () => {
  test('each word, where it comes from, its scenes and where it lives', async () => {
    const panel = await open(15001, /Words/);
    const solvari = within(panel).getByText('SOLVARI', { selector: 'b' }).closest('.ads-wd-word');
    expect(within(solvari).getByText('From your photo · Scenes 1 and 3')).toBeTruthy();
    expect(within(solvari).getByRole('button', { name: /SOLVARI: Holds in the advert/ })).toBeTruthy();
  });

  test('move a word: it is changed by its key', async () => {
    const spy = jest.spyOn(api, 'adsPatchWord');
    const panel = await open(15001, /Words/);
    const small = within(panel).getByText('500 ML · SMALL BATCH', { selector: 'b' }).closest('.ads-wd-word');
    fireEvent.click(within(small).getByRole('button', { name: /Change where it lives/ }));
    fireEvent.click(within(small).getByRole('radio', { name: /Screen shot/ }));
    await waitFor(() => expect(within(small).getByRole('button', { name: /500 ML · SMALL BATCH: Screen shot/ })).toBeTruthy());
    expect(spy.mock.calls[0][1]).toMatch(/^w_/);
    spy.mockRestore();
  });

  test('small print put in the film is refused, and the reason shows on the word', async () => {
    const panel = await open(15001, /Words/);
    const offer = within(panel).getByText('20% off this week', { selector: 'b' }).closest('.ads-wd-word');
    fireEvent.click(within(offer).getByRole('button', { name: /Change where it lives/ }));
    fireEvent.click(within(offer).getByRole('radio', { name: /Holds in the advert/ }));
    await waitFor(() => expect(within(offer).getByRole('alert').textContent).toMatch(/Small print can’t hold in the film/));
    expect(within(offer).getByRole('button', { name: /20% off this week: End card/ })).toBeTruthy();
  });

  test('add words', async () => {
    const panel = await open(15001, /Words/);
    fireEvent.click(within(panel).getByRole('button', { name: 'Add words' }));
    fireEvent.change(within(panel).getByRole('textbox', { name: 'The words' }), { target: { value: 'Free delivery this week' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Add the words' }));
    await waitFor(() => expect(within(panel).getByText('Free delivery this week', { selector: 'b' })).toBeTruthy());
    expect(within(panel).getByRole('tab', { name: /Words/ }).textContent).toBe('Words4');
  });

  test('a server without word keys: the word’s position is sent', async () => {
    const setAd = jest.fn();
    const spy = jest.spyOn(api, 'adsPatchWord').mockImplementation(() => Promise.resolve({ ad: { id: 1 } }));
    render(<WordsList ad={{ id: 1, stage: 'talk', words: [{ text: 'A', where: 'holds' }, { text: 'B b', where: 'end_card' }] }} setAd={setAd} />);
    fireEvent.click(screen.getByRole('button', { name: /B b: End card/ }));
    fireEvent.click(screen.getByRole('radio', { name: /Label shot/ }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(1, '1', 'label_shot'));
    expect(setAd).toHaveBeenCalledWith({ id: 1 });
    spy.mockRestore();
  });
});

describe('Check (story)', () => {
  test('✓ and !, and each ! links to where it is fixed', async () => {
    const panel = await open(15002, /Check/);
    expect(within(panel).getByText('Fits 20 s')).toBeTruthy();
    const small = within(panel).getByText('Small text').closest('.ads-ck-item');
    expect(within(small).getByText('!')).toBeTruthy();
    fireEvent.click(within(small).getByRole('button', { name: 'Open Words' }));
    expect(within(panel).getByRole('tab', { name: /Words/ }).getAttribute('aria-selected')).toBe('true');
  });

  test('saving the script opens Check; words not set out as scenes ask the assistant', async () => {
    const panel = await open(15002);
    const paper = screen.getByRole('textbox', { name: 'Your script' });
    fireEvent.change(paper, { target: { value: `${paper.value}\nEFUA: Again next year.` } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(within(panel).getByRole('tab', { name: /Check/ }).getAttribute('aria-selected')).toBe('true'));
    const form = within(panel).getByText('Not set out as scenes yet').closest('.ads-ck-item');
    fireEvent.click(within(form).getByRole('button', { name: 'Ask the assistant' }));
    expect(within(panel).getByRole('tab', { name: 'Chat' }).getAttribute('aria-selected')).toBe('true');
    await waitFor(() => expect(within(panel).getByText('Please set my words out as scenes. Keep my words as they are.')).toBeTruthy());
    await waitFor(() => expect(within(panel).getByText(/Here are your words set out as scenes/)).toBeTruthy());
  });
});
