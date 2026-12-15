// src/components/Ads/t_ads_stream.jsx
// The chat stream as it reaches the server (no samples): the POST, the CSRF header from the
// cookie, NDJSON cut across chunks, Stop, and an error before the stream starts.

import { TextEncoder, TextDecoder } from 'util';

jest.mock('./adsConfig', () => ({ ...jest.requireActual('./adsConfig'), ADS_FIXTURES_ON: false }));
jest.mock('../../api', () => ({ __esModule: true, default: {} }));
jest.mock('../../config/environment', () => ({ __esModule: true, default: { API_BASE_URL: 'https://api.test' } }));

if (!global.TextDecoder) global.TextDecoder = TextDecoder;
const enc = new TextEncoder();
const { adsChatStream, adsError } = require('./adsApi');

function streamOf(chunks, { stopAfter = null, signal = null } = {}) {
  let i = 0;
  return {
    ok: true, status: 200,
    body: {
      getReader: () => ({
        read: async () => {
          if (signal && signal.aborted) { const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
          if (stopAfter != null && i === stopAfter) { const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
          if (i >= chunks.length) return { done: true, value: undefined };
          return { done: false, value: enc.encode(chunks[i++]) };
        },
      }),
    },
  };
}

beforeEach(() => { document.cookie = 'av_csrf=tok%2Ben'; });

test('POSTs the message with the CSRF header and reads every line, even one cut in two', async () => {
  global.fetch = jest.fn(async () => streamOf([
    '{"type":"provider_start"}\n{"type":"token","response":"Hel',
    'lo"}\n{"type":"cards","cards":[{"id":"c_1"}]}\n',
    '{"type":"done","message_id":"m_9","response":"Hello","suggestions":["Again"]}',
  ]));
  const seen = [];
  const r = await adsChatStream(7, 'Hi', 3, { onEvent: (e) => seen.push(e) });
  expect(r).toEqual({ stopped: false });
  const [url, init] = global.fetch.mock.calls[0];
  expect(url).toBe('https://api.test/api/ads/7/chat');
  expect(init.method).toBe('POST');
  expect(init.credentials).toBe('include');
  expect(init.headers['X-CSRF-Token']).toBe('tok+en');
  expect(JSON.parse(init.body)).toEqual({ message: 'Hi', about_scene: 3 });
  expect(seen.map((e) => e.type)).toEqual(['provider_start', 'token', 'cards', 'done']);
  expect(seen[1].response).toBe('Hello');
  expect(seen[3].response).toBe('Hello');
});

test('about_scene that isn’t a scene number is sent as null', async () => {
  global.fetch = jest.fn(async () => streamOf([]));
  await adsChatStream(7, 'Hi', 'x');
  expect(JSON.parse(global.fetch.mock.calls[0][1].body).about_scene).toBeNull();
});

test('Stop while reading answers { stopped: true }', async () => {
  global.fetch = jest.fn(async () => streamOf(['{"type":"token","response":"a"}\n', '{"type":"token","response":"b"}\n'], { stopAfter: 1 }));
  const seen = [];
  expect(await adsChatStream(7, 'Hi', null, { onEvent: (e) => seen.push(e) })).toEqual({ stopped: true });
  expect(seen).toHaveLength(1);
});

test('an error before the stream starts has the axios shape, so it reads as a plain sentence', async () => {
  global.fetch = jest.fn(async () => ({ ok: false, status: 409, json: async () => ({ error: 'This advert can only be watched.', code: 'read_only' }) }));
  const e = await adsChatStream(7, 'Hi').catch((x) => x);
  expect(e.response.status).toBe(409);
  expect(adsError(e)).toBe('This advert can only be watched.');
});
