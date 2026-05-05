import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export function extractText(result: CallToolResult): string {
  const first = result.content[0];
  if (first.type !== 'text') {
    throw new Error(`Expected text content, got ${first.type}`);
  }
  return first.text;
}
