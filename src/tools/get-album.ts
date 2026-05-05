import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseSingleResource, extractCursor } from '../utils/jsonapi.js';
import { textContent, formatAlbum, formatPagination } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getAlbumSchema = {
  id: z.string().describe('TIDAL album ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
  cursor: z.string().optional().describe('Pagination cursor for album tracks'),
};

export async function getAlbumHandler({
  id,
  countryCode,
  cursor,
}: {
  id: string;
  countryCode: string;
  cursor?: string;
}) {
  try {
    const response = await tidal.getAlbum(id, countryCode, cursor);
    const album = parseSingleResource(response);

    if (!album) {
      return textContent(`Album not found: ${id}`);
    }

    const nextCursor = extractCursor(response);
    return textContent(formatAlbum(album) + formatPagination(nextCursor));
  } catch (error) {
    return handleToolError('get_album', error);
  }
}
