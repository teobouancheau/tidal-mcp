import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatSearchResults, formatPagination } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getSimilarAlbumsSchema = {
  albumId: z.string().describe('TIDAL album ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
  cursor: z.string().optional().describe('Pagination cursor'),
};

export async function getSimilarAlbumsHandler({
  albumId,
  countryCode,
  cursor,
}: {
  albumId: string;
  countryCode: string;
  cursor?: string;
}) {
  try {
    const response = await tidal.getAlbumRelationship(albumId, 'similarAlbums', countryCode, cursor, ['similarAlbums']);
    const albums = parseRelationshipCollection(response);
    const nextCursor = extractCursor(response);

    return textContent(
      formatSearchResults(albums, 'similar albums') + formatPagination(nextCursor)
    );
  } catch (error) {
    return handleToolError('get_similar_albums', error);
  }
}
