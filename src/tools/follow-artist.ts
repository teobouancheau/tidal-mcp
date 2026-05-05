import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { textContent, formatMutationResult } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

export const followArtistSchema = {
  artistId: z.string().describe('TIDAL artist ID to follow'),
};

export async function followArtistHandler({ artistId }: { artistId: string }) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    await tidal.followArtist(artistId);
    return textContent(formatMutationResult('Followed artist', artistId));
  } catch (error) {
    return handleToolError('follow_artist', error);
  }
}

export const unfollowArtistSchema = {
  artistId: z.string().describe('TIDAL artist ID to unfollow'),
};

export async function unfollowArtistHandler({ artistId }: { artistId: string }) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    await tidal.unfollowArtist(artistId);
    return textContent(formatMutationResult('Unfollowed artist', artistId));
  } catch (error) {
    return handleToolError('unfollow_artist', error);
  }
}
