import { describe, it, expect, vi, beforeEach } from 'vitest';
import { extractText } from '../helpers.js';
import { addPlaylistItemsHandler } from '../../src/tools/add-playlist-items.js';

vi.mock('../../src/utils/auth.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/utils/auth.js')>();
  return { ...actual, getUserAccessToken: vi.fn().mockResolvedValue('mock-user-token') };
});

vi.mock('../../src/utils/tidal.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/utils/tidal.js')>();
  return { ...actual, addPlaylistItems: vi.fn() };
});

import * as tidal from '../../src/utils/tidal.js';

describe('addPlaylistItemsHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('adds items to playlist and confirms', async () => {
    vi.mocked(tidal.addPlaylistItems).mockResolvedValue({});

    const result = await addPlaylistItemsHandler({
      playlistId: 'playlist-uuid',
      items: [
        { id: 'track1', type: 'tracks' },
        { id: 'track2', type: 'tracks' },
      ],
    });

    expect(extractText(result)).toContain('Added to playlist');
    expect(extractText(result)).toContain('2 item(s)');
    expect(tidal.addPlaylistItems).toHaveBeenCalledWith('playlist-uuid', {
      data: [
        { id: 'track1', type: 'tracks' },
        { id: 'track2', type: 'tracks' },
      ],
    });
  });

  it('passes positionBefore meta when provided', async () => {
    vi.mocked(tidal.addPlaylistItems).mockResolvedValue({});

    await addPlaylistItemsHandler({
      playlistId: 'playlist-uuid',
      items: [{ id: 'track1', type: 'tracks' }],
      positionBefore: 'pos-abc',
    });

    expect(tidal.addPlaylistItems).toHaveBeenCalledWith('playlist-uuid', {
      data: [{ id: 'track1', type: 'tracks' }],
      meta: { positionBefore: 'pos-abc' },
    });
  });

  it('handles rate limit errors', async () => {
    vi.mocked(tidal.addPlaylistItems).mockRejectedValue(new tidal.TidalRateLimitError());

    const result = await addPlaylistItemsHandler({
      playlistId: 'playlist-uuid',
      items: [{ id: 'track1', type: 'tracks' }],
    });

    expect(extractText(result)).toContain('Rate limit exceeded');
  });
});
