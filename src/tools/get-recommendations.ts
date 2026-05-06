import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseRelationshipCollection } from '../utils/jsonapi.js';
import { textContent, formatSearchResults } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

export const getRecommendationsSchema = {
  userId: z.string().describe('TIDAL user ID'),
  type: z
    .enum(['discoveryMixes', 'myMixes', 'newArrivalMixes'])
    .default('discoveryMixes')
    .describe('Recommendation type'),
};

export async function getRecommendationsHandler({
  userId,
  type,
}: {
  userId: string;
  type: string;
}) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const response = await tidal.getUserRecommendations(userId, type);
    const items = parseRelationshipCollection(response);

    return textContent(formatSearchResults(items, `${type} recommendations`));
  } catch (error) {
    return handleToolError('get_recommendations', error);
  }
}
