import { loadTokens, clearTokens, type StoredTokens } from './token-store.js';
import { getClientCredentialsToken, clearClientCredentialsCache } from './client-credentials.js';
import { refreshUserToken, startLoginFlow, type LoginSession } from './authorization-code.js';

const REFRESH_BUFFER_MS = 60_000;

export class TidalAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TidalAuthError';
  }
}

// --- Credentials ---

function getCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.TIDAL_CLIENT_ID;
  const clientSecret = process.env.TIDAL_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new TidalAuthError(
      'Missing TIDAL_CLIENT_ID or TIDAL_CLIENT_SECRET environment variables'
    );
  }

  return { clientId, clientSecret };
}

// --- User Token State ---

let userTokens: StoredTokens | null = null;
let initialized = false;

async function ensureInitialized(): Promise<void> {
  if (initialized) return;
  userTokens = await loadTokens();
  initialized = true;
}

function isUserTokenValid(): boolean {
  return userTokens !== null &&
    userTokens.accessToken.length > 0 &&
    Date.now() < userTokens.expiresAt - REFRESH_BUFFER_MS;
}

async function tryRefreshUserToken(): Promise<boolean> {
  if (!userTokens?.refreshToken) return false;

  const { clientId, clientSecret } = getCredentials();

  try {
    userTokens = await refreshUserToken(clientId, clientSecret, userTokens.refreshToken);
    return true;
  } catch {
    userTokens = null;
    return false;
  }
}

// --- Public API ---

/**
 * Returns the best available access token.
 * User token (if logged in) > Client Credentials token (catalogue only).
 */
export async function getAccessToken(): Promise<string> {
  await ensureInitialized();

  // Try user token first
  if (isUserTokenValid()) {
    if (!userTokens) {
      throw new TidalAuthError('User token state inconsistency');
    }
    return userTokens.accessToken;
  }

  // Try refresh
  if (userTokens?.refreshToken) {
    const refreshed = await tryRefreshUserToken();
    if (refreshed && userTokens) {
      return userTokens.accessToken;
    }
  }

  // Fallback to client credentials (catalogue only)
  const { clientId, clientSecret } = getCredentials();
  return getClientCredentialsToken(clientId, clientSecret);
}

/**
 * Returns the user access token, or null if not logged in.
 * Does NOT fall back to client credentials.
 */
export async function getUserAccessToken(): Promise<string | null> {
  await ensureInitialized();

  if (isUserTokenValid() && userTokens) {
    return userTokens.accessToken;
  }

  if (userTokens?.refreshToken) {
    const refreshed = await tryRefreshUserToken();
    if (refreshed && userTokens) {
      return userTokens.accessToken;
    }
  }

  return null;
}

/**
 * Returns true if the user is logged in with a valid or refreshable token.
 */
export async function isLoggedIn(): Promise<boolean> {
  const token = await getUserAccessToken();
  return token !== null;
}

/**
 * Starts the Authorization Code + PKCE login flow.
 * Returns a LoginSession with the URL to open and a method to wait for the callback.
 */
export function login(): LoginSession {
  const { clientId, clientSecret } = getCredentials();
  const session = startLoginFlow(clientId, clientSecret);

  // Override waitForCallback to also update local state
  const originalWait = session.waitForCallback;
  session.waitForCallback = async () => {
    const tokens = await originalWait();
    userTokens = tokens;
    return tokens;
  };

  return session;
}

/**
 * Logs out the user and clears stored tokens.
 */
export async function logout(): Promise<void> {
  userTokens = null;
  await clearTokens();
}

/**
 * Clears all cached tokens (user + client credentials). For testing.
 */
export function clearAllCaches(): void {
  userTokens = null;
  initialized = false;
  clearClientCredentialsCache();
}
