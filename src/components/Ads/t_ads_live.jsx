// src/components/Ads/t_ads_live.jsx
// The scene board's calls as they reach the server (no samples): the routes and bodies of
// contract sections 7 and 8, and the plain sentences for their refusals.

jest.mock('./adsConfig', () => ({ ...jest.requireActual('./adsConfig'), ADS_FIXTURES_ON: false }));
jest.mock('../../api', () => {
  const ok = () => Promise.resolve({ data: { ad: { id: 1 } } });
  return { __esModule: true, default: { get: jest.fn(ok), post: jest.fn(ok), put: jest.fn(ok), patch: jest.fn(ok), delete: jest.fn(ok) } };
});

const http = require('../../api').default;
const A = require('./adsApi');

beforeEach(() => { jest.clearAllMocks(); });
const sent = () => http.post.mock.calls[0].slice(0, 2);

test('draw: every scene without a picture (no body), or only the scenes named', async () => {
  await A.adsDrawScenes(15);
  expect(sent()).toEqual(['/ads/15/scenes/draw', null]);
  http.post.mockClear();
  await A.adsDrawScenes(15, [2, 5]);
  expect(sent()).toEqual(['/ads/15/scenes/draw', { scenes: [2, 5] }]);
});

test('approve, not yet, fix, draw again, undo, my own picture', async () => {
  await A.adsApproveScene(15, 3); expect(sent()).toEqual(['/ads/15/scenes/3/approve', null]); http.post.mockClear();
  await A.adsUnapproveScene(15, 3); expect(sent()).toEqual(['/ads/15/scenes/3/unapprove', null]); http.post.mockClear();
  await A.adsFixScene(15, 3, 'warmer'); expect(sent()).toEqual(['/ads/15/scenes/3/fix', { note: 'warmer' }]); http.post.mockClear();
  await A.adsRedrawScene(15, 3); expect(sent()).toEqual(['/ads/15/scenes/3/redraw', {}]); http.post.mockClear();
  await A.adsRedrawScene(15, 3, 'darker'); expect(sent()).toEqual(['/ads/15/scenes/3/redraw', { note: 'darker' }]); http.post.mockClear();
  await A.adsUndoScene(15, 3); expect(sent()).toEqual(['/ads/15/scenes/3/undo', null]); http.post.mockClear();
  await A.adsSceneFromUpload(15, 3, 'u_1'); expect(sent()).toEqual(['/ads/15/scenes/3/picture', { upload_id: 'u_1' }]);
});

test('the estimate and Shoot', async () => {
  http.get.mockResolvedValueOnce({ data: { estimate: { credits: 120 } } });
  expect(await A.adsEstimate(15)).toEqual({ estimate: { credits: 120 } });
  expect(http.get.mock.calls[0][0]).toBe('/ads/15/estimate');
  await A.adsShoot(15);
  expect(sent()).toEqual(['/ads/15/shoot', null]);
});

test('the board’s refusals read as plain sentences', () => {
  const e = (code, status = 409) => ({ response: { status, data: { code } } });   // no sentence of its own: ours is used
  expect(A.adsError(e('stale'))).toMatch(/Plan them again/);
  expect(A.adsError(e('nothing_to_undo'))).toMatch(/no earlier picture/);
  expect(A.adsError(e('nothing_to_draw'))).toMatch(/already has its picture/);
  expect(A.adsError(e('already_shot'))).toMatch(/new take/);
  expect(A.adsError(e('credits_unavailable', 503))).toMatch(/nothing was started/);
  expect(A.adsCreditsBlocked({ response: { status: 402, data: { code: 'insufficient_credits', needed: 200, available: 10, short_by: 190 } } }).shortBy).toBe(190);
});

test('a kit’s own photo: multipart file, role, rights and name; Check again', async () => {
  global.FormData = global.FormData || class { constructor() { this.m = []; } append(k, v) { this.m.push([k, v]); } };
  await A.adsKitUpload(7, { name: 'jar.png' }, 'product', 'Jar');
  const [url, form] = sent();
  expect(url).toBe('/ads/brand-kits/7/uploads');
  expect(form.get('role')).toBe('product');
  expect(form.get('rights')).toBe('1');
  expect(form.get('name')).toBe('Jar');
  http.post.mockClear();
  await A.adsCheckKitPicture(7, 'p_1');
  expect(sent()).toEqual(['/ads/brand-kits/7/pictures/p_1/check', null]);
});

test('an advert’s brand kit: a kit, or none', async () => {
  await A.adsSetBrand(15, 7);
  expect(http.put.mock.calls[0].slice(0, 2)).toEqual(['/ads/15/brand', { kit_id: 7 }]);
  await A.adsSetBrand(15, null);
  expect(http.put.mock.calls[1].slice(0, 2)).toEqual(['/ads/15/brand', { kit_id: null }]);
});
