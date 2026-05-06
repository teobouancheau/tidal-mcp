import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseSearchResults, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatSearchResults, formatPagination } from '../utils/format.js';
import { handleToolError } from './shared.js';

const SEARCH_TYPE_INCLUDES: Record<string, string[]> = {
  all: ['tracks', 'albums', 'artists', 'playlists', 'videos', 'topHits'],
  tracks: ['tracks'],
  albums: ['albums'],
  artists: ['artists'],
  playlists: ['playlists'],
  videos: ['videos'],
};

export const searchSchema = {
  query: z.string().describe('Search query (e.g., "Daft Punk", "bohemian rhapsody")'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
  type: z
    .enum(['all', 'tracks', 'albums', 'artists', 'playlists', 'videos'])
    .default('all')
    .describe('Type of results to return'),
  limit: z.number().min(1).max(50).default(10).describe('Number of results (1-50)'),
  cursor: z.string().optional().describe('Pagination cursor for next page'),
  explicitFilter: z
    .enum(['INCLUDE', 'EXCLUDE'])
    .default('INCLUDE')
    .describe('Whether to include explicit content'),
};

export async function searchHandler({
  query,
  countryCode,
  type,
  limit,
  cursor,
  explicitFilter,
}: {
  query: string;
  countryCode: string;
  type: string;
  limit: number;
  cursor?: string;
  explicitFilter: string;
}) {
  try {
    const include = SEARCH_TYPE_INCLUDES[type] ?? SEARCH_TYPE_INCLUDES.all;

    const response = await tidal.searchResults(query, countryCode, {
      include,
      cursor,
      explicitFilter,
      limit,
    });

    const results = parseSearchResults(response);
    const nextCursor = extractCursor(response);

    const output = formatSearchResults(results, type === 'all' ? 'results' : type);
    return textContent(output + formatPagination(nextCursor));
  } catch (error) {
    return handleToolError('search', error);
  }
}
