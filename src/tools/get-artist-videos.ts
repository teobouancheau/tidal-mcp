import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatSearchResults, formatPagination } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getArtistVideosSchema = {
  id: z.string().describe('TIDAL artist ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
  cursor: z.string().optional().describe('Pagination cursor'),
};

export async function getArtistVideosHandler({
  id,
  countryCode,
  cursor,
}: {
  id: string;
  countryCode: string;
  cursor?: string;
}) {
  try {
    const response = await tidal.getArtistRelationship(id, 'videos', countryCode, cursor, ['videos']);
    const videos = parseRelationshipCollection(response);
    const nextCursor = extractCursor(response);

    return textContent(
      formatSearchResults(videos, 'artist videos') + formatPagination(nextCursor)
    );
  } catch (error) {
    return handleToolError('get_artist_videos', error);
  }
}
