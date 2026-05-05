import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseCollection } from '../utils/jsonapi.js';
import { textContent, formatSearchResults } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

export const getMixesSchema = {
  mixType: z
    .enum(['daily', 'discovery', 'new-releases'])
    .describe('Type of mix: daily, discovery, or new-releases'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

export async function getMixesHandler({
  mixType,
  countryCode,
}: {
  mixType: string;
  countryCode: string;
}) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const response = await tidal.getMixes(mixType, countryCode);
    const mixes = parseCollection(response);

    return textContent(formatSearchResults(mixes, `${mixType} mixes`));
  } catch (error) {
    return handleToolError('get_mixes', error);
  }
}
