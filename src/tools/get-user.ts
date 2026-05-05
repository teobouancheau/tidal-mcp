import { z } from 'zod';
import * as tidal from '../utils/tidal.js';
import { parseSingleResource } from '../utils/jsonapi.js';
import { textContent } from '../utils/format.js';
import { handleToolError, requireUserAuth } from './shared.js';

export const getUserSchema = {
  id: z.string().optional().describe('TIDAL user ID (omit for current authenticated user)'),
};

export async function getUserHandler({ id }: { id?: string }) {
  try {
    const authError = await requireUserAuth();
    if (authError) return authError;

    const response = await tidal.getUser(id);
    const user = parseSingleResource(response);

    if (!user) {
      return textContent(id ? `User not found: ${id}` : 'Could not retrieve current user');
    }

    const lines: string[] = [];
    lines.push(`User: ${String(user.username ?? user.firstName ?? user.id)}`);
    if (user.firstName || user.lastName) {
      lines.push(`  Name: ${[user.firstName, user.lastName].filter(Boolean).join(' ')}`);
    }
    if (user.email) lines.push(`  Email: ${String(user.email)}`);
    if (user.country) lines.push(`  Country: ${String(user.country)}`);
    lines.push(`  ID: ${user.id}`);

    return textContent(lines.join('\n'));
  } catch (error) {
    return handleToolError('get_user', error);
  }
}
