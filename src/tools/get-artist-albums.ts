import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatSearchResults, formatPagination } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getArtistAlbumsSchema = {
  id: z.string().describe('TIDAL artist ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
  cursor: z.string().optional().describe('Pagination cursor'),
};

export async function getArtistAlbumsHandler({
  id,
  countryCode,
  cursor,
}: {
  id: string;
  countryCode: string;
  cursor?: string;
}) {
  try {
    const response = await tidal.getArtistAlbums(id, countryCode, cursor);
    const albums = parseRelationshipCollection(response);
    const nextCursor = extractCursor(response);

    const output = formatSearchResults(albums, 'albums');
    return textContent(output + formatPagination(nextCursor));
  } catch (error) {
    return handleToolError('get_artist_albums', error);
  }
}
