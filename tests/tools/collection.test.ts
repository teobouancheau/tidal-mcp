import { describe, it, expect, vi, beforeEach } from 'vitest';
import { extractText } from '../helpers.js';
import { addToCollectionHandler } from '../../src/tools/add-to-collection.js';
import { removeFromCollectionHandler } from '../../src/tools/remove-from-collection.js';
import { getCollectionHandler } from '../../src/tools/get-collection.js';

vi.mock('../../src/utils/auth.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/utils/auth.js')>();
  return { ...actual, getUserAccessToken: vi.fn().mockResolvedValue('mock-user-token') };
});

vi.mock('../../src/utils/tidal.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/utils/tidal.js')>();
  return { ...actual, addToCollection: vi.fn(), removeFromCollection: vi.fn(), getCollection: vi.fn() };
});

import * as tidal from '../../src/utils/tidal.js';

describe('collection tools', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('addToCollectionHandler', () => {
    it('adds items and confirms', async () => {
      vi.mocked(tidal.addToCollection).mockResolvedValue({});

      const result = await addToCollectionHandler({
        collectionId: 'col-uuid',
        type: 'tracks',
        ids: ['t1', 't2', 't3'],
      });

      expect(extractText(result)).toContain('Added to collection');
      expect(extractText(result)).toContain('3 tracks');
      expect(tidal.addToCollection).toHaveBeenCalledWith('col-uuid', 'tracks', {
        data: [
          { id: 't1', type: 'tracks' },
          { id: 't2', type: 'tracks' },
          { id: 't3', type: 'tracks' },
        ],
      });
    });
  });

  describe('removeFromCollectionHandler', () => {
    it('removes items and confirms', async () => {
      vi.mocked(tidal.removeFromCollection).mockResolvedValue({});

      const result = await removeFromCollectionHandler({
        collectionId: 'col-uuid',
        type: 'albums',
        ids: ['a1'],
      });

      expect(extractText(result)).toContain('Removed from collection');
      expect(extractText(result)).toContain('1 albums');
    });
  });

  describe('getCollectionHandler', () => {
    it('returns collection items', async () => {
      vi.mocked(tidal.getCollection).mockResolvedValue({
        data: [
          { id: 't1', type: 'tracks' },
          { id: 't2', type: 'tracks' },
        ],
        included: [
          { id: 't1', type: 'tracks', attributes: { title: 'Track 1' } },
          { id: 't2', type: 'tracks', attributes: { title: 'Track 2' } },
        ],
      });

      const result = await getCollectionHandler({
        collectionId: 'col-uuid',
        type: 'tracks',
      });

      expect(extractText(result)).toContain('Track 1');
      expect(extractText(result)).toContain('Track 2');
    });

    it('includes cursor when paginated', async () => {
      vi.mocked(tidal.getCollection).mockResolvedValue({
        data: [{ id: 't1', type: 'tracks' }],
        included: [{ id: 't1', type: 'tracks', attributes: { title: 'A' } }],
        links: { meta: { nextCursor: 'next-page' } },
      });

      const result = await getCollectionHandler({
        collectionId: 'col-uuid',
        type: 'tracks',
      });

      expect(extractText(result)).toContain('next-page');
    });
  });
});
