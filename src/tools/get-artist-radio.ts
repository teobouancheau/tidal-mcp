import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatSearchResults, formatPagination } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getArtistRadioSchema = {
  id: z.string().describe('TIDAL artist ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
  cursor: z.string().optional().describe('Pagination cursor'),
};

export async function getArtistRadioHandler({
  id,
  countryCode,
  cursor,
}: {
  id: string;
  countryCode: string;
  cursor?: string;
}) {
  try {
    const response = await tidal.getArtistRelationship(id, 'radio', countryCode, cursor, ['radio']);
    const tracks = parseRelationshipCollection(response);
    const nextCursor = extractCursor(response);

    return textContent(
      formatSearchResults(tracks, 'artist radio tracks') + formatPagination(nextCursor)
    );
  } catch (error) {
    return handleToolError('get_artist_radio', error);
  }
}
