import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { TidalApiError, TidalNotFoundError, TidalRateLimitError } from '../utils/tidal.js';
import { TidalAuthError, getUserAccessToken } from '../utils/auth.js';
import { textContent } from '../utils/format.js';

export function handleToolError(
  toolName: string,
  error: unknown
): CallToolResult {
  if (error instanceof TidalNotFoundError) {
    return textContent(`Not found: ${error.message}`);
  }

  if (error instanceof TidalRateLimitError) {
    const waitMsg = error.retryAfter
      ? ` Try again in ${error.retryAfter} seconds.`
      : ' Please wait before trying again.';
    return textContent(`Rate limit exceeded.${waitMsg}`);
  }

  if (error instanceof TidalAuthError) {
    return textContent(`Authentication failed: ${error.message}`);
  }

  if (error instanceof TidalApiError) {
    return textContent(`TIDAL API error (${error.status}): ${error.message}`);
  }

  const message = error instanceof Error ? error.message : String(error);
  return textContent(`Error in ${toolName}: ${message}`);
}

/**
 * Checks that the user is logged in. Returns null if authenticated,
 * or a CallToolResult with an error message if not.
 */
export async function requireUserAuth(): Promise<CallToolResult | null> {
  const token = await getUserAccessToken();
  if (token) return null;

  return textContent(
    'This tool requires TIDAL user authentication. Use the "login" tool first to connect your TIDAL account.'
  );
}
