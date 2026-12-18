// src/components/Ads/t_ads_attach.jsx
// The chat's (+) (attach contract, 16 Dec): pictures and documents chosen in the message box are
// uploaded at once and shown as chips; the tick is asked on the first picture; Send waits for every
// chip; the message carries their ids and shows them under the bubble; a picture's role can be
// changed; a document can become the script in the story door; the board's "Your pictures" tray
// puts a picture on a scene (a picture with people is repainted first). Against the sample adverts.

import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { kindOfFile } from './AttachParts';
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
afterEach(() => { jest.restoreAllMocks(); });

const open = async (id) => {
  window.history.replaceState(null, '', `/app#ads/ad/${id}`);
  render(<AdsMode />);
  await waitFor(() => expect(screen.getByRole('complementary', { name: 'Assistant' })).toBeTruthy());
  const panel = screen.getByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
  return panel;
};
const png = (name) => new File(['x'], name, { type: 'image/png' });
const doc = (name, type = 'application/pdf') => new File(['some words'], name, { type });
const choose = async (panel, files) => {
  await act(async () => { fireEvent.change(within(panel).getByTestId('ads-as-file'), { target: { files } }); });
};
const sendBtn = (panel) => within(panel).getByRole('button', { name: 'Send' });
const chip = (panel, name) => within(panel).getByText(name, { selector: '.ads-at-chip b' }).closest('.ads-at-chip');

describe('pieces', () => {
  test('kindOfFile: pictures and documents by type; code, data and other pictures are turned away', () => {
    expect(kindOfFile(png('a.png')).kind).toBe('picture');
    expect(kindOfFile(new File(['x'], 'a.JPG', { type: '' })).kind).toBe('picture');
    ['brief.pdf', 'brief.docx', 'notes.md', 'old.doc', 'list.csv', 'x.pages', 'y.odt', 'z.rtf', 'a.txt', 'b.tsv', 'c.markdown']
      .forEach((n) => expect(kindOfFile(doc(n)).kind).toBe('document'));
    ['app.js', 'page.html', 'data.json', 'conf.yaml', 'x.py', 'feed.xml'].forEach((n) => expect(kindOfFile(doc(n, 'text/plain')).refused).toBeTruthy());
    expect(kindOfFile(new File(['x'], 'a.gif', { type: 'image/gif' })).refused).toMatch(/PNG, JPEG or WebP/);
  });
  test('pollEvery: 1 s while a document is being read', () => {
    expect(pollEvery({ job: null, uploads: [], attachments: [{ status: 'checking' }] })).toBe(1000);
    expect(pollEvery({ job: null, uploads: [], attachments: [{ status: 'ready' }] })).toBeNull();
  });
});

describe('the (+) in the message box', () => {
  test('a picture asks the tick first, is looked at, and goes with an empty message; the bubble shows it', async () => {
    const up = jest.spyOn(api, 'adsUpload');
    const stream = jest.spyOn(api, 'adsChatStream');
    const panel = await open(15001);
    await choose(panel, [png('sunrise_sketch.png')]);
    expect(up).not.toHaveBeenCalled();
    expect(within(chip(panel, 'sunrise_sketch.png')).getByText('Waiting for the tick')).toBeTruthy();
    expect(sendBtn(panel).disabled).toBe(true);
    await act(async () => { fireEvent.click(within(panel).getByRole('checkbox', { name: 'These pictures are mine to use.' })); });
    await waitFor(() => expect(up).toHaveBeenCalledWith(15001, expect.any(File), undefined, { from: 'chat' }));
    const role = await within(panel).findByRole('combobox', { name: 'What sunrise_sketch.png is' });
    expect(role.value).toBe('reference');
    expect(within(role).getByRole('option', { selected: true }).textContent).toBe('Idea');
    expect(within(panel).queryByRole('checkbox', { name: 'These pictures are mine to use.' })).toBeNull();   // asked once
    expect(sendBtn(panel).disabled).toBe(false);
    await act(async () => { fireEvent.click(sendBtn(panel)); });
    await waitFor(() => expect(stream).toHaveBeenCalledWith(15001, '', null, expect.objectContaining({ attachments: [expect.stringMatching(/^u_/)] })));
    await waitFor(() => expect(within(panel).getByText(/I can see your idea picture/)).toBeTruthy());
    expect(within(panel).getByRole('img', { name: 'sunrise_sketch.png' })).toBeTruthy();
    expect(within(panel).queryByTestId('ads-at-chip')).toBeNull();   // the chips went with the message
    // the history keeps what the message carried
    await waitFor(async () => {
      const h = await F.call('chat', 15001);
      const mine = h.messages.filter((m) => m.role === 'user').pop();
      expect(mine.attachments).toEqual([expect.objectContaining({ type: 'picture', name: 'sunrise_sketch.png', role: 'reference' })]);
    });
  });

  test('a picture’s role can be changed on its chip; a second picture needs no tick', async () => {
    const patch = jest.spyOn(api, 'adsPatchUpload');
    const panel = await open(15001);
    await choose(panel, [png('mood.png')]);
    await act(async () => { fireEvent.click(within(panel).getByRole('checkbox', { name: 'These pictures are mine to use.' })); });
    const role = await within(panel).findByRole('combobox', { name: 'What mood.png is' });
    await act(async () => { fireEvent.change(role, { target: { value: 'place' } }); });
    await waitFor(() => expect(patch).toHaveBeenCalledWith(15001, expect.stringMatching(/^u_/), 'place'));
    await waitFor(() => expect(within(panel).getByRole('combobox', { name: 'What mood.png is' }).value).toBe('place'));
    await choose(panel, [png('logo_new.png')]);
    expect(within(panel).queryByRole('checkbox', { name: 'These pictures are mine to use.' })).toBeNull();
    await waitFor(() => expect(within(panel).getByRole('combobox', { name: 'What logo_new.png is' }).value).toBe('logo'));
  });

  test('a document is read, then sent with words; the bubble shows its chip', async () => {
    const attach = jest.spyOn(api, 'adsAttach');
    const stream = jest.spyOn(api, 'adsChatStream');
    const panel = await open(15001);
    await choose(panel, [doc('Brief v3.pdf')]);
    expect(attach).toHaveBeenCalledTimes(1);
    expect(within(panel).queryByRole('checkbox', { name: 'These pictures are mine to use.' })).toBeNull();   // documents need no tick
    await waitFor(() => expect(within(chip(panel, 'Brief v3.pdf')).getByText(/PDF · \d+ characters/)).toBeTruthy(), { timeout: 3000 });
    fireEvent.change(within(panel).getByRole('textbox', { name: 'Message the assistant' }), { target: { value: 'Here is our brief' } });
    await act(async () => { fireEvent.click(sendBtn(panel)); });
    await waitFor(() => expect(stream).toHaveBeenCalledWith(15001, 'Here is our brief', null, expect.objectContaining({ attachments: [expect.stringMatching(/^a_/)] })));
    await waitFor(() => expect(within(panel).getByText(/I can see “Brief v3.pdf”/)).toBeTruthy());
    expect(within(panel).getByText('Brief v3.pdf', { selector: '.ads-as-attdoc b' })).toBeTruthy();
  });

  test('code and data files are turned away before they go', async () => {
    const attach = jest.spyOn(api, 'adsAttach');
    const panel = await open(15001);
    await choose(panel, [doc('app.js', 'text/javascript')]);
    expect(attach).not.toHaveBeenCalled();
    expect(within(panel).getByRole('alert').textContent).toMatch(/app\.js: only documents/);
  });

  test('Send waits while a file is checked; a failed read has Check again; a refused one can only be removed', async () => {
    F.settings.checkMs = 60;
    const del = jest.spyOn(api, 'adsDeleteAttachment');
    const panel = await open(15001);
    fireEvent.change(within(panel).getByRole('textbox', { name: 'Message the assistant' }), { target: { value: 'Read these' } });
    await choose(panel, [doc('down.pdf'), doc('locked.pdf')]);
    expect(sendBtn(panel).disabled).toBe(true);
    expect(within(panel).getByText('Checking your files…')).toBeTruthy();
    await waitFor(() => expect(within(chip(panel, 'down.pdf')).getByText('Not checked')).toBeTruthy(), { timeout: 3000 });
    await waitFor(() => expect(within(chip(panel, 'locked.pdf')).getByText(/locked with a password/)).toBeTruthy(), { timeout: 3000 });
    expect(within(chip(panel, 'locked.pdf')).queryByRole('button', { name: 'Check again' })).toBeNull();
    expect(sendBtn(panel).disabled).toBe(true);
    expect(within(panel).getByText('Remove what can’t be sent first.')).toBeTruthy();
    await act(async () => { fireEvent.click(within(chip(panel, 'down.pdf')).getByRole('button', { name: 'Check again' })); });
    await waitFor(() => expect(within(chip(panel, 'down.pdf')).getByText(/PDF · \d+ characters/)).toBeTruthy(), { timeout: 3000 });
    await act(async () => { fireEvent.click(within(panel).getByRole('button', { name: 'Remove locked.pdf' })); });
    await waitFor(() => expect(within(panel).queryByText('locked.pdf')).toBeNull());
    expect(del).toHaveBeenCalledWith(15001, expect.stringMatching(/^a_/));
    expect(sendBtn(panel).disabled).toBe(false);
  });

  test('a message takes 10 files at most', async () => {
    const panel = await open(15001);
    await choose(panel, Array.from({ length: 12 }, (_, i) => doc(`part ${i + 1}.txt`, 'text/plain')));
    expect(within(panel).getAllByTestId('ads-at-chip')).toHaveLength(10);
    expect(within(panel).getByRole('alert').textContent).toMatch(/10 files at most/);
    expect(within(panel).getByRole('button', { name: 'Attach pictures or documents' }).disabled).toBe(true);
  });

  test('story door: a read document can become the script, after asking when there is one', async () => {
    const save = jest.spyOn(api, 'adsSaveScript');
    const panel = await open(15002);
    await choose(panel, [doc('Our script.docx', '')]);
    const use = await within(chip(panel, 'Our script.docx')).findByRole('button', { name: 'Use as my script' }, { timeout: 3000 });
    fireEvent.click(use);
    expect(within(chip(panel, 'Our script.docx')).getByText(/Replace your script with Our script.docx\?/)).toBeTruthy();
    await act(async () => { fireEvent.click(within(chip(panel, 'Our script.docx')).getByRole('button', { name: 'Replace' })); });
    await waitFor(() => expect(save).toHaveBeenCalledWith(15002, expect.stringMatching(/Marro\. Made for the first sip\./)));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Your script' }).value).toMatch(/Made for the first sip/));
  });

  test('picture door: chat ideas don’t count towards the 12', async () => {
    await F.call('upload', 15001, png('idea_one.png'), undefined, { from: 'chat' });
    await open(15001);
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'What idea_one.png is' }).value).toBe('reference'));
    const { ad } = await F.call('get', 15001);
    const counted = ad.uploads.filter((u) => ['product', 'logo', 'place', 'brand'].includes(u.role)).length;
    expect(counted).toBe(1);
  });
});

describe('the board’s “Your pictures” tray', () => {
  test('the user puts a picture on a scene with “Use on scene”', async () => {
    const put = jest.spyOn(api, 'adsSceneFromUpload');
    await open(15003);
    const tray = await screen.findByRole('region', { name: 'Your pictures' });
    const pick = within(tray).getByRole('combobox', { name: 'Use talvo_speaker.jpg on a scene' });
    await act(async () => { fireEvent.change(pick, { target: { value: '2' } }); });
    // scene 2 is drawn, so the drop menu asks first (17 Dec); Use as the whole picture sends replace
    const menu = await screen.findByRole('dialog', { name: 'Your picture on scene 2' });
    await act(async () => { fireEvent.click(within(menu).getByRole('button', { name: 'Use as the whole picture' })); });
    expect(put).toHaveBeenCalledWith(15003, 2, 'u_talvo1', { mode: 'replace' });
  });

  test('an idea with people is repainted first, then lands on its scene', async () => {
    F.settings.checkMs = 0;
    await F.call('upload', 15003, png('people_idea.png'), undefined, { from: 'chat' });
    await new Promise((r) => setTimeout(r, 5));
    F.settings.checkMs = 80;
    await open(15003);
    const tray = await screen.findByRole('region', { name: 'Your pictures' });
    const pick = within(tray).getByRole('combobox', { name: 'Use people_idea.png on a scene' });
    expect(within(tray).getByText('idea · people')).toBeTruthy();
    await act(async () => { fireEvent.change(pick, { target: { value: '1' } }); });
    const menu = await screen.findByRole('dialog', { name: 'Your picture on scene 1' });
    await act(async () => { fireEvent.click(within(menu).getByRole('button', { name: 'Use as the whole picture' })); });
    await waitFor(() => expect(within(tray).getByText('Repainting for scene 1…')).toBeTruthy());
    await waitFor(() => expect(within(tray).queryByText('Repainting for scene 1…')).toBeNull(), { timeout: 4000 });
    const { ad } = await F.call('get', 15003);
    const up = ad.uploads.find((u) => u.name === 'people_idea.png');
    expect(up.status).toBe('painted');
    expect(ad.scenes[0].picture.url).toBe(up.url);
    expect(ad.scenes[0].approved).toBe(false);
  });
});

describe('the help button', () => {
  test('an open advert marks <body> so the app hides its help button; leaving takes the mark off', async () => {
    expect(document.body.classList.contains('ads-advert-open')).toBe(false);
    await open(15001);
    expect(document.body.classList.contains('ads-advert-open')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Your adverts' }));   // the Ads bar at the top
    await waitFor(() => expect(document.body.classList.contains('ads-advert-open')).toBe(false));
  });
});
