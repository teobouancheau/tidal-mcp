import { describe, it, expect } from 'vitest';
import { extractText } from '../helpers.js';
import { handleToolError } from '../../src/tools/shared.js';
import {
  TidalApiError,
  TidalNotFoundError,
  TidalRateLimitError,
} from '../../src/utils/tidal.js';
import { TidalAuthError } from '../../src/utils/auth.js';

describe('handleToolError', () => {
  it('handles TidalNotFoundError', () => {
    const result = handleToolError('test', new TidalNotFoundError('Track', '123'));
    expect(extractText(result)).toContain('Not found');
  });

  it('handles TidalRateLimitError', () => {
    const result = handleToolError('test', new TidalRateLimitError());
    expect(extractText(result)).toContain('Rate limit exceeded');
  });

  it('handles TidalAuthError', () => {
    const result = handleToolError('test', new TidalAuthError('Missing credentials'));
    expect(extractText(result)).toContain('Authentication failed');
    expect(extractText(result)).toContain('Missing credentials');
  });

  it('handles generic TidalApiError', () => {
    const result = handleToolError('test', new TidalApiError('Server error', 500, 'SERVER_ERROR'));
    expect(extractText(result)).toContain('TIDAL API error (500)');
  });

  it('handles unknown errors', () => {
    const result = handleToolError('my_tool', new Error('Something broke'));
    expect(extractText(result)).toContain('Error in my_tool');
    expect(extractText(result)).toContain('Something broke');
  });

  it('handles non-Error throws', () => {
    const result = handleToolError('test', 'string error');
    expect(extractText(result)).toContain('string error');
  });
});
