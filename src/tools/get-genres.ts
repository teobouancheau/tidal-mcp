import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseCollection } from '../utils/jsonapi.js';
import { textContent, formatSearchResults } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getGenresSchema = {
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

export async function getGenresHandler({ countryCode }: { countryCode: string }) {
  try {
    const response = await tidal.getGenres(countryCode);
    const genres = parseCollection(response);

    return textContent(formatSearchResults(genres, 'genres'));
  } catch (error) {
    return handleToolError('get_genres', error);
  }
}
