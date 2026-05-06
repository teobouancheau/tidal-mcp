import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatSearchResults, formatPagination } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getSimilarVideosSchema = {
  videoId: z.string().describe('TIDAL video ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
  cursor: z.string().optional().describe('Pagination cursor'),
};

export async function getSimilarVideosHandler({
  videoId,
  countryCode,
  cursor,
}: {
  videoId: string;
  countryCode: string;
  cursor?: string;
}) {
  try {
    const response = await tidal.getVideoRelationship(videoId, 'similarVideos', countryCode, cursor, ['similarVideos']);
    const videos = parseRelationshipCollection(response);
    const nextCursor = extractCursor(response);

    return textContent(
      formatSearchResults(videos, 'similar videos') + formatPagination(nextCursor)
    );
  } catch (error) {
    return handleToolError('get_similar_videos', error);
  }
}
