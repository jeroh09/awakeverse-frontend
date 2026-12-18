// src/components/Ads/t_ads_script.jsx
// Editing the script by hand on every door (script-edit contract, 17 Dec 2026), against the
// sample adverts: the shared ScriptPaper sheet, Edit on the idea and picture doors, Plan held
// while an edit isn't saved, the save line that says what happened to the scenes, a lines-only
// change that keeps the board, a changed block named on the board and its sheet, the plan's
// told line, offered script cards put aside, and the cast pictures under Who speaks.

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

jest.mock('../../contexts/UserContext', () => ({
  useUser: () => ({ user: { credits_balance: 1240 }, getSubscriptionInfo: () => null }),
}));
jest.mock('../../api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));

const F = require('./adsFixtures');
const api = require('./adsApi');
const AdsMode = require('./AdsMode').default;
const WhoSpeaks = require('./WhoSpeaks').default;
const { savedLine } = require('./ScriptPaper');
const { staleWhat } = require('./SceneBoard');

beforeAll(() => {
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  window.HTMLMediaElement.prototype.pause = () => {};
});
beforeEach(() => {
  F.resetSamples();
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0, drawMs: 0, filmMs: 0, credits: 1240 });
});
afterEach(() => { window.history.replaceState(null, '', '/'); });

const openAd = async (id) => {
  window.history.replaceState(null, '', `/app#ads/ad/${id}`);
  render(<AdsMode />);
  const panel = await screen.findByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
  return panel;
};
const adNow = async (id) => (await api.adsGet(id)).ad;
const planButton = () => screen.getByRole('button', { name: 'Plan the scenes →' });
const typeIn = (el, value) => fireEvent.change(el, { target: { value } });
// 15003's scenes as a script: one VISUAL: block each, with an optional spoken line.
const talvoScript = (ad, { line = {}, visual = {} } = {}) => ad.scenes.map((sc) => {
  const v = `VISUAL: ${visual[sc.n] || sc.what}`;
  return line[sc.n] ? `${v}\nNARRATOR: ${line[sc.n]}` : v;
}).join('\n\n');

describe('the save line and the stale line', () => {
  test('savedLine says what a save did to the scenes', () => {
    expect(savedLine({ scenes: [] })).toBe('Saved · the check ran again');
    expect(savedLine({ scenes: [{ n: 1 }], scenes_stale: false })).toBe('Saved · your scenes are unchanged');
    expect(savedLine({ scenes: [{ n: 1 }, { n: 2 }], scenes_stale: true, scenes_changed: [2] }))
      .toBe('Saved · scene 2 changed. Plan again: the others keep their pictures.');
    expect(savedLine({ scenes: [{ n: 1 }], scenes_stale: true, scenes_changed: [1, 3] }))
      .toBe('Saved · scenes 1, 3 changed. Plan again: the others keep their pictures.');
  });
  test('staleWhat names the scenes, or says the script changed', () => {
    expect(staleWhat({ scenes_changed: [2] })).toBe('Scene 2 changed in the script.');
    expect(staleWhat({ scenes_changed: [2, 5] })).toBe('Scenes 2, 5 changed in the script.');
    expect(staleWhat({ scenes_changed: [] })).toBe('The script changed.');
  });
});

describe('the idea door', () => {
  const toScript = async () => {
    await api.adsChoose(15006, 0);
    await api.adsWriteScript(15006);
    const panel = await openAd(15006);
    await screen.findByLabelText('The script');
    return panel;
  };

  test('Edit opens the sheet; an unsaved edit holds Plan and Rewrite; Cancel drops it', async () => {
    await toScript();
    expect(screen.getByText('Edit it yourself, or ask the assistant: it offers each change as a card.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const box = screen.getByRole('textbox', { name: 'Your script' });
    expect(box.value).toMatch(/TITLE:/);
    expect(screen.getByRole('button', { name: 'Rewrite' }).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(planButton().disabled).toBe(false);
    typeIn(box, `${box.value}\nNARRATOR: One more line.`);
    await waitFor(() => expect(planButton().disabled).toBe(true));
    expect(screen.getByText('Save your script first, then plan the scenes.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('textbox', { name: 'Your script' })).toBeNull();
    expect(screen.getByLabelText('The script')).toBeTruthy();
    await waitFor(() => expect(planButton().disabled).toBe(false));
    expect((await adNow(15006)).script).not.toMatch(/One more line/);
  });

  test('Save (or Ctrl+S) sends the edit, closes the sheet and shows the new script', async () => {
    await toScript();
    const spy = jest.spyOn(api, 'adsSaveScript');
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const box = screen.getByRole('textbox', { name: 'Your script' });
    typeIn(box, box.value.replace(/TITLE: [^\n]*/, 'TITLE: My own title'));
    fireEvent.keyDown(box, { key: 's', ctrlKey: true });
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Your script' })).toBeNull());
    expect(spy).toHaveBeenCalledWith(15006, expect.stringMatching(/TITLE: My own title/));
    expect(screen.getByLabelText('The script').textContent).toMatch(/TITLE: My own title/);
    expect(planButton().disabled).toBe(false);
    const ad = await adNow(15006);
    expect(ad.script_by_user).toBe(true);
    spy.mockRestore();
  });

  test('no Edit once filming has begun', async () => {
    window.history.replaceState(null, '', '/app#ads/ad/15004');
    render(<AdsMode />);
    await screen.findByRole('complementary', { name: 'Assistant' });
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });
});

describe('the story door', () => {
  test('the sheet is the same: Save, and Plan waits for it', async () => {
    await openAd(15002);
    const box = screen.getByRole('textbox', { name: 'Your script' });
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    typeIn(box, `${box.value}\nMore.`);
    await waitFor(() => expect(planButton().disabled).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Saved · the check ran again');
    expect(planButton().disabled).toBe(false);
  });

  test('a save by hand puts aside the scripts the assistant offered', async () => {
    const before = (await api.adsChatHistory(15002)).messages.flatMap((m) => m.cards || []).filter((c) => c.kind === 'script');
    expect(before.some((c) => c.status === 'offered')).toBe(true);
    await api.adsSaveScript(15002, 'VISUAL: The door at dusk\nAMA: We made it.');
    const after = (await api.adsChatHistory(15002)).messages.flatMap((m) => m.cards || []).filter((c) => c.kind === 'script');
    expect(after.every((c) => c.status !== 'offered')).toBe(true);
    expect(after.some((c) => c.status === 'replaced')).toBe(true);
  });
});

describe('the picture door', () => {
  test('no script yet: no script section', async () => {
    await openAd(15001);
    expect(screen.queryByRole('heading', { name: 'The script' })).toBeNull();
  });

  test('with a script: it shows, styled, and Edit changes it', async () => {
    await api.adsSaveScript(15001, 'VISUAL: Café counter at dawn\nNARRATOR: Cold brew, made slow.');
    await openAd(15001);
    const box = screen.getByRole('heading', { name: 'The script' }).closest('.ads-tk-box');
    expect(within(box).getByText('VISUAL:')).toBeTruthy();
    fireEvent.click(within(box).getByRole('button', { name: 'Edit' }));
    const area = within(box).getByRole('textbox', { name: 'Your script' });
    typeIn(area, 'VISUAL: Café counter at dawn\nNARRATOR: Cold brew, made slower.');
    await waitFor(() => expect(planButton().disabled).toBe(true));
    fireEvent.click(within(box).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(within(box).queryByRole('textbox')).toBeNull());
    expect(box.textContent).toMatch(/made slower/);
    expect(planButton().disabled).toBe(false);
  });
});

describe('the board keeps the scenes that did not change', () => {
  test('only spoken lines changed: nothing is stale, pictures and approvals stay, the line follows', async () => {
    const ad = await adNow(15003);
    const r = await api.adsSaveScript(15003, talvoScript(ad, { line: { 1: 'Mornings, made new.' } }));
    expect(r.ad.scenes_stale).toBe(false);
    expect(r.ad.scenes_changed).toEqual([]);
    expect(r.ad.scenes[0].line.text).toBe('Mornings, made new.');
    expect(r.ad.scenes[0].approved).toBe(true);
    expect(r.ad.scenes.map((s) => s.picture.url)).toEqual(ad.scenes.map((s) => s.picture.url));
    await openAd(15003);
    await screen.findByRole('heading', { name: 'Your scenes' });
    expect(document.querySelector('.ads-sb-stale')).toBeNull();
    expect(screen.getByText('Mornings, made new.')).toBeTruthy();
  });

  test('a changed block is named on the board and its sheet; planning again keeps the others and says so', async () => {
    const ad = await adNow(15003);
    const r = await api.adsSaveScript(15003, talvoScript(ad, { visual: { 2: 'Inside: a long wall of speakers, all lit' } }));
    expect(r.ad.scenes_stale).toBe(true);
    expect(r.ad.scenes_changed).toEqual([2]);
    await openAd(15003);
    const stale = await screen.findByText('Scene 2 changed in the script. Plan again; the other scenes keep their pictures.');
    fireEvent.click(screen.getByRole('button', { name: 'Open scene 2' }));
    expect(within(screen.getByRole('dialog', { name: /^Scene 2$/ })).getByText(/This scene changed in the script/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog', { name: /^Scene 2$/ })).getByRole('button', { name: 'Close' }));
    const plan = jest.spyOn(api, 'adsPlanScenes');
    fireEvent.click(within(stale.closest('.ads-sb-stale')).getByRole('button', { name: 'Plan the scenes again' }));
    await waitFor(() => expect(document.querySelector('.ads-sb-stale')).toBeNull());
    const told = await plan.mock.results[0].value;
    expect(told.told).toContain('6 scenes whose words did not change kept their pictures.');
    const after = await adNow(15003);
    expect(after.scenes[1].picture.status).toBe('waiting');
    expect(after.scenes[0].approved).toBe(true);
    expect(after.scenes[0].picture.url).toBe(ad.scenes[0].picture.url);
    plan.mockRestore();
  });

  test('the same text again changes nothing', async () => {
    const ad = await adNow(15003);
    await api.adsSaveScript(15003, talvoScript(ad));
    const again = await api.adsSaveScript(15003, talvoScript(ad));
    expect(again.ad.scenes_stale).toBe(false);
  });
});

describe('cast pictures under Who speaks', () => {
  test('a person with a cast picture shows it; one that will be drawn again says so', async () => {
    const ad = await adNow(15002);
    const [a, b] = ad.cast.filter((p) => p.role !== 'narrator');
    ad.cast_pictures = [
      { key: a.key, name: a.name, url: 'data:image/png;base64,AA==', small_url: 'data:image/png;base64,AA==', current: true },
      { key: b.key, name: b.name, url: 'data:image/png;base64,AA==', small_url: 'data:image/png;base64,AA==', current: false },
    ];
    render(<WhoSpeaks ad={ad} setAd={() => {}} />);
    expect(screen.getByAltText(`${a.name}’s cast picture`)).toBeTruthy();
    expect(screen.getByAltText(`${b.name}’s cast picture`).closest('.ads-ws-face').className).toMatch(/is-old/);
    expect(screen.getAllByText('Will be drawn again')).toHaveLength(1);
  });
});

describe('Edit on the chat’s script card', () => {
  test('an offered script card opens as a sheet; Save keeps the edit as my script and puts the card aside', async () => {
    const panel = await openAd(15002);
    const card = within(panel).getByText('Script · 6 scenes').closest('.ads-as-card');
    const spy = jest.spyOn(api, 'adsSaveScript');
    fireEvent.click(within(card).getByRole('button', { name: 'Edit' }));
    const box = within(card).getByRole('textbox', { name: 'Edit the script' });
    expect(box.value).toMatch(/VISUAL:/);
    typeIn(box, `${box.value}\nVISUAL: The last candle goes out`);
    fireEvent.click(within(card).getByRole('button', { name: 'Save as my script' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(15002, expect.stringMatching(/The last candle goes out$/)));
    await waitFor(() => expect(within(panel).getByText(/Replaced by a newer script or your edit/)).toBeTruthy());
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Your script' }).value).toMatch(/The last candle goes out/));
    expect((await adNow(15002)).script_by_user).toBe(true);
    spy.mockRestore();
  });

  test('Cancel leaves the card as it was; no Edit on a card that is not a script', async () => {
    const panel = await openAd(15002);
    const card = within(panel).getByText('Script · 6 scenes').closest('.ads-as-card');
    fireEvent.click(within(card).getByRole('button', { name: 'Edit' }));
    fireEvent.click(within(card).getByRole('button', { name: 'Cancel' }));
    expect(within(card).queryByRole('textbox')).toBeNull();
    expect(within(card).getByRole('button', { name: 'Apply' })).toBeTruthy();
    const others = [...panel.querySelectorAll('.ads-as-card')].filter((c) => !/Script ·|Plan ·/.test(c.textContent));
    others.forEach((c) => expect(within(c).queryByRole('button', { name: 'Edit' })).toBeNull());
  });
});

describe('the drop menu: a picture of mine into a scene', () => {
  const tray = () => screen.getByRole('region', { name: 'Your pictures' });
  test('a drawn scene asks: Put it in the picture sends insert with where and as; it is drawn in', async () => {
    const put = jest.spyOn(api, 'adsSceneFromUpload');
    await openAd(15003);
    fireEvent.change(within(tray()).getByRole('combobox', { name: 'Use talvo_speaker.jpg on a scene' }), { target: { value: '3' } });
    const menu = await screen.findByRole('dialog', { name: 'Your picture on scene 3' });
    expect(within(menu).getByRole('radio', { name: 'Product' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.change(within(menu).getByLabelText('Where?'), { target: { value: 'on the counter' } });
    fireEvent.click(within(menu).getByRole('button', { name: 'Put it in the picture' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(15003, 3, 'u_talvo1', { mode: 'insert', where: 'on the counter', as: 'product' }));
    await waitFor(async () => expect((await adNow(15003)).scenes[2].picture.note).toBe('Your picture was put in.'), { timeout: 3000 });
    const ad = await adNow(15003);
    expect(ad.scenes[2].uses).toContain('u_talvo1');
    expect(ad.scenes[2].approved).toBe(false);
    put.mockRestore();
  });
  test('the logo only goes in; Cancel sends nothing', async () => {
    const put = jest.spyOn(api, 'adsSceneFromUpload');
    await openAd(15003);
    fireEvent.change(within(tray()).getByRole('combobox', { name: 'Use talvo_logo.png on a scene' }), { target: { value: '1' } });
    const menu = await screen.findByRole('dialog', { name: 'Your picture on scene 1' });
    expect(within(menu).queryByRole('button', { name: 'Use as the whole picture' })).toBeNull();
    expect(within(menu).getByRole('radio', { name: 'Logo' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(menu).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: /Your picture on scene/ })).toBeNull();
    expect(put).not.toHaveBeenCalled();
    put.mockRestore();
  });
  test('a screen close-up takes the picture whole at once, with no menu', async () => {
    const put = jest.spyOn(api, 'adsSceneFromUpload');
    await openAd(15003);
    fireEvent.change(within(tray()).getByRole('combobox', { name: 'Use talvo_speaker.jpg on a scene' }), { target: { value: '7' } });
    await waitFor(() => expect(put).toHaveBeenCalledWith(15003, 7, 'u_talvo1', { mode: 'replace' }));
    expect(screen.queryByRole('dialog', { name: /Your picture on scene/ })).toBeNull();
    put.mockRestore();
  });
});
