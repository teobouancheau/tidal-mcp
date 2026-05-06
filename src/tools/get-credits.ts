import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection } from '../utils/jsonapi.js';
import { textContent } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getCreditsSchema = {
  trackId: z.string().describe('TIDAL track ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

export async function getCreditsHandler({
  trackId,
  countryCode,
}: {
  trackId: string;
  countryCode: string;
}) {
  try {
    const response = await tidal.getTrackRelationship(trackId, 'credits', countryCode, undefined, ['credits']);
    const credits = parseRelationshipCollection(response);

    if (credits.length === 0) {
      return textContent(`No credits found for track ${trackId}.`);
    }

    const lines: string[] = [`Credits for track ${trackId}:`, ''];
    credits.forEach((c) => {
      const role = c.role ?? c.type ?? 'Unknown role';
      const name = c.name ?? c.id;
      lines.push(`  ${role}: ${name}`);
    });

    return textContent(lines.join('\n'));
  } catch (error) {
    return handleToolError('get_credits', error);
  }
}
