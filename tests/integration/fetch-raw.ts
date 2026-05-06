/**
 * Raw authenticated fetch helper for integration tests.
 * Hits the real TIDAL API — requires TIDAL_CLIENT_ID + TIDAL_CLIENT_SECRET env vars.
 */

import { getAccessToken } from '../../src/utils/auth.js';

const BASE_URL = 'https://openapi.tidal.com/v2';
const CONTENT_TYPE = 'application/vnd.api+json';

export interface RawApiResponse {
  status: number;
  body: unknown;
  text: string;
}

export async function fetchRaw(
  path: string,
  params?: Record<string, string>
): Promise<RawApiResponse> {
  const token = await getAccessToken();
  const url = new URL(`${BASE_URL}${path}`);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: CONTENT_TYPE,
    },
  });

  const text = await response.text();
  let body: unknown = null;

  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }

  return { status: response.status, body, text };
}

export function describeShape(data: unknown): string {
  if (data === null || data === undefined) return String(data);
  if (Array.isArray(data)) return `array[${data.length}]`;
  if (typeof data === 'object') return `object{${Object.keys(data as Record<string, unknown>).join(',')}}`;
  return typeof data;
}
