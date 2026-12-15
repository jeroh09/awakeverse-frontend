// src/components/Ads/t_ads_off.jsx
// With ADS_UI_ON false the app is as before: no 'ads' view or hash, no Ads item, no /available call.

import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';

jest.mock('./adsConfig', () => ({ ...jest.requireActual('./adsConfig'), ADS_UI_ON: false }));
jest.mock('../../contexts/UserContext', () => ({ useUser: () => ({ user: null, getSubscriptionInfo: () => null }) }));
jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true, logout: () => {} }) }));
jest.mock('../ProfileButton', () => () => null);
jest.mock('../../api', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.resolve({ data: {} })), post: jest.fn() } }));

const api = require('../../api').default;
const { AppViewProvider, useAppView, VIEW_STATES } = require('../../contexts/AppViewContext');
const Header = require('../Header/Header').default;

test('switch off: no Ads view, #ads stays chat, no Ads item, nothing asked of the server', async () => {
  expect(VIEW_STATES.ADS).toBeUndefined();
  expect(Object.values(VIEW_STATES)).not.toContain('ads');
  window.history.replaceState(null, '', '/app#ads');
  let seen = null;
  function Probe() { seen = useAppView().currentView; return null; }
  render(<AppViewProvider><Probe /><Header /></AppViewProvider>);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Film' })).toBeTruthy());
  await act(() => new Promise((r) => setTimeout(r, 20)));
  expect(seen).not.toBe('ads');
  expect(screen.queryByRole('button', { name: 'Ads' })).toBeNull();
  expect(api.get.mock.calls.filter(([u]) => String(u).includes('/ads/'))).toEqual([]);
});
