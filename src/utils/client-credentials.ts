import { z } from 'zod';
import { TidalAuthError } from './auth.js';

const TOKEN_ENDPOINT = 'https://auth.tidal.com/v1/oauth2/token';
const REFRESH_BUFFER_MS = 60_000;

const tokenResponseSchema = z.object({
  access_token: z.string(),
  expires_in: z.number(),
});

interface TokenCache {
  accessToken: string;
  expiresAt: number;
}

let tokenCache: TokenCache | null = null;

export async function getClientCredentialsToken(
  clientId: string,
  clientSecret: string
): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.expiresAt - REFRESH_BUFFER_MS) {
    return tokenCache.accessToken;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });

  const response = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new TidalAuthError(`Client credentials token request failed (${response.status}): ${text}`);
  }

  const json: unknown = await response.json();
  const parsed = tokenResponseSchema.safeParse(json);

  if (!parsed.success) {
    throw new TidalAuthError('Invalid client credentials token response');
  }

  tokenCache = {
    accessToken: parsed.data.access_token,
    expiresAt: Date.now() + parsed.data.expires_in * 1000,
  };

  return tokenCache.accessToken;
}

export function clearClientCredentialsCache(): void {
  tokenCache = null;
}
