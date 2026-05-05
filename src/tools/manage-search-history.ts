import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseCollection } from '../utils/jsonapi.js';
import { textContent, formatMutationResult } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

export const getSearchHistorySchema = {};

export async function getSearchHistoryHandler() {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const response = await tidal.getSearchHistory();
    const entries = parseCollection(response);

    if (entries.length === 0) {
      return textContent('Search history is empty.');
    }

    const lines: string[] = ['Search history:', ''];
    entries.forEach((e, i) => {
      lines.push(`${i + 1}. ${e.query ?? e.id}`);
    });

    return textContent(lines.join('\n'));
  } catch (error) {
    return handleToolError('get_search_history', error);
  }
}

export const deleteSearchHistoryEntrySchema = {
  id: z.string().describe('Search history entry ID to delete'),
};

export async function deleteSearchHistoryEntryHandler({ id }: { id: string }) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    await tidal.deleteSearchHistoryEntry(id);
    return textContent(formatMutationResult('Deleted search history entry', id));
  } catch (error) {
    return handleToolError('delete_search_history_entry', error);
  }
}
