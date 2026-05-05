import { describe, it, expect, vi, beforeEach } from 'vitest';
import { extractText } from '../helpers.js';
import { getTrackHandler } from '../../src/tools/get-track.js';

vi.mock('../../src/utils/tidal.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/utils/tidal.js')>();
  return { ...actual, getTrack: vi.fn() };
});

import * as tidal from '../../src/utils/tidal.js';

describe('getTrackHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns formatted track details', async () => {
    vi.mocked(tidal.getTrack).mockResolvedValue({
      data: {
        id: '12345',
        type: 'tracks',
        attributes: {
          title: 'Get Lucky',
          duration: 'PT6M7S',
          isrc: 'USQX91300105',
          bpm: 116,
          popularity: 85,
          explicit: false,
        },
        relationships: {
          artists: { data: [{ id: 'a1', type: 'artists' }] },
        },
      },
      included: [
        { id: 'a1', type: 'artists', attributes: { name: 'Daft Punk' } },
      ],
    });

    const result = await getTrackHandler({ id: '12345', countryCode: 'US' });

    expect(extractText(result)).toContain('Get Lucky');
    expect(extractText(result)).toContain('Daft Punk');
    expect(extractText(result)).toContain('6:07');
    expect(extractText(result)).toContain('USQX91300105');
    expect(extractText(result)).toContain('116');
  });

  it('returns not found message for missing track', async () => {
    vi.mocked(tidal.getTrack).mockResolvedValue({ data: undefined });

    const result = await getTrackHandler({ id: '99999', countryCode: 'US' });

    expect(extractText(result)).toContain('Track not found');
    expect(extractText(result)).toContain('99999');
  });

  it('handles 404 errors', async () => {
    vi.mocked(tidal.getTrack).mockRejectedValue(
      new tidal.TidalNotFoundError('Track', '99999')
    );

    const result = await getTrackHandler({ id: '99999', countryCode: 'US' });

    expect(extractText(result)).toContain('Not found');
  });
});
