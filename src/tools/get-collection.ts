import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatSearchResults, formatPagination } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

export const getCollectionSchema = {
  collectionId: z.string().describe('User collection UUID'),
  type: z
    .enum(['tracks', 'albums', 'artists', 'playlists', 'videos'])
    .describe('Type of collection items to retrieve'),
  cursor: z.string().optional().describe('Pagination cursor'),
};

export async function getCollectionHandler({
  collectionId,
  type,
  cursor,
}: {
  collectionId: string;
  type: string;
  cursor?: string;
}) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const response = await tidal.getCollection(collectionId, type, undefined, cursor);
    const items = parseRelationshipCollection(response);
    const nextCursor = extractCursor(response);

    const output = formatSearchResults(items, `collection ${type}`);
    return textContent(output + formatPagination(nextCursor));
  } catch (error) {
    return handleToolError('get_collection', error);
  }
}
