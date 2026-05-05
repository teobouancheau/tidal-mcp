import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseSingleResource } from '../utils/jsonapi.js';
import { textContent, formatVideo } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getVideoSchema = {
  id: z.string().describe('TIDAL video ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

export async function getVideoHandler({
  id,
  countryCode,
}: {
  id: string;
  countryCode: string;
}) {
  try {
    const response = await tidal.getVideo(id, countryCode);
    const video = parseSingleResource(response);

    if (!video) {
      return textContent(`Video not found: ${id}`);
    }

    return textContent(formatVideo(video));
  } catch (error) {
    return handleToolError('get_video', error);
  }
}
