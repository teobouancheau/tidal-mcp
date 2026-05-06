import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseSingleResource, parseRelationshipCollection, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatPlaylist, formatSearchResults, formatPagination } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getPlaylistSchema = {
  id: z.string().describe('TIDAL playlist UUID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
  cursor: z.string().optional().describe('Pagination cursor for playlist items'),
};

export async function getPlaylistHandler({
  id,
  countryCode,
  cursor,
}: {
  id: string;
  countryCode: string;
  cursor?: string;
}) {
  try {
    const response = await tidal.getPlaylist(id, countryCode);
    const playlist = parseSingleResource(response);

    if (!playlist) {
      return textContent(`Playlist not found: ${id}`);
    }

    let output = formatPlaylist(playlist);

    const itemsResponse = await tidal.getPlaylistItems(id, countryCode, cursor);
    const items = parseRelationshipCollection(itemsResponse);
    const nextCursor = extractCursor(itemsResponse);

    if (items.length > 0) {
      output += '\n\n  Items:\n' + formatSearchResults(items, 'items');
    }

    return textContent(output + formatPagination(nextCursor));
  } catch (error) {
    return handleToolError('get_playlist', error);
  }
}
