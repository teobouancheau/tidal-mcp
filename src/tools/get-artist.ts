import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseSingleResource } from '../utils/jsonapi.js';
import { textContent, formatArtist } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getArtistSchema = {
  id: z.string().describe('TIDAL artist ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

export async function getArtistHandler({
  id,
  countryCode,
}: {
  id: string;
  countryCode: string;
}) {
  try {
    const response = await tidal.getArtist(id, countryCode);
    const artist = parseSingleResource(response);

    if (!artist) {
      return textContent(`Artist not found: ${id}`);
    }

    return textContent(formatArtist(artist));
  } catch (error) {
    return handleToolError('get_artist', error);
  }
}
