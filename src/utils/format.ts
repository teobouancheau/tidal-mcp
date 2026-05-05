import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { ParsedResource } from './jsonapi.js';

function getNestedString(obj: unknown, key: string): string | undefined {
  if (typeof obj !== 'object' || obj === null || !(key in obj)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(obj, key);
  const value = descriptor?.value;
  return typeof value === 'string' ? value : undefined;
}

export function textContent(text: string): CallToolResult {
  return { content: [{ type: 'text', text }] };
}

export function formatDuration(iso: unknown): string {
  if (typeof iso !== 'string' || !iso) return '';

  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return String(iso);

  const hours = parseInt(match[1] ?? '0', 10);
  const minutes = parseInt(match[2] ?? '0', 10);
  const seconds = parseInt(match[3] ?? '0', 10);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function joinNames(resources: unknown): string {
  if (!Array.isArray(resources)) return '';
  return resources
    .map((r) => (typeof r === 'object' && r !== null && 'name' in r ? String(r.name) : ''))
    .filter(Boolean)
    .join(', ');
}

export function formatTrack(track: ParsedResource): string {
  const lines: string[] = [];
  lines.push(`${track.title ?? 'Unknown Track'}`);

  const artists = joinNames(track.artists);
  if (artists) lines.push(`  Artists: ${artists}`);

  const albums = joinNames(track.albums);
  if (albums) lines.push(`  Album: ${albums}`);

  const duration = formatDuration(track.duration);
  if (duration) lines.push(`  Duration: ${duration}`);
  if (track.isrc) lines.push(`  ISRC: ${track.isrc}`);
  if (typeof track.bpm === 'number') lines.push(`  BPM: ${track.bpm}`);
  if (typeof track.popularity === 'number') lines.push(`  Popularity: ${track.popularity}`);
  if (track.explicit) lines.push(`  Explicit: Yes`);

  return lines.join('\n');
}

export function formatAlbum(album: ParsedResource): string {
  const lines: string[] = [];
  lines.push(`${album.title ?? 'Unknown Album'}`);

  const artists = joinNames(album.artists);
  if (artists) lines.push(`  Artists: ${artists}`);
  if (album.albumType) lines.push(`  Type: ${album.albumType}`);
  if (album.releaseDate) lines.push(`  Released: ${album.releaseDate}`);
  if (typeof album.numberOfItems === 'number') lines.push(`  Tracks: ${album.numberOfItems}`);

  const duration = formatDuration(album.duration);
  if (duration) lines.push(`  Duration: ${duration}`);
  if (album.explicit) lines.push(`  Explicit: Yes`);
  if (typeof album.popularity === 'number') lines.push(`  Popularity: ${album.popularity}`);

  if (Array.isArray(album.tracks)) {
    lines.push('  Track listing:');
    album.tracks.forEach((t: ParsedResource, i: number) => {
      const dur = formatDuration(t.duration);
      lines.push(`    ${i + 1}. ${t.title ?? 'Unknown'}${dur ? ` (${dur})` : ''}`);
    });
  }

  return lines.join('\n');
}

export function formatArtist(artist: ParsedResource): string {
  const lines: string[] = [];
  lines.push(`${artist.name ?? 'Unknown Artist'}`);

  if (typeof artist.popularity === 'number') lines.push(`  Popularity: ${artist.popularity}`);

  const bioText = getNestedString(artist.biography, 'text');
  if (bioText) {
    const excerpt = bioText.slice(0, 300);
    lines.push(`  Bio: ${excerpt}${bioText.length > 300 ? '...' : ''}`);
  }

  return lines.join('\n');
}

export function formatPlaylist(playlist: ParsedResource): string {
  const lines: string[] = [];
  lines.push(`${playlist.name ?? 'Unknown Playlist'}`);

  if (playlist.playlistType) lines.push(`  Type: ${playlist.playlistType}`);
  if (playlist.accessType) lines.push(`  Access: ${playlist.accessType}`);
  if (typeof playlist.numberOfItems === 'number') lines.push(`  Items: ${playlist.numberOfItems}`);

  const duration = formatDuration(playlist.duration);
  if (duration) lines.push(`  Duration: ${duration}`);
  if (typeof playlist.numberOfFollowers === 'number') {
    lines.push(`  Followers: ${playlist.numberOfFollowers}`);
  }
  if (playlist.description) lines.push(`  Description: ${playlist.description}`);

  return lines.join('\n');
}

export function formatVideo(video: ParsedResource): string {
  const lines: string[] = [];
  lines.push(`${video.title ?? 'Unknown Video'}`);

  const artists = joinNames(video.artists);
  if (artists) lines.push(`  Artists: ${artists}`);

  const duration = formatDuration(video.duration);
  if (duration) lines.push(`  Duration: ${duration}`);
  if (video.explicit) lines.push(`  Explicit: Yes`);

  return lines.join('\n');
}

export function formatSearchResults(
  results: ParsedResource[],
  type: string
): string {
  if (results.length === 0) return `No ${type} found.`;

  const lines: string[] = [`Found ${results.length} ${type}:`, ''];

  results.forEach((r, i) => {
    const name = String(r.title ?? r.name ?? 'Unknown');
    lines.push(`${i + 1}. ${name} (ID: ${r.id})`);
  });

  return lines.join('\n');
}

export function formatPagination(cursor?: string): string {
  if (!cursor) return '';
  return `\n---\nMore results available. Use cursor: ${cursor}`;
}

export function formatMutationResult(action: string, details: string): string {
  return `${action}: ${details}`;
}
