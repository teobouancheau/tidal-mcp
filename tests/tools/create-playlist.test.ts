import { describe, it, expect, vi, beforeEach } from 'vitest';
import { extractText } from '../helpers.js';
import { createPlaylistHandler } from '../../src/tools/create-playlist.js';

vi.mock('../../src/utils/auth.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/utils/auth.js')>();
  return { ...actual, getUserAccessToken: vi.fn().mockResolvedValue('mock-user-token') };
});

vi.mock('../../src/utils/tidal.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/utils/tidal.js')>();
  return { ...actual, createPlaylist: vi.fn() };
});

import * as tidal from '../../src/utils/tidal.js';

describe('createPlaylistHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates playlist and returns confirmation', async () => {
    vi.mocked(tidal.createPlaylist).mockResolvedValue({
      data: {
        id: 'uuid-new-playlist',
        type: 'playlists',
        attributes: { name: 'Morning Jazz', accessType: 'PUBLIC' },
      },
    });

    const result = await createPlaylistHandler({
      name: 'Morning Jazz',
      accessType: 'PUBLIC',
    });

    expect(extractText(result)).toContain('Created playlist');
    expect(extractText(result)).toContain('Morning Jazz');
    expect(extractText(result)).toContain('uuid-new-playlist');
    expect(tidal.createPlaylist).toHaveBeenCalledWith({
      data: {
        type: 'playlists',
        attributes: { name: 'Morning Jazz', accessType: 'PUBLIC' },
      },
    });
  });

  it('includes description when provided', async () => {
    vi.mocked(tidal.createPlaylist).mockResolvedValue({
      data: { id: 'uuid-1', type: 'playlists', attributes: { name: 'Chill' } },
    });

    await createPlaylistHandler({
      name: 'Chill',
      description: 'Relaxing tracks',
      accessType: 'UNLISTED',
    });

    expect(tidal.createPlaylist).toHaveBeenCalledWith({
      data: {
        type: 'playlists',
        attributes: {
          name: 'Chill',
          description: 'Relaxing tracks',
          accessType: 'UNLISTED',
        },
      },
    });
  });

  it('handles errors gracefully', async () => {
    vi.mocked(tidal.createPlaylist).mockRejectedValue(
      new tidal.TidalApiError('Forbidden', 403, 'BAD_REQUEST')
    );

    const result = await createPlaylistHandler({
      name: 'Test',
      accessType: 'PUBLIC',
    });

    expect(extractText(result)).toContain('TIDAL API error');
    expect(extractText(result)).toContain('403');
  });
});
