import { describe, it, expect, vi, beforeEach } from 'vitest';
import { extractText } from '../helpers.js';
import { searchHandler } from '../../src/tools/search.js';

vi.mock('../../src/utils/tidal.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/utils/tidal.js')>();
  return { ...actual, searchResults: vi.fn() };
});

import * as tidal from '../../src/utils/tidal.js';

describe('searchHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns formatted search results', async () => {
    vi.mocked(tidal.searchResults).mockResolvedValue({
      data: {
        id: 'Daft Punk',
        type: 'searchResults',
        attributes: { trackingId: 'test-123' },
        relationships: {
          tracks: {
            data: [
              { id: 't1', type: 'tracks' },
              { id: 't2', type: 'tracks' },
            ],
          },
        },
      },
      included: [
        { id: 't1', type: 'tracks', attributes: { title: 'Get Lucky' } },
        { id: 't2', type: 'tracks', attributes: { title: 'Lose Yourself to Dance' } },
      ],
    });

    const result = await searchHandler({
      query: 'Daft Punk',
      countryCode: 'US',
      type: 'tracks',
      limit: 10,
      explicitFilter: 'INCLUDE',
    });

    expect(extractText(result)).toContain('Get Lucky');
    expect(extractText(result)).toContain('Lose Yourself to Dance');
    expect(tidal.searchResults).toHaveBeenCalledWith('Daft Punk', 'US', expect.objectContaining({
      include: ['tracks'],
      limit: 10,
    }));
  });

  it('returns empty message when no results', async () => {
    vi.mocked(tidal.searchResults).mockResolvedValue({
      data: {
        id: 'xyznonexistent',
        type: 'searchResults',
        attributes: { trackingId: 'test-empty' },
        relationships: {},
      },
      included: [],
    });

    const result = await searchHandler({
      query: 'xyznonexistent',
      countryCode: 'US',
      type: 'all',
      limit: 10,
      explicitFilter: 'INCLUDE',
    });

    expect(extractText(result)).toContain('No results found');
  });

  it('includes pagination cursor when available', async () => {
    vi.mocked(tidal.searchResults).mockResolvedValue({
      data: {
        id: 'test',
        type: 'searchResults',
        attributes: { trackingId: 'test-page' },
        relationships: {
          tracks: { data: [{ id: 't1', type: 'tracks' }] },
        },
      },
      included: [{ id: 't1', type: 'tracks', attributes: { title: 'Track' } }],
      links: { meta: { nextCursor: 'cursor123' } },
    });

    const result = await searchHandler({
      query: 'test',
      countryCode: 'US',
      type: 'all',
      limit: 10,
      explicitFilter: 'INCLUDE',
    });

    expect(extractText(result)).toContain('cursor123');
  });

  it('handles API errors gracefully', async () => {
    vi.mocked(tidal.searchResults).mockRejectedValue(
      new tidal.TidalApiError('Bad request', 400, 'BAD_REQUEST')
    );

    const result = await searchHandler({
      query: 'test',
      countryCode: 'US',
      type: 'all',
      limit: 10,
      explicitFilter: 'INCLUDE',
    });

    expect(extractText(result)).toContain('TIDAL API error');
    expect(extractText(result)).toContain('400');
  });
});
