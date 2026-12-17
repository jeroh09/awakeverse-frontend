// src/components/Ads/t_ads_u5.jsx
// U5: the scene board (contract sections 7 and 8) against the sample adverts: 15003 TALVO (seven
// scenes, five approved, scene 6 drawn twice), 15004 VERDO (being filmed) and 15001 SOLVARI
// planned from the picture door (three scenes, no pictures yet).

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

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
  Object.assign(F.settings, { delay: 0, streamMs: 0, checkMs: 0, drawMs: 0, filmMs: 0, credits: 1240 });
});

const SLOW = { timeout: 4000 };
const open = async (id) => {
  window.history.replaceState(null, '', `/app#ads/ad/${id}`);
  render(<AdsMode />);
  await screen.findByRole('heading', { name: 'Your scenes' });
  const panel = screen.getByRole('complementary', { name: 'Assistant' });
  await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
  return panel;
};
const card = (n) => screen.getByRole('button', { name: `Open scene ${n}` }).closest('.ads-sb-card');
const dock = () => document.querySelector('.ads-sb-dock');
const sheet = () => screen.getByRole('dialog', { name: /^Scene \d$/ });
const adNow = async (id) => (await api.adsGet(id)).ad;

describe('the board', () => {
  test('every scene is a card: its number, kind, picture, words and line; approved ones carry the seal', async () => {
    const panel = await open(15003);
    expect(document.querySelectorAll('.ads-sb-card')).toHaveLength(7);
    expect(within(card(1)).getByLabelText('Approved')).toBeTruthy();
    expect(within(card(1)).getByText('Mornings start here.')).toBeTruthy();
    expect(within(card(6)).queryByLabelText('Approved')).toBeNull();
    expect(within(card(6)).getByText('Drawn 2×')).toBeTruthy();
    expect(within(card(7)).getByText('Screen')).toBeTruthy();
    expect(within(card(2)).getByText('Moment')).toBeTruthy();
    expect(within(panel).getByText('Your scenes · nothing is filmed until Shoot')).toBeTruthy();
    // the assistant's chat is open on the board, as on the talk screens
    expect(within(panel).getByRole('tab', { name: 'Chat' }).getAttribute('aria-selected')).toBe('true');
  });

  test('the dock counts the approved scenes, says what is left, prices the film, and holds Shoot until ready', async () => {
    await open(15003);
    expect(dock().querySelector('.ads-sb-meter b').textContent).toBe('5 of 7 approved');
    expect(within(dock()).getByText('2 scenes are not approved yet.')).toBeTruthy();
    await waitFor(() => expect(within(dock()).getByText('credits')).toBeTruthy());
    expect(within(dock()).getByRole('button', { name: 'Shoot the advert' }).disabled).toBe(true);
    expect(dock().querySelectorAll('.ads-sb-segs i.is-ok')).toHaveLength(5);
  });

  test('Approve and Not yet from a card', async () => {
    await open(15003);
    fireEvent.click(within(card(6)).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(card(6)).getByLabelText('Approved')).toBeTruthy());
    expect(dock().querySelector('.ads-sb-meter b').textContent).toBe('6 of 7 approved');
    expect(within(dock()).getByText('1 scene is not approved yet.')).toBeTruthy();
    fireEvent.click(within(card(6)).getByRole('button', { name: 'Not yet' }));
    await waitFor(() => expect(within(card(6)).queryByLabelText('Approved')).toBeNull());
  });

  test('with every scene approved: Ready to shoot, and Shoot asks once more before filming', async () => {
    await open(15003);
    fireEvent.click(within(card(6)).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(card(6)).getByLabelText('Approved')).toBeTruthy());
    fireEvent.click(within(card(7)).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(dock()).getByText('Ready to shoot')).toBeTruthy());
    const go = within(dock()).getByRole('button', { name: 'Shoot the advert' });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
    const ask = within(dock()).getByRole('group', { name: 'Shoot the advert?' });
    expect(within(ask).getByText(/Only what is filmed is charged/)).toBeTruthy();
    fireEvent.click(within(ask).getByRole('button', { name: 'Not yet' }));
    expect(within(dock()).getByRole('button', { name: 'Shoot the advert' })).toBeTruthy();
    expect((await adNow(15003)).stage).toBe('scene_review');
  });

  test('Shoot: the advert is filmed scene by scene; Stop keeps what was filmed and opens the board again', async () => {
    F.settings.filmMs = 3000;
    await open(15003);
    fireEvent.click(within(card(6)).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(card(6)).getByLabelText('Approved')).toBeTruthy());
    fireEvent.click(within(card(7)).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(dock()).getByRole('button', { name: 'Shoot the advert' }).disabled).toBe(false));
    fireEvent.click(within(dock()).getByRole('button', { name: 'Shoot the advert' }));
    fireEvent.click(within(dock()).getByRole('button', { name: 'Shoot now' }));
    await waitFor(() => expect(within(dock()).getByText(/of 7 filmed/)).toBeTruthy());
    expect(within(dock()).getByText(/^Filming scene \d \(\d of \d\) · You can leave this page\.$/)).toBeTruthy();   // the job's own words (17 Dec)
    expect(within(card(1)).getByText('Filming…')).toBeTruthy();
    expect(within(card(2)).getByText('Waiting to be filmed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    fireEvent.click(within(dock()).getByRole('button', { name: 'Stop filming' }));
    await waitFor(() => expect(screen.getByText(/Filming was stopped/)).toBeTruthy());
    const ad = await adNow(15003);
    expect(ad.stage).toBe('scene_review');
    expect(within(dock()).getByRole('button', { name: 'Shoot the advert' })).toBeTruthy();
  });

  test('a filmed advert moves on from the board when the last clip lands', async () => {
    await open(15003);
    await api.adsApproveScene(15003, 6);
    fireEvent.click(within(card(7)).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(dock()).getByRole('button', { name: 'Shoot the advert' }).disabled).toBe(false));
    fireEvent.click(within(dock()).getByRole('button', { name: 'Shoot the advert' }));
    fireEvent.click(within(dock()).getByRole('button', { name: 'Shoot now' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Your scenes' })).toBeNull(), SLOW);
    expect(['shot', 'finishing']).toContain((await adNow(15003)).stage);   // finishing starts by itself
  });

  test('not enough credits: a top-up card, and nothing is started', async () => {
    F.settings.credits = 10;
    await open(15003);
    await api.adsApproveScene(15003, 6);
    fireEvent.click(within(card(7)).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(dock()).getByRole('button', { name: 'Shoot the advert' }).disabled).toBe(false));
    fireEvent.click(within(dock()).getByRole('button', { name: 'Shoot the advert' }));
    fireEvent.click(within(dock()).getByRole('button', { name: 'Shoot now' }));
    const top = await screen.findByText('Top up to film');
    const box = top.closest('.ads-sb-short');
    expect(within(box).getByRole('link', { name: 'Top up credits' }).getAttribute('href')).toBe('/billing');
    expect((await adNow(15003)).stage).toBe('scene_review');
    fireEvent.click(within(box).getByRole('button', { name: 'Not now' }));
    expect(screen.queryByText('Top up to film')).toBeNull();
  });

  test('a board being filmed is fixed: no buttons on the cards, the clips told, Stop in the dock', async () => {
    await open(15004);
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(within(card(1)).getByText('Filmed')).toBeTruthy();
    expect(within(card(3)).getByText('Filming…')).toBeTruthy();
    expect(dock().querySelector('.ads-sb-meter b').textContent).toBe('2 of 4 filmed');
    expect(within(dock()).getByRole('button', { name: 'Stop filming' })).toBeTruthy();
    expect(screen.getByText('The scenes are fixed while the advert is filmed.')).toBeTruthy();
  });
});

describe('drawing', () => {
  test('a freshly planned advert: every card waits for its picture; Draw the pictures draws them all', async () => {
    F.settings.drawMs = 30;
    window.history.replaceState(null, '', '/app#ads/ad/15001');
    render(<AdsMode />);
    const panel = await screen.findByRole('complementary', { name: 'Assistant' });
    await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
    const c = within(panel).getByText(/Café counter → the barista/).closest('.ads-as-card');
    fireEvent.click(within(c).getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(within(c).getByText('✓ Applied')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Plan the scenes →' }));
    await screen.findByRole('heading', { name: 'Your scenes' });
    expect(screen.getAllByText('Not drawn yet')).toHaveLength(3);
    expect(within(dock()).getByText('3 scenes still need a picture.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Draw the pictures' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy());
    await waitFor(() => expect(screen.queryAllByText('Not drawn yet')).toHaveLength(0), SLOW);
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Approve' })).toHaveLength(3), SLOW);
    expect((await adNow(15001)).stage).toBe('scene_review');
  });

  test('Stop while drawing keeps the pictures already drawn', async () => {
    F.settings.drawMs = 60000;
    window.history.replaceState(null, '', '/app#ads/ad/15001');
    render(<AdsMode />);
    const panel = await screen.findByRole('complementary', { name: 'Assistant' });
    await waitFor(() => expect(within(panel).queryByText('Loading the chat…')).toBeNull());
    const c = within(panel).getByText(/Café counter → the barista/).closest('.ads-as-card');
    fireEvent.click(within(c).getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(within(c).getByText('✓ Applied')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Plan the scenes →' }));
    await screen.findByRole('heading', { name: 'Your scenes' });
    fireEvent.click(within(card(2)).getByRole('button', { name: 'Draw this one' }));
    await waitFor(() => expect(within(card(2)).getAllByText('Drawing…').length).toBeGreaterThan(0));
    expect(screen.getByText('Drawing 1 picture…')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await waitFor(() => expect(screen.getByText(/Stopped. What was already made is kept./)).toBeTruthy());
    expect(screen.getAllByText('Not drawn yet')).toHaveLength(3);
    expect((await adNow(15001)).stage).toBe('scenes_planned');
  });

  test('a script changed since planning: plan again first (unchanged scenes keep their pictures); drawing waits', async () => {
    await open(15003);
    const ad = await adNow(15003);
    await api.adsSaveScript(15003, `${ad.scenes.map((sc) => `VISUAL: ${sc.what}`).join('\n')}\nVISUAL: The speaker, switched off at night`);
    fireEvent.click(within(card(6)).getByRole('button', { name: 'Approve' }));   // any change brings the advert back
    const stale = await screen.findByText(/Scene 8 changed in the script\. Plan again; the other scenes keep their pictures/);   // the new block is named
    expect(screen.queryByRole('button', { name: /^Draw the/ })).toBeNull();
    fireEvent.click(within(stale.closest('.ads-sb-stale')).getByRole('button', { name: 'Plan the scenes again' }));
    await waitFor(() => expect(document.querySelectorAll('.ads-sb-card')).toHaveLength(8));
    expect(screen.queryByText(/changed in the script\. Plan again/)).toBeNull();
    expect(within(card(1)).getByLabelText('Approved'));
    expect(within(card(8)).getByText('Not drawn yet')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Draw the other 1' })).toBeTruthy();
  });
});

describe('the scene sheet', () => {
  test('opens large from a card, with what the scene is, its line and the push-in end of a screen shot', async () => {
    await open(15003);
    fireEvent.click(screen.getByRole('button', { name: 'Open scene 7' }));
    const s = sheet();
    expect(within(s).getByText('Close-up: TALVO, GOOD MORNING on the display')).toBeTruthy();
    expect(within(s).getByText('TALVO. Your mornings, heard.')).toBeTruthy();
    expect(within(s).getByAltText('Scene 7: where the push-in ends')).toBeTruthy();
    expect(within(s).getByText('5 s')).toBeTruthy();
    fireEvent.click(within(s).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('Fix it needs a note; the fix draws a new picture, which must be approved again', async () => {
    await open(15003);
    fireEvent.click(within(card(1)).getByRole('button', { name: 'Fix' }));
    const s = sheet();
    const fix = within(s).getByRole('button', { name: 'Fix it' });
    expect(fix.disabled).toBe(true);
    fireEvent.change(within(s).getByLabelText('What should change?'), { target: { value: 'warmer light' } });
    expect(fix.disabled).toBe(false);
    fireEvent.click(fix);
    await waitFor(() => expect(within(sheet()).getByText('Fixed: warmer light')).toBeTruthy(), SLOW);
    expect(within(card(1)).getByText('Drawn 2×')).toBeTruthy();
    expect(within(card(1)).queryByLabelText('Approved')).toBeNull();
    expect(within(sheet()).getByLabelText('What should change?').value).toBe('');
  });

  test('Undo goes back to the picture before; then there is nothing to undo', async () => {
    await open(15003);
    fireEvent.click(screen.getByRole('button', { name: 'Open scene 6' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Undo last change' }));
    await waitFor(() => expect(within(sheet()).getByText('Back to the earlier picture.')).toBeTruthy());
    expect(within(sheet()).queryByRole('button', { name: 'Undo last change' })).toBeNull();
    expect(within(card(6)).queryByText(/Drawn \d×/)).toBeNull();
  });

  test('Approve from the sheet; a scene already approved says Not yet', async () => {
    await open(15003);
    fireEvent.click(screen.getByRole('button', { name: 'Open scene 6' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(sheet()).getByText('✓ Approved')).toBeTruthy());
    expect(within(sheet()).getByRole('button', { name: 'Not yet' })).toBeTruthy();
  });

  test('Use one of my pictures: the checked ones and the logo; a drawn scene asks how', async () => {
    await open(15003);
    fireEvent.click(screen.getByRole('button', { name: 'Open scene 2' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Use one of my pictures' }));
    const mine = within(sheet()).getAllByRole('button', { name: /^Use .* for scene 2$/ });
    expect(mine).toHaveLength(2);   // the logo too: it can be put into the drawn picture (17 Dec)
    fireEvent.click(mine[0]);
    const menu = within(sheet()).getByRole('dialog', { name: 'Your picture on scene 2' });
    fireEvent.click(within(menu).getByRole('button', { name: 'Use as the whole picture' }));
    await waitFor(() => expect(within(sheet()).getByText('Your own picture.')).toBeTruthy());
    expect((await adNow(15003)).scenes[1].approved).toBe(false);
  });

  test('Ask the assistant about this scene: the sheet closes, the message is about the scene, and a fix card applies', async () => {
    const panel = await open(15003);
    fireEvent.click(screen.getByRole('button', { name: 'Open scene 6' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Ask the assistant about this scene' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(panel).getByText('About scene 6')).toBeTruthy();
    const box = within(panel).getByRole('textbox', { name: 'Message the assistant about scene 6' });
    expect(document.activeElement).toBe(box);
    fireEvent.change(box, { target: { value: 'make the shelf oak' } });
    fireEvent.submit(box.closest('form'));
    await waitFor(() => expect(within(panel).getByText(/Here’s a fix for scene 6/)).toBeTruthy());
    await waitFor(() => expect(within(panel).getByText('Fix: make the shelf oak')).toBeTruthy());
    expect(within(panel).getAllByText('About scene 6').length).toBeGreaterThan(0);
    const c = within(panel).getByText('Fix: make the shelf oak').closest('.ads-as-card');
    fireEvent.click(within(c).getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(within(c).getByText('✓ Applied')).toBeTruthy());
    await waitFor(async () => expect((await adNow(15003)).scenes[5].picture.versions).toBe(3), SLOW);
    // the chip goes when the user says so
    fireEvent.click(within(panel).getByRole('button', { name: 'Stop talking about scene 6' }));
    expect(within(panel).getByRole('textbox', { name: 'Message the assistant' })).toBeTruthy();
  });
});
