import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { buildRelationshipPayload } from '../utils/jsonapi.js';
import { textContent, formatMutationResult } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

const COLLECTION_TYPES = ['tracks', 'albums', 'artists', 'playlists', 'videos'] as const;

export const addToCollectionSchema = {
  collectionId: z.string().describe('User collection UUID'),
  type: z.enum(COLLECTION_TYPES).describe('Type of items to add'),
  ids: z
    .array(z.string())
    .min(1)
    .max(20)
    .describe('Resource IDs to add (1-20)'),
};

export async function addToCollectionHandler({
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
    await tidal.addToCollection(collectionId, type, body);

    return textContent(
      formatMutationResult(
        'Added to collection',
        `${ids.length} ${type} to collection ${collectionId}`
      )
    );
  } catch (error) {
    return handleToolError('add_to_collection', error);
  }
}
