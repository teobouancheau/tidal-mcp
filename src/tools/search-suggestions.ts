import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseSingleResource } from '../utils/jsonapi.js';
import { textContent } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const searchSuggestionsSchema = {
  query: z.string().describe('Partial search query for autocomplete'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

interface Suggestion {
  value?: string;
}

interface HistoryEntry {
  query?: string;
}

export async function searchSuggestionsHandler({
  query,
  countryCode,
}: {
  query: string;
  countryCode: string;
}) {
  try {
    const response = await tidal.searchSuggestions(query, countryCode);
    const resource = parseSingleResource(response);

    if (!resource) {
      return textContent(`No suggestions for "${query}".`);
    }

    const lines: string[] = [`Suggestions for "${query}":`, ''];

    const suggestions = resource.suggestions as Suggestion[] | undefined;
    if (Array.isArray(suggestions) && suggestions.length > 0) {
      lines.push('Suggestions:');
      suggestions.forEach((s, i) => {
        lines.push(`  ${i + 1}. ${s.value ?? 'Unknown'}`);
      });
    }

    const history = resource.history as HistoryEntry[] | undefined;
    if (Array.isArray(history) && history.length > 0) {
      lines.push('', 'Recent searches:');
      history.forEach((h, i) => {
        lines.push(`  ${i + 1}. ${h.query ?? 'Unknown'}`);
      });
    }

    if (!suggestions?.length && !history?.length) {
      return textContent(`No suggestions for "${query}".`);
    }

    return textContent(lines.join('\n'));
  } catch (error) {
    return handleToolError('search_suggestions', error);
  }
}
