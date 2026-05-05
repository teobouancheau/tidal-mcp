import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { buildResourcePayload, parseSingleResource, type JsonApiAttributes } from '../utils/jsonapi.js';
import { textContent, formatMutationResult } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

export const createPlaylistSchema = {
  name: z.string().min(1).describe('Playlist name'),
  description: z.string().optional().describe('Playlist description'),
  accessType: z
    .enum(['PUBLIC', 'UNLISTED'])
    .default('PUBLIC')
    .describe('Playlist visibility'),
};

export async function createPlaylistHandler({
  name,
  description,
  accessType,
}: {
  name: string;
  description?: string;
  accessType: string;
}) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const attributes: JsonApiAttributes = { name, accessType };
    if (description) attributes.description = description;

    const body = buildResourcePayload('playlists', attributes);
    const response = await tidal.createPlaylist(body);
    const playlist = parseSingleResource(response);

    const playlistId = playlist?.id ?? 'unknown';
    return textContent(
      formatMutationResult('Created playlist', `"${name}" (ID: ${playlistId})`)
    );
  } catch (error) {
    return handleToolError('create_playlist', error);
  }
}
