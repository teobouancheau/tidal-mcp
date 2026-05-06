import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseCollection } from '../utils/jsonapi.js';
import { textContent, formatSearchResults } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getGenresSchema = {
  locale: z
    .string()
    .optional()
    .describe('BCP 47 locale for genre names (e.g., "en-US", "fr-FR")'),
  filterId: z
    .string()
    .optional()
    .describe('Filter by genre IDs (comma-separated) or "USER_SELECTABLE"'),
};

export async function getGenresHandler({
  locale,
  filterId,
}: {
  locale?: string;
  filterId?: string;
}) {
  try {
    const response = await tidal.getGenres(locale, filterId);
    const genres = parseCollection(response);

    return textContent(formatSearchResults(genres, 'genres'));
  } catch (error) {
    return handleToolError('get_genres', error);
  }
}
