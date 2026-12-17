// src/components/Ads/t_ads_u2.jsx
// U2: the assistant's chat (history, a streamed turn, Stop, a turn that fails, Apply / Not now),
// the picture door (rights first, uploads checked and polled, Check again, Remove, how to use it)
// and the story door (the paper, Save, a change from the chat while an edit is open), and Plan the
// scenes. Against the sample adverts 15001 (picture) and 15002 (story).

import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { ndjsonChunk } from './adsApi';
import { pollEvery } from './useAd';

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
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0 });
});

const open = async (id) => {
  window.history.replaceState(null, '', `/app#ads/ad/${id}`);
  render(<AdsMode />);
  await waitFor(() => expect(screen.getByRole('complementary', { name: 'Assistant' })).toBeTruthy());
  const panel = screen.getByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
  return panel;
};
const type = (panel, text) => {
  const box = within(panel).getByRole('textbox', { name: 'Message the assistant' });
  fireEvent.change(box, { target: { value: text } });
  fireEvent.keyDown(box, { key: 'Enter' });
};

describe('pieces', () => {
  test('NDJSON: a line cut across two chunks is read once, whole', () => {
    let r = ndjsonChunk('', '{"type":"token","response":"Hel');
    expect(r.events).toEqual([]);
    r = ndjsonChunk(r.rest, 'lo"}\n{"type":"done","response":"Hello"}\n');
    expect(r.events).toEqual([{ type: 'token', response: 'Hello' }, { type: 'done', response: 'Hello' }]);
    expect(r.rest).toBe('');
    expect(ndjsonChunk('', 'not json\n{"type":"x"}\n').events).toEqual([{ type: 'x' }]);
  });
  test('pollEvery: 1 s for pictures, clips and photos being checked; 3 s for a finish; never when idle', () => {
    expect(pollEvery({ job: { kind: 'draw', status: 'processing' } })).toBe(1000);
    expect(pollEvery({ job: { kind: 'shoot', status: 'queued' } })).toBe(1000);
    expect(pollEvery({ job: { kind: 'finish', status: 'processing' } })).toBe(3000);
    expect(pollEvery({ job: null, uploads: [{ status: 'checking' }] })).toBe(1000);
    expect(pollEvery({ job: { kind: 'draw', status: 'stopped' }, uploads: [{ status: 'ready' }] })).toBeNull();
    expect(pollEvery({ studio: false, job: { kind: 'shoot', status: 'processing' } })).toBeNull();
  });
});

describe('the assistant', () => {
  test('shows the advert’s chat: messages, cards with their state, suggestions, and its tabs', async () => {
    const panel = await open(15001);
    expect(within(panel).getByText(/A slow Sunday at a café/)).toBeTruthy();
    expect(within(panel).getByText('hands only', { selector: 'b' })).toBeTruthy();   // the reply's markdown
    expect(within(panel).getAllByText('✓ Applied')).toHaveLength(2);
    expect(within(panel).getByRole('button', { name: 'Apply' })).toBeTruthy();
    expect(within(panel).getByRole('button', { name: 'Make it 10 s' })).toBeTruthy();
    expect(within(panel).getByRole('tab', { name: 'Chat' }).getAttribute('aria-selected')).toBe('true');
    expect(within(panel).getByRole('tab', { name: /Who speaks/ }).getAttribute('aria-selected')).toBe('false');
  });

  test('a message streams in; the saved reply replaces it; its card can be applied', async () => {
    const panel = await open(15001);
    type(panel, 'Make it 10 s please');
    await waitFor(() => expect(within(panel).getByText(/A 10-second advert works/)).toBeTruthy());
    await waitFor(() => expect(within(panel).getByRole('button', { name: 'Send' })).toBeTruthy());   // the stream ended
    const card = within(panel).getByText('Make it 10 s', { selector: '.ads-as-cx' }).closest('.ads-as-card');
    fireEvent.click(within(card).getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(within(card).getByText('✓ Applied')).toBeTruthy());
    await waitFor(() => expect(document.querySelector('.ads-cmd-det').textContent).toMatch(/· 10 s ·/));   // the bar shows the new length
  });

  test('a suggestion is sent as a message', async () => {
    const panel = await open(15001);
    fireEvent.click(within(panel).getByRole('button', { name: 'A different narrator voice' }));
    await waitFor(() => expect(within(panel).getByText('Deep, slow man, 50s, soft Welsh accent')).toBeTruthy());
  });

  test('a turn that fails is marked “not sent”, and Try again sends it again', async () => {
    const panel = await open(15002);
    type(panel, 'please fail this');
    await waitFor(() => expect(within(panel).getByText(/Not sent. The assistant couldn’t answer just now/)).toBeTruthy());
    const spy = jest.spyOn(api, 'adsChatStream');
    fireEvent.click(within(panel).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(15002, 'please fail this', null, expect.any(Object)));
    expect(within(panel).getAllByText('please fail this')).toHaveLength(1);
    spy.mockRestore();
  });

  test('Stop ends the reply; nothing is saved, and the message is kept to send again', async () => {
    F.settings.streamMs = 40;
    const panel = await open(15001);
    type(panel, 'Make it 15 s');
    const stop = await within(panel).findByRole('button', { name: 'Stop the reply' });
    fireEvent.click(stop);
    await waitFor(() => expect(within(panel).getByText('Not sent. Stopped. Nothing was saved.')).toBeTruthy());
    expect(within(panel).queryByText(/A 15-second advert works/)).toBeNull();
    const history = await api.adsChatHistory(15001);
    expect(history.messages.some((m) => m.text === 'Make it 15 s')).toBe(false);
  });

  test('Not now puts a card aside; a card used elsewhere says so and the chat reloads', async () => {
    const panel = await open(15001);
    const card = within(panel).getByText(/Café counter → the barista/).closest('.ads-as-card');
    const spy = jest.spyOn(api, 'adsApplyCard').mockImplementationOnce(() => Promise.reject(Object.assign(new Error('409'),
      { response: { status: 409, data: { error: 'That change was already used or put aside.', code: 'card_used' } } })));
    fireEvent.click(within(card).getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(within(card).getByRole('alert').textContent).toBe('That change was already used or put aside.'));
    spy.mockRestore();
    fireEvent.click(within(card).getByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(within(panel).getByText('Put aside')).toBeTruthy());
  });

  test('a long message says how many characters are left, and too long can’t be sent', async () => {
    const panel = await open(15001);
    const box = within(panel).getByRole('textbox', { name: 'Message the assistant' });
    fireEvent.change(box, { target: { value: 'x'.repeat(3800) } });
    expect(within(panel).getByText('200 characters left')).toBeTruthy();
    fireEvent.change(box, { target: { value: 'x'.repeat(4005) } });
    expect(within(panel).getByText('5 characters too many')).toBeTruthy();
    expect(within(panel).getByRole('button', { name: 'Send' }).disabled).toBe(true);
  });
});

describe('from a story', () => {
  test('the paper holds the script; Save saves it and says so; Plan waits for a save', async () => {
    await open(15002);
    const paper = screen.getByRole('textbox', { name: 'Your script' });
    expect(paper.value).toMatch(/^MARRO — opening night/);
    expect(screen.getByText('Saved')).toBeTruthy();
    fireEvent.change(paper, { target: { value: `${paper.value}\nEFUA: Again next year.` } });
    expect(screen.getByText('Not saved yet')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Plan the scenes →' }).disabled).toBe(true);
    fireEvent.keyDown(paper, { key: 's', ctrlKey: true });
    await waitFor(() => expect(screen.getByText('Saved · the check ran again')).toBeTruthy());
    expect((await api.adsGet(15002)).ad.script).toMatch(/EFUA: Again next year\.$/);
    expect(screen.getByRole('button', { name: 'Plan the scenes →' }).disabled).toBe(false);
  });

  test('words not set out as scenes: planning says so in plain words', async () => {
    await open(15002);
    fireEvent.click(screen.getByRole('button', { name: 'Plan the scenes →' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Ask the assistant to set your words out as scenes first.'));
  });

  test('a script card from the chat fills the paper; then the scenes are planned and the board is next', async () => {
    const panel = await open(15002);
    const card = within(panel).getByText('Your words set out as six scenes, ready to plan').closest('.ads-as-card');
    fireEvent.click(within(card).getByText('See the script'));
    fireEvent.click(within(card).getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Your script' }).value).toMatch(/^TITLE: MARRO/));
    fireEvent.click(screen.getByRole('button', { name: 'Plan the scenes →' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Your scenes' })).toBeTruthy());
    await screen.findByText('credits');   // the dock has its price
    expect(screen.getByText(/The close-up is a label shot of 4 s/)).toBeTruthy();
    const track = screen.getByRole('navigation', { name: 'Where this advert is' });
    expect(within(track).getByText(/Pictures/).closest('span').className).toMatch(/is-on/);
  });

  test('the script changes in the chat while an edit is open: the edit is kept, and the user chooses', async () => {
    const panel = await open(15002);
    const paper = screen.getByRole('textbox', { name: 'Your script' });
    fireEvent.change(paper, { target: { value: 'My own draft' } });
    const card = within(panel).getByText('Your words set out as six scenes, ready to plan').closest('.ads-as-card');
    fireEvent.click(within(card).getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(screen.getByText(/The script was changed in the chat/)).toBeTruthy());
    expect(paper.value).toBe('My own draft');
    fireEvent.click(screen.getByRole('button', { name: 'Use the new script' }));
    expect(paper.value).toMatch(/^TITLE: MARRO/);
    expect(screen.getByText('Saved')).toBeTruthy();
  });
});

describe('from a picture', () => {
  const fileInput = () => screen.getByTestId('ads-tk-file');
  const png = (name) => new File(['x'], name, { type: 'image/png' });

  test('adding asks first that the pictures are yours', async () => {
    await open(15001);
    const add = screen.getByRole('button', { name: /Add a product/ });
    expect(add.disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: 'These pictures are ours to use.' }));
    expect(add.disabled).toBe(false);
  });

  test('a picture is checked, polled, and then ready; a place is added as a place', async () => {
    F.settings.checkMs = 30;
    await open(15001);
    fireEvent.click(screen.getByRole('checkbox', { name: 'These pictures are ours to use.' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Place' }));
    await act(async () => { fireEvent.change(fileInput(), { target: { files: [png('shop_front.png')] } }); });
    await waitFor(() => expect(screen.getByText('Checking… · place')).toBeTruthy());
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'What shop_front.png is' }).value).toBe('place'), { timeout: 3000 });
    expect(screen.getByText('shop_front.png').closest('.ads-tk-up').textContent).toMatch(/Ready/);
  });

  test('people are repainted, and we say so on the picture', async () => {
    await open(15001);
    fireEvent.click(screen.getByRole('checkbox', { name: 'These pictures are ours to use.' }));
    await act(async () => { fireEvent.change(fileInput(), { target: { files: [png('people_at_counter.png')] } }); });
    await waitFor(() => expect(screen.getByText('Painted')).toBeTruthy(), { timeout: 3000 });
    expect(screen.getByRole('combobox', { name: 'What people_at_counter.png is' }).value).toBe('product');
    expect(screen.getByText(/repainted in a painterly style, so the video model can use it/, { selector: 'small' })).toBeTruthy();
  });

  test('a picture that couldn’t be checked can be checked again', async () => {
    await open(15001);
    fireEvent.click(screen.getByRole('checkbox', { name: 'These pictures are ours to use.' }));
    await act(async () => { fireEvent.change(fileInput(), { target: { files: [png('blurry.png')] } }); });
    const tile = (await screen.findByText('Not checked · product', {}, { timeout: 3000 })).closest('.ads-tk-up');
    fireEvent.click(within(tile).getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'What blurry.png is' }).value).toBe('product'), { timeout: 3000 });
    expect(screen.getByText('blurry.png').closest('.ads-tk-up').textContent).toMatch(/Ready/);
  });

  test('a file that isn’t a picture is turned away here, before it is sent', async () => {
    const spy = jest.spyOn(api, 'adsUpload');
    await open(15001);
    fireEvent.click(screen.getByRole('checkbox', { name: 'These pictures are ours to use.' }));
    await act(async () => { fireEvent.change(fileInput(), { target: { files: [new File(['x'], 'notes.pdf', { type: 'application/pdf' })] } }); });
    expect(screen.getByRole('alert').textContent).toBe('notes.pdf: use a PNG, JPEG or WebP.');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test('remove a picture, after asking', async () => {
    await open(15001);
    const tile = screen.getByText('solvari_bottle.jpg').closest('.ads-tk-up');
    fireEvent.click(within(tile).getByRole('button', { name: 'Remove' }));
    fireEvent.click(within(tile).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByText('solvari_bottle.jpg')).toBeNull());
  });

  test('how to use it asks the assistant, which answers with a plan', async () => {
    const panel = await open(15001);
    fireEvent.click(screen.getByRole('button', { name: /Your photo as the label shot/ }));
    await waitFor(() => expect(within(panel).getByText(/end on my photo, exact, as the label shot/)).toBeTruthy());
    await waitFor(() => expect(within(panel).getByText(/Here is a plan around your picture/)).toBeTruthy());
  });

  test('apply the plan, then plan the scenes: the advert moves to the board', async () => {
    const panel = await open(15001);
    const card = within(panel).getByText(/Café counter → the barista/).closest('.ads-as-card');
    fireEvent.click(within(card).getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(within(card).getByText('✓ Applied')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Plan the scenes →' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Your scenes' })).toBeTruthy());
    await screen.findByText('credits');   // the dock has its price
    const ad = (await api.adsGet(15001)).ad;
    expect(ad.stage).toBe('scenes_planned');
    expect(ad.scenes.map((s) => s.kind)).toEqual(['montage', 'montage', 'label']);
    expect(ad.scenes[1].line).toEqual({ speaker: 'barista', name: 'Barista', text: 'Your usual.' });
  });
});
