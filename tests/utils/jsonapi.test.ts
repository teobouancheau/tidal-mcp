import { describe, it, expect } from 'vitest';
import {
  parseResource,
  parseCollection,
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
