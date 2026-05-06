import { describe, it, expect } from 'vitest';
import type { JsonApiResource } from '../../src/utils/jsonapi.js';
import {
  parseResource,
  parseCollection,
  parseSearchResults,
  parseRelationshipCollection,
  extractCursor,
  buildResourcePayload,
  buildRelationshipPayload,
} from '../../src/utils/jsonapi.js';

describe('parseResource', () => {
  it('flattens attributes into top-level fields', () => {
    const result = parseResource({
      id: '123',
      type: 'tracks',
      attributes: { title: 'Test Track', duration: 'PT3M45S' },
    });

    expect(result).toEqual({
      id: '123',
      type: 'tracks',
      title: 'Test Track',
      duration: 'PT3M45S',
    });
  });

  it('resolves single relationship from included', () => {
    const data = {
      id: '1',
      type: 'tracks',
      attributes: { title: 'Track 1' },
      relationships: {
        album: { data: { id: '10', type: 'albums' } },
      },
    };

    const included = [
      { id: '10', type: 'albums', attributes: { title: 'Album X' } },
    ];

    const result = parseResource(data, included);
    expect(result.album).toEqual({ id: '10', type: 'albums', title: 'Album X' });
  });

  it('resolves array relationship', () => {
    const data = {
      id: '1',
      type: 'tracks',
      attributes: { title: 'Track 1' },
      relationships: {
        artists: {
          data: [
            { id: 'a1', type: 'artists' },
            { id: 'a2', type: 'artists' },
          ],
        },
      },
    };

    const included = [
      { id: 'a1', type: 'artists', attributes: { name: 'Artist A' } },
      { id: 'a2', type: 'artists', attributes: { name: 'Artist B' } },
    ];

    const result = parseResource(data, included);
    expect(result.artists).toEqual([
      { id: 'a1', type: 'artists', name: 'Artist A' },
      { id: 'a2', type: 'artists', name: 'Artist B' },
    ]);
  });

  it('returns stub for unresolved relationship', () => {
    const data = {
      id: '1',
      type: 'tracks',
      relationships: {
        album: { data: { id: '99', type: 'albums' } },
      },
    };

    const result = parseResource(data, []);
    expect(result.album).toEqual({ id: '99', type: 'albums' });
  });

  it('handles null relationship', () => {
    const data = {
      id: '1',
      type: 'tracks',
      relationships: {
        album: { data: null },
      },
    };

    const result = parseResource(data);
    expect(result.album).toBeNull();
  });
});

describe('parseCollection', () => {
  it('parses array of resources', () => {
    const response = {
      data: [
        { id: '1', type: 'tracks', attributes: { title: 'A' } },
        { id: '2', type: 'tracks', attributes: { title: 'B' } },
      ],
    };

    const result = parseCollection(response);
    expect(result).toHaveLength(2);
    expect(result[0].title).toBe('A');
    expect(result[1].title).toBe('B');
  });

  it('returns empty array for missing data', () => {
    expect(parseCollection({})).toEqual([]);
    expect(parseCollection({ data: undefined })).toEqual([]);
  });
});

describe('parseSearchResults', () => {
  it('extracts results from single resource with relationships', () => {
    const response = {
      data: {
        id: 'BTS',
        type: 'searchResults',
        attributes: { trackingId: 'test-123' },
        relationships: {
          tracks: {
            data: [
              { id: 't1', type: 'tracks' },
              { id: 't2', type: 'tracks' },
            ],
          },
          artists: {
            data: [{ id: 'a1', type: 'artists' }],
          },
        },
      },
      included: [
        { id: 't1', type: 'tracks', attributes: { title: 'Dynamite' } },
        { id: 't2', type: 'tracks', attributes: { title: 'Butter' } },
        { id: 'a1', type: 'artists', attributes: { name: 'BTS' } },
      ] as JsonApiResource[],
    };

    const results = parseSearchResults(response);
    expect(results).toHaveLength(3);
    expect(results[0]).toEqual({ id: 't1', type: 'tracks', title: 'Dynamite' });
    expect(results[1]).toEqual({ id: 't2', type: 'tracks', title: 'Butter' });
    expect(results[2]).toEqual({ id: 'a1', type: 'artists', name: 'BTS' });
  });

  it('returns empty array when data is an array (not single resource)', () => {
    expect(parseSearchResults({ data: [] })).toEqual([]);
  });

  it('returns empty array when data is missing', () => {
    expect(parseSearchResults({})).toEqual([]);
  });

  it('returns empty array when resource has no relationships', () => {
    const response = {
      data: { id: 'q', type: 'searchResults', attributes: {} },
    };
    expect(parseSearchResults(response)).toEqual([]);
  });

  it('skips items not found in included', () => {
    const response = {
      data: {
        id: 'q',
        type: 'searchResults',
        relationships: {
          tracks: { data: [{ id: 'missing', type: 'tracks' }] },
        },
      },
      included: [],
    };

    const results = parseSearchResults(response);
    expect(results).toHaveLength(0);
  });

  it('skips relationships with null or non-array data', () => {
    const response = {
      data: {
        id: 'q',
        type: 'searchResults',
        relationships: {
          topHits: { data: null },
          tracks: { data: [{ id: 't1', type: 'tracks' }] },
        },
      },
      included: [{ id: 't1', type: 'tracks', attributes: { title: 'Song' } }],
    };

    const results = parseSearchResults(response);
    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('Song');
  });
});

describe('parseRelationshipCollection', () => {
  it('resolves stubs from included array', () => {
    const response = {
      data: [
        { id: 'a1', type: 'albums' },
        { id: 'a2', type: 'albums' },
      ],
      included: [
        { id: 'a1', type: 'albums', attributes: { title: 'Album 1' } },
        { id: 'a2', type: 'albums', attributes: { title: 'Album 2' } },
      ],
    };

    const results = parseRelationshipCollection(response);
    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({ id: 'a1', type: 'albums', title: 'Album 1' });
    expect(results[1]).toEqual({ id: 'a2', type: 'albums', title: 'Album 2' });
  });

  it('returns stubs when included is empty', () => {
    const response = {
      data: [
        { id: 'a1', type: 'albums' },
      ],
    };

    const results = parseRelationshipCollection(response);
    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({ id: 'a1', type: 'albums' });
  });

  it('returns empty array for missing data', () => {
    expect(parseRelationshipCollection({})).toEqual([]);
  });

  it('returns empty array for non-array data', () => {
    const response = {
      data: { id: '1', type: 'tracks' },
    };
    expect(parseRelationshipCollection(response)).toEqual([]);
  });
});

describe('extractCursor', () => {
  it('extracts cursor from links.meta.nextCursor', () => {
    const response = {
      links: { meta: { nextCursor: 'abc123' } },
    };
    expect(extractCursor(response)).toBe('abc123');
  });

  it('returns undefined when no cursor', () => {
    expect(extractCursor({})).toBeUndefined();
    expect(extractCursor({ links: {} })).toBeUndefined();
  });
});

describe('buildResourcePayload', () => {
  it('builds create payload without id', () => {
    const result = buildResourcePayload('playlists', { name: 'My Playlist' });
    expect(result).toEqual({
      data: {
        type: 'playlists',
        attributes: { name: 'My Playlist' },
      },
    });
  });

  it('builds update payload with id', () => {
    const result = buildResourcePayload('playlists', { name: 'Updated' }, 'uuid-123');
    expect(result).toEqual({
      data: {
        type: 'playlists',
        id: 'uuid-123',
        attributes: { name: 'Updated' },
      },
    });
  });
});

describe('buildRelationshipPayload', () => {
  it('builds relationship array', () => {
    const result = buildRelationshipPayload([
      { id: 't1', type: 'tracks' },
      { id: 't2', type: 'tracks' },
    ]);

    expect(result.data).toHaveLength(2);
    expect(result.data[0]).toEqual({ id: 't1', type: 'tracks' });
    expect(result.meta).toBeUndefined();
  });

  it('includes meta when provided', () => {
    const result = buildRelationshipPayload(
      [{ id: 't1', type: 'tracks' }],
      { positionBefore: 'pos-abc' }
    );

    expect(result.meta).toEqual({ positionBefore: 'pos-abc' });
  });

  it('includes item-level meta', () => {
    const result = buildRelationshipPayload([
      { id: 't1', type: 'tracks', meta: { itemId: 'item-1' } },
    ]);

    expect(result.data[0].meta).toEqual({ itemId: 'item-1' });
  });
});
