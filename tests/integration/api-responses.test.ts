/**
 * Integration tests — hit the real TIDAL API and assert response shapes.
 * Requires TIDAL_CLIENT_ID + TIDAL_CLIENT_SECRET env vars.
 * Run: TIDAL_CLIENT_ID=xxx TIDAL_CLIENT_SECRET=yyy npx vitest run tests/integration
 */

import { describe, it, expect } from 'vitest';
import { fetchRaw, describeShape } from './fetch-raw.js';
import type { JsonApiResponse, JsonApiResource } from '../../src/utils/jsonapi.js';

const HAS_CREDENTIALS = !!(process.env.TIDAL_CLIENT_ID && process.env.TIDAL_CLIENT_SECRET);
const COUNTRY = process.env.TIDAL_DEFAULT_COUNTRY ?? 'US';

// IDs discovered during search — populated by the first test
let discoveredTrackId: string | undefined;
let discoveredArtistId: string | undefined;
let discoveredAlbumId: string | undefined;
let discoveredVideoId: string | undefined;

function logShape(label: string, data: unknown): void {
  console.log(`[${label}] shape: ${describeShape(data)}`);
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const obj = data as Record<string, unknown>;
    if (obj.type) console.log(`[${label}] type: ${obj.type}`);
    if (obj.attributes) console.log(`[${label}] attributes: ${describeShape(obj.attributes)}`);
    if (obj.relationships) console.log(`[${label}] relationships: ${Object.keys(obj.relationships as Record<string, unknown>).join(', ')}`);
  }
  if (Array.isArray(data) && data.length > 0) {
    const first = data[0] as Record<string, unknown>;
    console.log(`[${label}] first item: type=${first.type}, hasAttributes=${!!first.attributes}, hasRelationships=${!!first.relationships}`);
  }
}

describe.runIf(HAS_CREDENTIALS)('TIDAL API response shapes', () => {
  // --- SEARCH ---

  describe('search endpoints', () => {
    it('GET /searchResults/{query} — response shape', async () => {
      const res = await fetchRaw(
        `/searchResults/${encodeURIComponent('BTS')}`,
        { countryCode: COUNTRY, include: 'tracks,albums,artists,videos' }
      );

      expect(res.status).toBe(200);

      const body = res.body as JsonApiResponse;
      console.log('\n=== SEARCH RESULTS RAW ===');
      console.log('data type:', describeShape(body.data));
      console.log('included type:', describeShape(body.included));
      console.log('links:', describeShape(body.links));

      if (body.data && !Array.isArray(body.data)) {
        const single = body.data as JsonApiResource;
        logShape('searchResults.data', single);
        console.log('data.id:', single.id);
        console.log('data.type:', single.type);
        if (single.attributes) {
          console.log('data.attributes keys:', Object.keys(single.attributes));
        }
        if (single.relationships) {
          for (const [relName, rel] of Object.entries(single.relationships)) {
            const relData = (rel as { data?: unknown }).data;
            console.log(`  relationship "${relName}": ${describeShape(relData)}`);
          }
        }
      }

      if (Array.isArray(body.data)) {
        console.log('data is ARRAY, length:', body.data.length);
        if (body.data.length > 0) {
          logShape('searchResults.data[0]', body.data[0]);
        }
      }

      if (body.included && Array.isArray(body.included)) {
        console.log('included count:', body.included.length);
        const types = [...new Set(body.included.map((r) => r.type))];
        console.log('included types:', types.join(', '));

        // Extract IDs for subsequent tests
        for (const resource of body.included) {
          if (resource.type === 'tracks' && !discoveredTrackId) discoveredTrackId = resource.id;
          if (resource.type === 'artists' && !discoveredArtistId) discoveredArtistId = resource.id;
          if (resource.type === 'albums' && !discoveredAlbumId) discoveredAlbumId = resource.id;
          if (resource.type === 'videos' && !discoveredVideoId) discoveredVideoId = resource.id;
        }
      }

      // Core assertion: response must have data
      expect(body.data).toBeDefined();

      // Assert whether data is single or array (this is what we need to prove)
      const isSingle = body.data && !Array.isArray(body.data);
      const isArray = Array.isArray(body.data);
      console.log(`\n>>> VERDICT: data is ${isSingle ? 'SINGLE RESOURCE' : isArray ? 'ARRAY' : 'UNKNOWN'}`);

      // If single resource, verify included has the actual results
      if (isSingle) {
        expect(body.included).toBeDefined();
        expect(Array.isArray(body.included)).toBe(true);
        expect(body.included!.length).toBeGreaterThan(0);
      }

      // If array, verify items have attributes
      if (isArray && Array.isArray(body.data) && body.data.length > 0) {
        expect(body.data[0].attributes).toBeDefined();
      }
    }, 15_000);

    it('GET /searchSuggestions/{query} — response shape', async () => {
      const res = await fetchRaw(
        `/searchSuggestions/${encodeURIComponent('BTS')}`,
        { countryCode: COUNTRY }
      );

      expect(res.status).toBe(200);

      const body = res.body as JsonApiResponse;
      console.log('\n=== SEARCH SUGGESTIONS RAW ===');
      console.log('data type:', describeShape(body.data));

      if (body.data && !Array.isArray(body.data)) {
        const single = body.data as JsonApiResource;
        logShape('suggestions.data', single);
        if (single.attributes) {
          console.log('attributes keys:', Object.keys(single.attributes));
          for (const [key, value] of Object.entries(single.attributes)) {
            console.log(`  ${key}: ${describeShape(value)}`);
          }
        }
      }

      if (Array.isArray(body.data)) {
        console.log('data is ARRAY, length:', body.data.length);
        if (body.data.length > 0) {
          logShape('suggestions.data[0]', body.data[0]);
        }
      }

      expect(body.data).toBeDefined();

      const isSingle = body.data && !Array.isArray(body.data);
      console.log(`\n>>> VERDICT: data is ${isSingle ? 'SINGLE RESOURCE' : 'ARRAY'}`);
    }, 15_000);
  });

  // --- SINGLE RESOURCE LOOKUPS ---

  describe('single resource lookups', () => {
    it('GET /tracks/{id} — response shape', async () => {
      const id = discoveredTrackId ?? '251380836';
      const res = await fetchRaw(`/tracks/${id}`, {
        countryCode: COUNTRY,
        include: 'artists,albums',
      });

      console.log('\n=== GET TRACK ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        console.log('included count:', Array.isArray(body.included) ? body.included.length : 'none');

        if (body.data && !Array.isArray(body.data)) {
          logShape('track', body.data);
          expect(body.data.attributes).toBeDefined();
          expect(body.data.type).toBe('tracks');
        }
      }

      expect(res.status).toBe(200);
    }, 15_000);

    it('GET /albums/{id} — response shape', async () => {
      const id = discoveredAlbumId ?? '251380837';
      const res = await fetchRaw(`/albums/${id}`, {
        countryCode: COUNTRY,
        include: 'artists,items',
      });

      console.log('\n=== GET ALBUM ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (body.data && !Array.isArray(body.data)) {
          logShape('album', body.data);
          expect(body.data.type).toBe('albums');
        }
      }

      expect(res.status).toBe(200);
    }, 15_000);

    it('GET /artists/{id} — response shape', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}`, {
        countryCode: COUNTRY,
        include: 'biography',
      });

      console.log('\n=== GET ARTIST ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (body.data && !Array.isArray(body.data)) {
          logShape('artist', body.data);
          expect(body.data.type).toBe('artists');
        }
      }

      expect(res.status).toBe(200);
    }, 15_000);

    it('GET /videos/{id} — response shape', async () => {
      const id = discoveredVideoId ?? '75623239';
      const res = await fetchRaw(`/videos/${id}`, {
        countryCode: COUNTRY,
        include: 'artists,albums',
      });

      console.log('\n=== GET VIDEO ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (body.data && !Array.isArray(body.data)) {
          logShape('video', body.data);
          expect(body.data.type).toBe('videos');
        }
      }

      // Videos may 404 if ID is wrong — that's informative too
      console.log(`>>> Video endpoint returned: ${res.status}`);
    }, 15_000);
  });

  // --- RELATIONSHIP ENDPOINTS (with /relationships/ in path) ---

  describe('relationship endpoints (/relationships/ path)', () => {
    it('GET /artists/{id}/relationships/tracks — response shape', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}/relationships/tracks`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== ARTIST RELATIONSHIPS/TRACKS ===');
      console.log('status:', res.status);
      if (res.status !== 200) {
        console.log('ERROR body:', JSON.stringify(res.body).slice(0, 500));
      }

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        console.log('included:', describeShape(body.included));

        if (Array.isArray(body.data) && body.data.length > 0) {
          const first = body.data[0];
          console.log('first item keys:', Object.keys(first));
          console.log('first item has attributes:', !!first.attributes);
          console.log('first item has relationships:', !!first.relationships);
          console.log('first item:', JSON.stringify(first).slice(0, 200));
        }
      }

      // Log error but don't fail — we need the evidence
      console.log(`>>> artist/relationships/tracks returned: ${res.status}`);
    }, 15_000);

    it('GET /artists/{id}/relationships/albums — response shape', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}/relationships/albums`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== ARTIST RELATIONSHIPS/ALBUMS ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first item keys:', Object.keys(body.data[0]));
          console.log('first item:', JSON.stringify(body.data[0]).slice(0, 200));
        }
      }

      expect(res.status).toBe(200);
    }, 15_000);

    it('GET /artists/{id}/relationships/similarArtists — response shape', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}/relationships/similarArtists`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== SIMILAR ARTISTS (via /relationships/) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first item keys:', Object.keys(body.data[0]));
          console.log('first item:', JSON.stringify(body.data[0]).slice(0, 200));
        }
      }

      console.log(`>>> similarArtists endpoint returned: ${res.status}`);
    }, 15_000);

    it('GET /tracks/{id}/relationships/similarTracks — response shape', async () => {
      const id = discoveredTrackId ?? '251380836';
      const res = await fetchRaw(`/tracks/${id}/relationships/similarTracks`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== SIMILAR TRACKS (via /relationships/) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first item keys:', Object.keys(body.data[0]));
          console.log('first item:', JSON.stringify(body.data[0]).slice(0, 200));
        }
      }

      console.log(`>>> similarTracks endpoint returned: ${res.status}`);
    }, 15_000);

    it('GET /tracks/{id}/relationships/lyrics — response shape', async () => {
      const id = discoveredTrackId ?? '251380836';
      const res = await fetchRaw(`/tracks/${id}/relationships/lyrics`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== LYRICS (via /relationships/) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first item keys:', Object.keys(body.data[0]));
          console.log('first item:', JSON.stringify(body.data[0]).slice(0, 300));
        }
        if (body.data && !Array.isArray(body.data)) {
          console.log('single item:', JSON.stringify(body.data).slice(0, 300));
        }
      }

      console.log(`>>> lyrics endpoint returned: ${res.status}`);
    }, 15_000);

    it('GET /tracks/{id}/relationships/credits — response shape', async () => {
      const id = discoveredTrackId ?? '251380836';
      const res = await fetchRaw(`/tracks/${id}/relationships/credits`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== CREDITS (via /relationships/) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first item keys:', Object.keys(body.data[0]));
          console.log('first item:', JSON.stringify(body.data[0]).slice(0, 300));
        }
      }

      console.log(`>>> credits endpoint returned: ${res.status}`);
    }, 15_000);

    it('GET /albums/{id}/relationships/similarAlbums — response shape', async () => {
      const id = discoveredAlbumId ?? '251380837';
      const res = await fetchRaw(`/albums/${id}/relationships/similarAlbums`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== SIMILAR ALBUMS (via /relationships/) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first item keys:', Object.keys(body.data[0]));
          console.log('first item:', JSON.stringify(body.data[0]).slice(0, 200));
        }
      }

      console.log(`>>> similarAlbums endpoint returned: ${res.status}`);
    }, 15_000);
  });

  // --- ALTERNATIVE URL PATTERN (without /relationships/) ---

  describe('direct resource endpoints (without /relationships/)', () => {
    it('GET /artists/{id}/tracks — does this return full resources?', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}/tracks`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== ARTIST TRACKS (direct path) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        console.log('included:', describeShape(body.included));
        if (Array.isArray(body.data) && body.data.length > 0) {
          const first = body.data[0];
          console.log('first item keys:', Object.keys(first));
          console.log('first item has attributes:', !!first.attributes);
          console.log('first item:', JSON.stringify(first).slice(0, 300));
        }
      }

      console.log(`>>> /artists/{id}/tracks returned: ${res.status}`);
    }, 15_000);

    it('GET /artists/{id}/albums — does this return full resources?', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}/albums`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== ARTIST ALBUMS (direct path) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        console.log('included:', describeShape(body.included));
        if (Array.isArray(body.data) && body.data.length > 0) {
          const first = body.data[0];
          console.log('first item keys:', Object.keys(first));
          console.log('first item has attributes:', !!first.attributes);
          console.log('first item:', JSON.stringify(first).slice(0, 300));
        }
      }

      console.log(`>>> /artists/{id}/albums returned: ${res.status}`);
    }, 15_000);

    it('GET /artists/{id}/videos — does this return full resources?', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}/videos`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== ARTIST VIDEOS (direct path) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data) && body.data.length > 0) {
          const first = body.data[0];
          console.log('first item keys:', Object.keys(first));
          console.log('first item has attributes:', !!first.attributes);
        }
      }

      console.log(`>>> /artists/{id}/videos returned: ${res.status}`);
    }, 15_000);

    it('GET /tracks/{id}/lyrics — direct path', async () => {
      const id = discoveredTrackId ?? '251380836';
      const res = await fetchRaw(`/tracks/${id}/lyrics`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== LYRICS (direct path) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (body.data && !Array.isArray(body.data)) {
          console.log('single:', JSON.stringify(body.data).slice(0, 300));
        }
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first:', JSON.stringify(body.data[0]).slice(0, 300));
        }
      }

      console.log(`>>> /tracks/{id}/lyrics returned: ${res.status}`);
    }, 15_000);

    it('GET /tracks/{id}/credits — direct path', async () => {
      const id = discoveredTrackId ?? '251380836';
      const res = await fetchRaw(`/tracks/${id}/credits`, {
        countryCode: COUNTRY,
      });

      console.log('\n=== CREDITS (direct path) ===');
      console.log('status:', res.status);

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first:', JSON.stringify(body.data[0]).slice(0, 300));
        }
      }

      console.log(`>>> /tracks/{id}/credits returned: ${res.status}`);
    }, 15_000);
  });

  // --- COLLECTION ENDPOINTS ---

  describe('collection endpoints', () => {
    it('GET /genres — response shape', async () => {
      const res = await fetchRaw('/genres', { countryCode: COUNTRY });

      console.log('\n=== GENRES ===');
      console.log('status:', res.status);
      if (res.status !== 200) {
        console.log('ERROR body:', JSON.stringify(res.body).slice(0, 500));
      }

      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data)) {
          console.log('count:', body.data.length);
          if (body.data.length > 0) {
            console.log('first item keys:', Object.keys(body.data[0]));
            console.log('first item:', JSON.stringify(body.data[0]).slice(0, 200));
          }
        }
      }

      console.log(`>>> genres returned: ${res.status}`);
    }, 15_000);
  });

  // --- FIX VALIDATION: include on relationship endpoints ---

  describe('relationship endpoints with include param', () => {
    it('GET /artists/{id}/relationships/albums?include=albums — does include work?', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}/relationships/albums`, {
        countryCode: COUNTRY,
        include: 'albums',
      });

      console.log('\n=== ARTIST REL/ALBUMS WITH INCLUDE ===');
      console.log('status:', res.status);
      if (res.status !== 200) {
        console.log('ERROR:', JSON.stringify(res.body).slice(0, 500));
      }
      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        console.log('included type:', describeShape(body.included));
        if (Array.isArray(body.included) && body.included.length > 0) {
          console.log('included count:', body.included.length);
          console.log('first included keys:', Object.keys(body.included[0]));
          console.log('first included has attributes:', !!body.included[0].attributes);
          console.log('first included:', JSON.stringify(body.included[0]).slice(0, 300));
        }
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first data item keys:', Object.keys(body.data[0]));
        }
      }
    }, 15_000);

    it('GET /tracks/{id}/relationships/similarTracks?include=similarTracks — does include work?', async () => {
      const id = discoveredTrackId ?? '251380836';
      const res = await fetchRaw(`/tracks/${id}/relationships/similarTracks`, {
        countryCode: COUNTRY,
        include: 'similarTracks',
      });

      console.log('\n=== SIMILAR TRACKS WITH INCLUDE ===');
      console.log('status:', res.status);
      if (res.status !== 200) {
        console.log('ERROR:', JSON.stringify(res.body).slice(0, 500));
      }
      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        console.log('included type:', describeShape(body.included));
        if (Array.isArray(body.included) && body.included.length > 0) {
          console.log('included count:', body.included.length);
          console.log('first included:', JSON.stringify(body.included[0]).slice(0, 300));
        }
      }
    }, 15_000);
  });

  // --- FIX VALIDATION: collapseBy and genres filter ---

  describe('missing required params', () => {
    it('GET /artists/{id}/relationships/tracks?collapseBy=FINGERPRINT — test collapseBy', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}/relationships/tracks`, {
        countryCode: COUNTRY,
        collapseBy: 'FINGERPRINT',
      });

      console.log('\n=== ARTIST TRACKS WITH collapseBy=FINGERPRINT ===');
      console.log('status:', res.status);
      if (res.status !== 200) {
        console.log('ERROR:', JSON.stringify(res.body).slice(0, 500));
      }
      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data) && body.data.length > 0) {
          console.log('first item keys:', Object.keys(body.data[0]));
          console.log('first item:', JSON.stringify(body.data[0]).slice(0, 200));
        }
      }
    }, 15_000);

    it('GET /artists/{id}/relationships/tracks?collapseBy=NONE — test collapseBy NONE', async () => {
      const id = discoveredArtistId ?? '7553400';
      const res = await fetchRaw(`/artists/${id}/relationships/tracks`, {
        countryCode: COUNTRY,
        collapseBy: 'NONE',
      });

      console.log('\n=== ARTIST TRACKS WITH collapseBy=NONE ===');
      console.log('status:', res.status);
      if (res.status !== 200) {
        console.log('ERROR:', JSON.stringify(res.body).slice(0, 500));
      }
      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
      }
    }, 15_000);

    it('GET /genres?filter[genre]=pop — test genres with filter', async () => {
      const res = await fetchRaw('/genres', {
        countryCode: COUNTRY,
        'filter[genre]': 'pop',
      });

      console.log('\n=== GENRES WITH FILTER ===');
      console.log('status:', res.status);
      if (res.status !== 200) {
        console.log('ERROR:', JSON.stringify(res.body).slice(0, 500));
      }
      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data)) {
          console.log('count:', body.data.length);
          if (body.data.length > 0) {
            console.log('first:', JSON.stringify(body.data[0]).slice(0, 300));
          }
        }
      }
    }, 15_000);

    it('GET /genres?locale=en_US — test genres with locale', async () => {
      const res = await fetchRaw('/genres', {
        countryCode: COUNTRY,
        locale: 'en_US',
      });

      console.log('\n=== GENRES WITH LOCALE ===');
      console.log('status:', res.status);
      if (res.status !== 200) {
        console.log('ERROR:', JSON.stringify(res.body).slice(0, 500));
      }
      if (res.status === 200) {
        const body = res.body as JsonApiResponse;
        console.log('data type:', describeShape(body.data));
        if (Array.isArray(body.data)) {
          console.log('count:', body.data.length);
          if (body.data.length > 0) {
            console.log('first:', JSON.stringify(body.data[0]).slice(0, 300));
          }
        }
      }
    }, 15_000);
  });

  describe('genres filter variations', () => {
    const filters: Record<string, string>[] = [
      { 'filter[countryCode]': COUNTRY },
      { 'filter[country]': COUNTRY },
      { 'filter[locale]': 'en_US' },
      { 'filter[name]': 'pop' },
      { countryCode: COUNTRY, locale: 'en_US' },
      { countryCode: COUNTRY, 'filter[countryCode]': COUNTRY },
    ];

    for (const [i, params] of filters.entries()) {
      it(`GET /genres variation ${i}: ${JSON.stringify(params)}`, async () => {
        const res = await fetchRaw('/genres', params);
        console.log(`\n=== GENRES variation ${i} ===`);
        console.log('params:', JSON.stringify(params));
        console.log('status:', res.status);
        if (res.status !== 200) console.log('ERROR:', JSON.stringify(res.body).slice(0, 500));
        if (res.status === 200) {
          const body = res.body as JsonApiResponse;
          console.log('data type:', describeShape(body.data));
          if (Array.isArray(body.data) && body.data.length > 0)
            console.log('first:', JSON.stringify(body.data[0]).slice(0, 300));
        }
      }, 15_000);
    }
  });

  // --- ERROR RESPONSE SHAPE ---

  describe('error response shapes', () => {
    it('GET /tracks/invalid-id — error response', async () => {
      const res = await fetchRaw('/tracks/nonexistent-999', { countryCode: COUNTRY });

      console.log('\n=== ERROR RESPONSE ===');
      console.log('status:', res.status);
      console.log('body shape:', describeShape(res.body));
      console.log('body:', JSON.stringify(res.body).slice(0, 500));

      // Verify the error response shape — does it have `errors` array?
      if (res.body && typeof res.body === 'object') {
        const body = res.body as Record<string, unknown>;
        console.log('has "errors" key:', 'errors' in body);
        console.log('has "data" key:', 'data' in body);
      }

      expect(res.status).toBeGreaterThanOrEqual(400);
    }, 15_000);
  });
});
