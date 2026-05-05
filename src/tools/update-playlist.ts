import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { buildResourcePayload, type JsonApiAttributes } from '../utils/jsonapi.js';
import { textContent, formatMutationResult } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

export const updatePlaylistSchema = {
  id: z.string().describe('TIDAL playlist UUID'),
  name: z.string().optional().describe('New playlist name'),
  description: z.string().optional().describe('New playlist description'),
  accessType: z
    .enum(['PUBLIC', 'UNLISTED'])
    .optional()
    .describe('New playlist visibility'),
};

export async function updatePlaylistHandler({
  id,
  name,
  description,
  accessType,
}: {
  id: string;
  name?: string;
  description?: string;
  accessType?: string;
}) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const attributes: JsonApiAttributes = {};
    if (name !== undefined) attributes.name = name;
    if (description !== undefined) attributes.description = description;
    if (accessType !== undefined) attributes.accessType = accessType;

    const body = buildResourcePayload('playlists', attributes, id);
    await tidal.updatePlaylist(id, body);

    const changes = Object.keys(attributes).join(', ');
    return textContent(formatMutationResult('Updated playlist', `${id} (changed: ${changes})`));
  } catch (error) {
    return handleToolError('update_playlist', error);
  }
}
