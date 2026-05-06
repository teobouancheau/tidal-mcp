import { z } from 'zod';
import { createServer, type Server } from 'http';
import { randomBytes, createHash } from 'crypto';
import { TidalAuthError } from './auth.js';
import { saveTokens, type StoredTokens } from './token-store.js';

const AUTHORIZATION_URL = 'https://login.tidal.com/authorize';
const TOKEN_ENDPOINT = 'https://auth.tidal.com/v1/oauth2/token';
const CALLBACK_PORT = 18888;
const REDIRECT_URI = `http://localhost:${CALLBACK_PORT}/callback`;
const LOGIN_TIMEOUT_MS = 300_000; // 5 minutes

const USER_SCOPES = [
  'collection.read',
  'collection.write',
  'playlists.read',
  'playlists.write',
  'user.read',
  'recommendations.read',
  'search.read',
  'search.write',
];

const tokenResponseSchema = z.object({
  access_token: z.string(),
  expires_in: z.number(),
  refresh_token: z.string().optional(),
  token_type: z.string(),
});

// --- PKCE ---

function generateCodeVerifier(): string {
  return randomBytes(32).toString('base64url');
}

function generateCodeChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

function generateState(): string {
  return randomBytes(16).toString('hex');
}

// --- Authorization URL ---

function buildAuthorizationUrl(
  clientId: string,
  codeChallenge: string,
  state: string
): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    scope: USER_SCOPES.join(' '),
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
  });

  return `${AUTHORIZATION_URL}?${params.toString()}`;
}

// --- Token Exchange ---

async function exchangeCodeForTokens(
  code: string,
  clientId: string,
  clientSecret: string,
  codeVerifier: string
): Promise<StoredTokens> {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI,
    client_id: clientId,
    client_secret: clientSecret,
    code_verifier: codeVerifier,
  });

  const response = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new TidalAuthError(`Token exchange failed (${response.status}): ${text}`);
  }

  const json: unknown = await response.json();
  const parsed = tokenResponseSchema.safeParse(json);

  if (!parsed.success) {
    throw new TidalAuthError('Invalid token exchange response');
  }

  const tokens: StoredTokens = {
    accessToken: parsed.data.access_token,
    refreshToken: parsed.data.refresh_token ?? '',
    expiresAt: Date.now() + parsed.data.expires_in * 1000,
    scopes: USER_SCOPES,
  };

  await saveTokens(tokens);
  return tokens;
}

// --- Refresh ---

export async function refreshUserToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string
): Promise<StoredTokens> {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    scope: USER_SCOPES.join(' '),
  });

  const response = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new TidalAuthError(`Token refresh failed (${response.status}): ${text}`);
  }

  const json: unknown = await response.json();
  const parsed = tokenResponseSchema.safeParse(json);

  if (!parsed.success) {
    throw new TidalAuthError('Invalid token refresh response');
  }

  const tokens: StoredTokens = {
    accessToken: parsed.data.access_token,
    refreshToken: parsed.data.refresh_token ?? refreshToken,
    expiresAt: Date.now() + parsed.data.expires_in * 1000,
    scopes: USER_SCOPES,
  };

  await saveTokens(tokens);
  return tokens;
}

// --- Login Flow ---

export interface LoginSession {
  authorizationUrl: string;
  waitForCallback: () => Promise<StoredTokens>;
  cancel: () => void;
}

export function startLoginFlow(
  clientId: string,
  clientSecret: string
): LoginSession {
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);
  const expectedState = generateState();
  const authorizationUrl = buildAuthorizationUrl(clientId, codeChallenge, expectedState);

  let callbackServer: Server | undefined;

  const waitForCallback = (): Promise<StoredTokens> => {
      return new Promise<StoredTokens>((resolveTokens, rejectTokens) => {
        const closeServer = (): void => {
          callbackServer?.close();
        };

        const timeout = setTimeout(() => {
          closeServer();
          rejectTokens(new TidalAuthError('Login timed out after 5 minutes'));
        }, LOGIN_TIMEOUT_MS);

        callbackServer = createServer((req, res) => {
          if (!req.url?.startsWith('/callback')) {
            res.writeHead(404);
            res.end('Not found');
            return;
          }

          const url = new URL(req.url, `http://localhost:${CALLBACK_PORT}`);
          const code = url.searchParams.get('code');
          const state = url.searchParams.get('state');
          const error = url.searchParams.get('error');

          if (error) {
            const description = url.searchParams.get('error_description') ?? error;
            res.writeHead(400, { 'Content-Type': 'text/html' });
            res.end(loginErrorPage(description));
            clearTimeout(timeout);
            closeServer();
            rejectTokens(new TidalAuthError(`Authorization denied: ${description}`));
            return;
          }

          if (!code || state !== expectedState) {
            res.writeHead(400, { 'Content-Type': 'text/html' });
            res.end(loginErrorPage('Missing authorization code or state mismatch.'));
            clearTimeout(timeout);
            closeServer();
            rejectTokens(new TidalAuthError('Invalid callback: missing code or state mismatch'));
            return;
          }

          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(loginSuccessPage());

          exchangeCodeForTokens(code, clientId, clientSecret, codeVerifier)
            .then((tokens) => {
              clearTimeout(timeout);
              closeServer();
              resolveTokens(tokens);
            })
            .catch((err) => {
              clearTimeout(timeout);
              closeServer();
              rejectTokens(err instanceof Error ? err : new TidalAuthError(String(err)));
            });
        });

        callbackServer.listen(CALLBACK_PORT);

        callbackServer.on('error', (err) => {
          clearTimeout(timeout);
          rejectTokens(new TidalAuthError(`Callback server failed: ${err.message}`));
        });
      });
    };

  const cancel = (): void => {
    callbackServer?.close();
  };

  return { authorizationUrl, waitForCallback, cancel };
}

// --- HTML Pages ---

function loginSuccessPage(): string {
  return [
    '<!DOCTYPE html><html><head><title>TIDAL Login</title></head>',
    '<body style="font-family:system-ui;text-align:center;padding:80px 20px;background:#000;color:#fff">',
    '<h1>Login successful</h1>',
    '<p>You can close this tab and return to your terminal.</p>',
    '</body></html>',
  ].join('');
}

function loginErrorPage(message: string): string {
  return [
    '<!DOCTYPE html><html><head><title>TIDAL Login</title></head>',
    '<body style="font-family:system-ui;text-align:center;padding:80px 20px;background:#000;color:#fff">',
    '<h1>Login failed</h1>',
    `<p>${escapeHtml(message)}</p>`,
    '</body></html>',
  ].join('');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
