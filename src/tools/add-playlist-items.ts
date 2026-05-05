import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { buildRelationshipPayload } from '../utils/jsonapi.js';
import { textContent, formatMutationResult } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

const playlistItemSchema = z.object({
  id: z.string().describe('Track or video ID'),
  type: z.enum(['tracks', 'videos']).describe('Item type'),
});

export const addPlaylistItemsSchema = {
  playlistId: z.string().describe('TIDAL playlist UUID'),
  items: z
    .array(playlistItemSchema)
    .min(1)
    .max(20)
    .describe('Items to add (1-20)'),
  positionBefore: z
    .string()
    .optional()
    .describe('Position marker — insert items before this position'),
};

export async function addPlaylistItemsHandler({
  playlistId,
  items,
  positionBefore,
}: {
  playlistId: string;
  items: { id: string; type: string }[];
  positionBefore?: string;
}) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const meta = positionBefore ? { positionBefore } : undefined;
    const body = buildRelationshipPayload(items, meta);
    await tidal.addPlaylistItems(playlistId, body);

    return textContent(
      formatMutationResult(
        'Added to playlist',
        `${items.length} item(s) to playlist ${playlistId}`
      )
    );
  } catch (error) {
    return handleToolError('add_playlist_items', error);
  }
}
