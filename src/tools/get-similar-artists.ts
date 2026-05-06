import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection } from '../utils/jsonapi.js';
import { textContent, formatSearchResults } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getSimilarArtistsSchema = {
  id: z.string().describe('TIDAL artist ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

export async function getSimilarArtistsHandler({
  id,
  countryCode,
}: {
  id: string;
  countryCode: string;
}) {
  try {
    const response = await tidal.getSimilarArtists(id, countryCode);
    const artists = parseRelationshipCollection(response);

    return textContent(formatSearchResults(artists, 'similar artists'));
  } catch (error) {
    return handleToolError('get_similar_artists', error);
  }
}
