import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { textContent, formatMutationResult } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

export const deletePlaylistSchema = {
  id: z.string().describe('TIDAL playlist UUID to delete'),
};

export async function deletePlaylistHandler({ id }: { id: string }) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    await tidal.deletePlaylist(id);
    return textContent(formatMutationResult('Deleted playlist', id));
  } catch (error) {
    return handleToolError('delete_playlist', error);
  }
}
