import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { buildRelationshipPayload } from '../utils/jsonapi.js';
import { textContent, formatMutationResult } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

const playlistItemRemoveSchema = z.object({
  id: z.string().describe('Track or video ID'),
  type: z.enum(['tracks', 'videos']).describe('Item type'),
  itemId: z.string().describe('Playlist item ID (from playlist items response)'),
});

export const removePlaylistItemsSchema = {
  playlistId: z.string().describe('TIDAL playlist UUID'),
  items: z
    .array(playlistItemRemoveSchema)
    .min(1)
    .max(20)
    .describe('Items to remove (1-20)'),
};

export async function removePlaylistItemsHandler({
  playlistId,
  items,
}: {
  playlistId: string;
  items: { id: string; type: string; itemId: string }[];
}) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const payload = buildRelationshipPayload(
      items.map(({ id, type, itemId }) => ({ id, type, meta: { itemId } }))
    );
    await tidal.removePlaylistItems(playlistId, payload);

    return textContent(
      formatMutationResult(
        'Removed from playlist',
        `${items.length} item(s) from playlist ${playlistId}`
      )
    );
  } catch (error) {
    return handleToolError('remove_playlist_items', error);
  }
}
