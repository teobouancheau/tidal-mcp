import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection } from '../utils/jsonapi.js';
import { textContent } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const getLyricsSchema = {
  trackId: z.string().describe('TIDAL track ID'),
  countryCode: z.string().default('US').describe('ISO 3166-1 alpha-2 country code'),
};

export async function getLyricsHandler({
  trackId,
  countryCode,
}: {
  trackId: string;
  countryCode: string;
}) {
  try {
    const response = await tidal.getTrackRelationship(trackId, 'lyrics', countryCode, undefined, ['lyrics']);
    const lyrics = parseRelationshipCollection(response);

    if (lyrics.length === 0) {
      return textContent(`No lyrics found for track ${trackId}.`);
    }

    const lyric = lyrics[0];
    const lines: string[] = [];
    lines.push(`Lyrics for track ${trackId}:`);
    if (lyric.text) lines.push('', String(lyric.text));
    if (lyric.subtitles) lines.push('', String(lyric.subtitles));

    return textContent(lines.join('\n'));
  } catch (error) {
    return handleToolError('get_lyrics', error);
  }
}
