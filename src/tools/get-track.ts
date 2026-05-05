import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseSingleResource } from '../utils/jsonapi.js';
import { textContent, formatTrack } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getTrackSchema = {
  id: z.string().describe('TIDAL track ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

export async function getTrackHandler({
  id,
  countryCode,
}: {
  id: string;
  countryCode: string;
}) {
  try {
    const response = await tidal.getTrack(id, countryCode);
    const track = parseSingleResource(response);

    if (!track) {
      return textContent(`Track not found: ${id}`);
    }

    return textContent(formatTrack(track));
  } catch (error) {
    return handleToolError('get_track', error);
  }
}
