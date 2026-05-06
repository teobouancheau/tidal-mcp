/**
 * Integration tests — verify tool handlers work with the real TIDAL API.
 * Requires TIDAL_CLIENT_ID + TIDAL_CLIENT_SECRET env vars.
 */

import { describe, it, expect } from 'vitest';
import { searchHandler } from '../../src/tools/search.js';
import { searchSuggestionsHandler } from '../../src/tools/search-suggestions.js';
import { getArtistTracksHandler } from '../../src/tools/get-artist-tracks.js';
import { getArtistAlbumsHandler } from '../../src/tools/get-artist-albums.js';
import { getSimilarTracksHandler } from '../../src/tools/get-similar-tracks.js';
import { getSimilarArtistsHandler } from '../../src/tools/get-similar-artists.js';
import { getTrackHandler } from '../../src/tools/get-track.js';
import { getArtistHandler } from '../../src/tools/get-artist.js';
import { extractText } from '../helpers.js';
import { fetchRaw } from './fetch-raw.js';

const HAS_CREDENTIALS = !!(process.env.TIDAL_CLIENT_ID && process.env.TIDAL_CLIENT_SECRET);

// Dynamically discovered IDs from search
let trackId: string | undefined;
let artistId: string | undefined;

interface IncludedResource {
  id: string;
  type: string;
  attributes?: Record<string, unknown>;
}

async function discoverIds(): Promise<void> {
  if (trackId && artistId) return;

  const res = await fetchRaw(`/searchResults/${encodeURIComponent('BTS')}`, {
    countryCode: 'US',
    include: 'tracks,artists',
  });

  if (res.status !== 200) return;

  const body = res.body as { included?: IncludedResource[] };
  const included = body.included ?? [];

  // Find BTS specifically
  const btsArtist = included.find(
    (r) => r.type === 'artists' && r.attributes?.name === 'BTS'
  );
  artistId = btsArtist?.id ?? included.find((r) => r.type === 'artists')?.id;
  trackId = included.find((r) => r.type === 'tracks')?.id;
}

describe.runIf(HAS_CREDENTIALS)('tool handlers — real API', () => {
  it('search: finds BTS', async () => {
    await discoverIds();

    const result = await searchHandler({
      query: 'BTS',
      countryCode: 'US',
      type: 'all',
      limit: 10,
      explicitFilter: 'INCLUDE',
    });

    const text = extractText(result);
    console.log('\n=== SEARCH OUTPUT ===');
    console.log(text.slice(0, 500));

    expect(text).not.toContain('No results found');
    expect(text).toContain('Found');
  }, 15_000);

  it('search: finds tracks specifically', async () => {
    const result = await searchHandler({
      query: 'Dynamite BTS',
      countryCode: 'US',
      type: 'tracks',
      limit: 5,
      explicitFilter: 'INCLUDE',
    });

    const text = extractText(result);
    expect(text).toContain('Found');
    expect(text).toContain('Dynamite');
  }, 15_000);

  it('search suggestions: returns data', async () => {
    const result = await searchSuggestionsHandler({
      query: 'BTS',
      countryCode: 'US',
    });

    const text = extractText(result);
    expect(text).toBeDefined();
  }, 15_000);

  it('get track: returns track details', async () => {
    expect(trackId).toBeDefined();
    const result = await getTrackHandler({ id: trackId!, countryCode: 'US' });

    const text = extractText(result);
    console.log('\n=== GET TRACK ===');
    console.log(text.slice(0, 300));

    expect(text).not.toContain('Track not found');
    expect(text).not.toContain('Error in');
  }, 15_000);

  it('get artist: returns artist details', async () => {
    expect(artistId).toBeDefined();
    const result = await getArtistHandler({ id: artistId!, countryCode: 'US' });

    const text = extractText(result);
    console.log('\n=== GET ARTIST ===');
    console.log(text.slice(0, 300));

    expect(text).not.toContain('not found');
    expect(text).not.toContain('Error in');
  }, 15_000);

  it('get artist tracks: returns tracks with titles', async () => {
    expect(artistId).toBeDefined();
    const result = await getArtistTracksHandler({
      id: artistId!,
      countryCode: 'US',
    });

    const text = extractText(result);
    console.log('\n=== ARTIST TRACKS ===');
    console.log(text.slice(0, 500));

    expect(text).not.toContain('No tracks found');
    expect(text).not.toContain('Error in');
    expect(text).toContain('Found');
    // Must NOT show "Unknown" — that means stubs without attributes
    expect(text).not.toMatch(/^\d+\. Unknown \(ID:/m);
  }, 15_000);

  it('get artist albums: returns albums with titles', async () => {
    expect(artistId).toBeDefined();
    const result = await getArtistAlbumsHandler({
      id: artistId!,
      countryCode: 'US',
    });

    const text = extractText(result);
    console.log('\n=== ARTIST ALBUMS ===');
    console.log(text.slice(0, 500));

    expect(text).not.toContain('No albums found');
    expect(text).not.toContain('Error in');
    expect(text).toContain('Found');
    expect(text).not.toMatch(/^\d+\. Unknown \(ID:/m);
  }, 15_000);

  it('get similar artists: returns artists with names', async () => {
    expect(artistId).toBeDefined();
    const result = await getSimilarArtistsHandler({
      id: artistId!,
      countryCode: 'US',
    });

    const text = extractText(result);
    console.log('\n=== SIMILAR ARTISTS ===');
    console.log(text.slice(0, 500));

    expect(text).not.toContain('Error in');
    expect(text).toContain('Found');
    expect(text).not.toMatch(/^\d+\. Unknown \(ID:/m);
  }, 15_000);

  it('get similar tracks: returns data', async () => {
    expect(trackId).toBeDefined();
    const result = await getSimilarTracksHandler({
      trackId: trackId!,
      countryCode: 'US',
    });

    const text = extractText(result);
    console.log('\n=== SIMILAR TRACKS ===');
    console.log(text.slice(0, 500));

    expect(text).not.toContain('Error in');
  }, 15_000);
});
