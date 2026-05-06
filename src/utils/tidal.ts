import { getAccessToken } from './auth.js';
import type { JsonApiResponse, ResourcePayload, RelationshipPayload } from './jsonapi.js';

const BASE_URL = 'https://openapi.tidal.com/v2';
const CONTENT_TYPE = 'application/vnd.api+json';

interface JsonApiErrorObject {
  code?: string;
  detail?: string;
  source?: { pointer?: string; parameter?: string };
}

function isJsonApiResponse(value: unknown): value is JsonApiResponse {
  return typeof value === 'object' && value !== null;
}

function parseJsonApiResponse(text: string): JsonApiResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new TidalApiError(`Invalid JSON response: ${text.slice(0, 100)}`, 500, 'PARSE_ERROR');
  }

  if (!isJsonApiResponse(parsed)) {
    throw new TidalApiError('Invalid JSON:API response', 500, 'PARSE_ERROR');
  }

  // Detect JSON:API error responses — only throw if no data (skip partial success)
  const obj = parsed as Record<string, unknown>;
  if ('errors' in obj && Array.isArray(obj.errors) && obj.errors.length > 0 && !('data' in obj)) {
    const first = obj.errors[0] as JsonApiErrorObject;
    const detail = first.detail ?? first.code ?? 'Unknown API error';
    throw new TidalApiError(detail, 400, first.code ?? 'API_ERROR');
  }

  return parsed;
}

// --- Error Types ---

export class TidalApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string
  ) {
    super(message);
    this.name = 'TidalApiError';
  }
}

export class TidalNotFoundError extends TidalApiError {
  constructor(resource: string, id: string) {
    super(`${resource} not found: ${id}`, 404, 'NOT_FOUND');
    this.name = 'TidalNotFoundError';
  }
}

export class TidalRateLimitError extends TidalApiError {
  constructor(public readonly retryAfter?: number) {
    super('Rate limit exceeded', 429, 'RATE_LIMITED');
    this.name = 'TidalRateLimitError';
  }
}

// --- Core HTTP ---

type JsonApiBody = ResourcePayload | RelationshipPayload | { data: { id: string; type: string }[] };

interface FetchOptions {
  params?: Record<string, string | undefined>;
  body?: JsonApiBody;
}

function buildUrl(path: string, params?: Record<string, string | undefined>): string {
  const url = new URL(`${BASE_URL}${path}`);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        url.searchParams.set(key, value);
      }
    }
  }

  return url.toString();
}

function mapHttpError(status: number, body: string, path: string, headers?: Headers): TidalApiError {
  switch (status) {
    case 404:
      return new TidalNotFoundError('Resource', path);
    case 429: {
      const retryAfterRaw = headers?.get('Retry-After');
      const retryAfter = retryAfterRaw ? parseInt(retryAfterRaw, 10) : undefined;
      return new TidalRateLimitError(Number.isFinite(retryAfter) ? retryAfter : undefined);
    }
    default:
      return new TidalApiError(
        `TIDAL API error (${status}): ${body.slice(0, 200)}`,
        status,
        status >= 500 ? 'SERVER_ERROR' : 'BAD_REQUEST'
      );
  }
}

async function fetchTidal(
  method: string,
  path: string,
  opts: FetchOptions = {}
): Promise<JsonApiResponse> {
  const token = await getAccessToken();
  const url = buildUrl(path, opts.params);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: CONTENT_TYPE,
  };

  const init: RequestInit = { method, headers };

  if (opts.body) {
    headers['Content-Type'] = CONTENT_TYPE;
    init.body = JSON.stringify(opts.body);
  }

  const response = await fetch(url, init);

  // DELETE with 204 returns no body
  if (response.status === 204) {
    return {};
  }

  const text = await response.text();

  if (!response.ok) {
    throw mapHttpError(response.status, text, path, response.headers);
  }

  if (!text) return {};

  return parseJsonApiResponse(text);
}

// --- Query Param Helpers ---

function getDefaultCountry(): string {
  return process.env.TIDAL_DEFAULT_COUNTRY ?? 'US';
}

interface ReadOptions {
  countryCode?: string;
  include?: string[];
  cursor?: string;
  explicitFilter?: string;
  collapseBy?: string;
}

function buildReadParams(opts: ReadOptions): Record<string, string | undefined> {
  return {
    countryCode: opts.countryCode ?? getDefaultCountry(),
    include: opts.include?.join(','),
    'page[cursor]': opts.cursor,
    explicitFilter: opts.explicitFilter,
    collapseBy: opts.collapseBy,
  };
}

// --- Search ---

export async function searchResults(
  query: string,
  countryCode?: string,
  opts: { include?: string[]; cursor?: string; explicitFilter?: string; limit?: number } = {}
): Promise<JsonApiResponse> {
  const encodedQuery = encodeURIComponent(query);
  return fetchTidal('GET', `/searchResults/${encodedQuery}`, {
    params: {
      ...buildReadParams({ countryCode, ...opts }),
      ...(opts.limit ? { 'page[limit]': String(opts.limit) } : {}),
    },
  });
}

export async function searchSuggestions(
  query: string,
  countryCode?: string
): Promise<JsonApiResponse> {
  const encodedQuery = encodeURIComponent(query);
  return fetchTidal('GET', `/searchSuggestions/${encodedQuery}`, {
    params: buildReadParams({ countryCode }),
  });
}

// --- Tracks ---

export async function getTrack(
  id: string,
  countryCode?: string
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/tracks/${id}`, {
    params: buildReadParams({ countryCode, include: ['artists', 'albums'] }),
  });
}

// --- Albums ---

export async function getAlbum(
  id: string,
  countryCode?: string,
  cursor?: string
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/albums/${id}`, {
    params: buildReadParams({ countryCode, include: ['artists', 'items'], cursor }),
  });
}

// --- Artists ---

export async function getArtist(
  id: string,
  countryCode?: string
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/artists/${id}`, {
    params: buildReadParams({ countryCode, include: ['biography'] }),
  });
}

export async function getArtistAlbums(
  id: string,
  countryCode?: string,
  cursor?: string
): Promise<JsonApiResponse> {
  return getArtistRelationship(id, 'albums', countryCode, cursor, ['albums']);
}

export async function getArtistTracks(
  id: string,
  countryCode?: string,
  cursor?: string
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/artists/${id}/relationships/tracks`, {
    params: buildReadParams({
      countryCode,
      cursor,
      include: ['tracks'],
      collapseBy: 'FINGERPRINT',
    }),
  });
}

export async function getSimilarArtists(
  id: string,
  countryCode?: string
): Promise<JsonApiResponse> {
  return getArtistRelationship(id, 'similarArtists', countryCode, undefined, ['similarArtists']);
}

// --- Videos ---

export async function getVideo(
  id: string,
  countryCode?: string
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/videos/${id}`, {
    params: buildReadParams({ countryCode, include: ['artists', 'albums'] }),
  });
}

// --- Playlists ---

export async function getPlaylist(
  id: string,
  countryCode?: string,
  cursor?: string
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/playlists/${id}`, {
    params: buildReadParams({ countryCode, cursor }),
  });
}

export async function createPlaylist(
  body: ResourcePayload
): Promise<JsonApiResponse> {
  return fetchTidal('POST', '/playlists', { body });
}

export async function updatePlaylist(
  id: string,
  body: ResourcePayload
): Promise<JsonApiResponse> {
  return fetchTidal('PATCH', `/playlists/${id}`, { body });
}

export async function deletePlaylist(id: string): Promise<JsonApiResponse> {
  return fetchTidal('DELETE', `/playlists/${id}`);
}

export async function addPlaylistItems(
  id: string,
  body: RelationshipPayload
): Promise<JsonApiResponse> {
  return fetchTidal('POST', `/playlists/${id}/relationships/items`, { body });
}

export async function removePlaylistItems(
  id: string,
  body: RelationshipPayload
): Promise<JsonApiResponse> {
  return fetchTidal('DELETE', `/playlists/${id}/relationships/items`, { body });
}

export async function getPlaylistItems(
  id: string,
  countryCode?: string,
  cursor?: string
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/playlists/${id}/relationships/items`, {
    params: buildReadParams({ countryCode, cursor, include: ['items'] }),
  });
}

// --- Users ---

export async function getUser(id?: string): Promise<JsonApiResponse> {
  const path = id ? `/users/${id}` : '/users/me';
  return fetchTidal('GET', path, {});
}

// --- User Collections ---

export async function getCollection(
  collectionId: string,
  type: string,
  countryCode?: string,
  cursor?: string
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/userCollections/${collectionId}/relationships/${type}`, {
    params: buildReadParams({ countryCode, cursor, include: [type] }),
  });
}

export async function addToCollection(
  collectionId: string,
  type: string,
  body: RelationshipPayload
): Promise<JsonApiResponse> {
  return fetchTidal('POST', `/userCollections/${collectionId}/relationships/${type}`, { body });
}

export async function removeFromCollection(
  collectionId: string,
  type: string,
  body: RelationshipPayload
): Promise<JsonApiResponse> {
  return fetchTidal('DELETE', `/userCollections/${collectionId}/relationships/${type}`, { body });
}

// --- Generic Relationship Accessors ---

export async function getTrackRelationship(
  trackId: string,
  relationship: string,
  countryCode?: string,
  cursor?: string,
  include?: string[]
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/tracks/${trackId}/relationships/${relationship}`, {
    params: buildReadParams({ countryCode, cursor, include }),
  });
}

export async function getAlbumRelationship(
  albumId: string,
  relationship: string,
  countryCode?: string,
  cursor?: string,
  include?: string[]
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/albums/${albumId}/relationships/${relationship}`, {
    params: buildReadParams({ countryCode, cursor, include }),
  });
}

export async function getArtistRelationship(
  artistId: string,
  relationship: string,
  countryCode?: string,
  cursor?: string,
  include?: string[]
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/artists/${artistId}/relationships/${relationship}`, {
    params: buildReadParams({ countryCode, cursor, include }),
  });
}

export async function getVideoRelationship(
  videoId: string,
  relationship: string,
  countryCode?: string,
  cursor?: string,
  include?: string[]
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/videos/${videoId}/relationships/${relationship}`, {
    params: buildReadParams({ countryCode, cursor, include }),
  });
}

// --- Artist Follow/Unfollow ---

export async function followArtist(artistId: string): Promise<JsonApiResponse> {
  const body = { data: [{ id: artistId, type: 'artists' }] };
  return fetchTidal('POST', `/artists/${artistId}/relationships/following`, { body });
}

export async function unfollowArtist(artistId: string): Promise<JsonApiResponse> {
  const body = { data: [{ id: artistId, type: 'artists' }] };
  return fetchTidal('DELETE', `/artists/${artistId}/relationships/following`, { body });
}

// --- User Recommendations ---

export async function getUserRecommendations(
  userId: string,
  type: string
): Promise<JsonApiResponse> {
  return fetchTidal('GET', `/userRecommendations/${userId}/relationships/${type}`, {
    params: buildReadParams({ include: [type] }),
  });
}

// --- Genres ---

export async function getGenres(
  locale?: string,
  filterId?: string
): Promise<JsonApiResponse> {
  const params: Record<string, string | undefined> = {
    locale,
    'filter[id]': filterId ?? 'USER_SELECTABLE',
  };
  return fetchTidal('GET', '/genres', { params });
}

// --- Search History ---

export async function getSearchHistory(): Promise<JsonApiResponse> {
  return fetchTidal('GET', '/searchHistoryEntries', {});
}

export async function deleteSearchHistoryEntry(id: string): Promise<JsonApiResponse> {
  return fetchTidal('DELETE', `/searchHistoryEntries/${id}`);
}

// --- Mixes ---

const MIX_TYPE_PATHS: Record<string, string> = {
  daily: '/userDailyMixes',
  discovery: '/userDiscoveryMixes',
  'new-releases': '/userNewReleaseMixes',
};

export async function getMixes(
  mixType: string,
  countryCode?: string
): Promise<JsonApiResponse> {
  const path = MIX_TYPE_PATHS[mixType];
  if (!path) {
    throw new TidalApiError(`Unknown mix type: ${mixType}`, 400, 'BAD_REQUEST');
  }
  return fetchTidal('GET', path, {
    params: buildReadParams({ countryCode }),
  });
}
