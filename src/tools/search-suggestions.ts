import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseCollection } from '../utils/jsonapi.js';
import { textContent } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const searchSuggestionsSchema = {
  query: z.string().describe('Partial search query for autocomplete'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

export async function searchSuggestionsHandler({
  query,
  countryCode,
}: {
  query: string;
  countryCode: string;
}) {
  try {
    const response = await tidal.searchSuggestions(query, countryCode);
    const suggestions = parseCollection(response);

    if (suggestions.length === 0) {
      return textContent(`No suggestions for "${query}".`);
    }

    const lines = [`Suggestions for "${query}":`, ''];
    suggestions.forEach((s, i) => {
      lines.push(`${i + 1}. ${s.query ?? s.name ?? s.id}`);
    });

    return textContent(lines.join('\n'));
  } catch (error) {
    return handleToolError('search_suggestions', error);
  }
}
