import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseCollection, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatSearchResults, formatPagination } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getSimilarTracksSchema = {
  trackId: z.string().describe('TIDAL track ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
  cursor: z.string().optional().describe('Pagination cursor'),
};

export async function getSimilarTracksHandler({
  trackId,
  countryCode,
  cursor,
}: {
  trackId: string;
  countryCode: string;
  cursor?: string;
}) {
  try {
    const response = await tidal.getTrackRelationship(trackId, 'similarTracks', countryCode, cursor);
    const tracks = parseCollection(response);
    const nextCursor = extractCursor(response);

    return textContent(
      formatSearchResults(tracks, 'similar tracks') + formatPagination(nextCursor)
    );
  } catch (error) {
    return handleToolError('get_similar_tracks', error);
  }
}
