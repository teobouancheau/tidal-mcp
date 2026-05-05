import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/utils/token-store.js', () => ({
  loadTokens: vi.fn().mockResolvedValue(null),
  saveTokens: vi.fn().mockResolvedValue(undefined),
  clearTokens: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../src/utils/client-credentials.js', () => ({
  getClientCredentialsToken: vi.fn(),
  clearClientCredentialsCache: vi.fn(),
}));

vi.mock('../../src/utils/authorization-code.js', () => ({
  refreshUserToken: vi.fn(),
  startLoginFlow: vi.fn(),
}));

import { getAccessToken, getUserAccessToken, isLoggedIn, logout, clearAllCaches, TidalAuthError } from '../../src/utils/auth.js';
import * as tokenStore from '../../src/utils/token-store.js';
import * as clientCreds from '../../src/utils/client-credentials.js';

describe('auth orchestrator', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, TIDAL_CLIENT_ID: 'test-id', TIDAL_CLIENT_SECRET: 'test-secret' };
    clearAllCaches();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('throws when credentials are missing', async () => {
    delete process.env.TIDAL_CLIENT_ID;
    delete process.env.TIDAL_CLIENT_SECRET;

    await expect(getAccessToken()).rejects.toThrow(TidalAuthError);
    await expect(getAccessToken()).rejects.toThrow('Missing TIDAL_CLIENT_ID');
  });

  it('falls back to client credentials when no user tokens', async () => {
    vi.mocked(tokenStore.loadTokens).mockResolvedValue(null);
    vi.mocked(clientCreds.getClientCredentialsToken).mockResolvedValue('cc-token-123');

    const token = await getAccessToken();

    expect(token).toBe('cc-token-123');
    expect(clientCreds.getClientCredentialsToken).toHaveBeenCalledWith('test-id', 'test-secret');
  });

  it('uses user token when available and valid', async () => {
    vi.mocked(tokenStore.loadTokens).mockResolvedValue({
      accessToken: 'user-token-abc',
      refreshToken: 'refresh-xyz',
      expiresAt: Date.now() + 3600_000,
      scopes: ['user.read'],
    });

    const token = await getAccessToken();

    expect(token).toBe('user-token-abc');
    expect(clientCreds.getClientCredentialsToken).not.toHaveBeenCalled();
  });

  it('getUserAccessToken returns null when no user token', async () => {
    vi.mocked(tokenStore.loadTokens).mockResolvedValue(null);

    const token = await getUserAccessToken();

    expect(token).toBeNull();
  });

  it('isLoggedIn returns false when no user token', async () => {
    vi.mocked(tokenStore.loadTokens).mockResolvedValue(null);

    const loggedIn = await isLoggedIn();

    expect(loggedIn).toBe(false);
  });

  it('isLoggedIn returns true when user token is valid', async () => {
    vi.mocked(tokenStore.loadTokens).mockResolvedValue({
      accessToken: 'user-token',
      refreshToken: 'refresh',
      expiresAt: Date.now() + 3600_000,
      scopes: ['user.read'],
    });

    const loggedIn = await isLoggedIn();

    expect(loggedIn).toBe(true);
  });

  it('logout clears tokens', async () => {
    await logout();

    expect(tokenStore.clearTokens).toHaveBeenCalled();
  });
});
