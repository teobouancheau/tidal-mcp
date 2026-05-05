import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { buildRelationshipPayload } from '../utils/jsonapi.js';
import { textContent, formatMutationResult } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

const COLLECTION_TYPES = ['tracks', 'albums', 'artists', 'playlists', 'videos'] as const;

export const removeFromCollectionSchema = {
  collectionId: z.string().describe('User collection UUID'),
  type: z.enum(COLLECTION_TYPES).describe('Type of items to remove'),
  ids: z
    .array(z.string())
    .min(1)
    .max(20)
    .describe('Resource IDs to remove (1-20)'),
};

export async function removeFromCollectionHandler({
  collectionId,
  type,
  ids,
}: {
  collectionId: string;
  type: string;
  ids: string[];
}) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const items = ids.map((id) => ({ id, type }));
    const body = buildRelationshipPayload(items);
    await tidal.removeFromCollection(collectionId, type, body);

    return textContent(
      formatMutationResult(
        'Removed from collection',
        `${ids.length} ${type} from collection ${collectionId}`
      )
    );
  } catch (error) {
    return handleToolError('remove_from_collection', error);
  }
}
