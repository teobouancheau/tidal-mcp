#!/usr/bin/env node

import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';

// Read tools
import { searchSchema, searchHandler } from './tools/search.js';
import { searchSuggestionsSchema, searchSuggestionsHandler } from './tools/search-suggestions.js';
import { getTrackSchema, getTrackHandler } from './tools/get-track.js';
import { getAlbumSchema, getAlbumHandler } from './tools/get-album.js';
import { getArtistSchema, getArtistHandler } from './tools/get-artist.js';
import { getArtistAlbumsSchema, getArtistAlbumsHandler } from './tools/get-artist-albums.js';
import { getArtistTracksSchema, getArtistTracksHandler } from './tools/get-artist-tracks.js';
import { getSimilarArtistsSchema, getSimilarArtistsHandler } from './tools/get-similar-artists.js';
import { getVideoSchema, getVideoHandler } from './tools/get-video.js';
import { getPlaylistSchema, getPlaylistHandler } from './tools/get-playlist.js';
import { getUserSchema, getUserHandler } from './tools/get-user.js';
import { getCollectionSchema, getCollectionHandler } from './tools/get-collection.js';
import { getMixesSchema, getMixesHandler } from './tools/get-mixes.js';

// Write tools
import { createPlaylistSchema, createPlaylistHandler } from './tools/create-playlist.js';
import { updatePlaylistSchema, updatePlaylistHandler } from './tools/update-playlist.js';
import { deletePlaylistSchema, deletePlaylistHandler } from './tools/delete-playlist.js';
import {
  addPlaylistItemsSchema,
  addPlaylistItemsHandler,
} from './tools/add-playlist-items.js';
import {
  removePlaylistItemsSchema,
  removePlaylistItemsHandler,
} from './tools/remove-playlist-items.js';
import { addToCollectionSchema, addToCollectionHandler } from './tools/add-to-collection.js';
import {
  removeFromCollectionSchema,
  removeFromCollectionHandler,
} from './tools/remove-from-collection.js';
import { getLyricsSchema, getLyricsHandler } from './tools/get-lyrics.js';
import { getCreditsSchema, getCreditsHandler } from './tools/get-credits.js';
import { getSimilarTracksSchema, getSimilarTracksHandler } from './tools/get-similar-tracks.js';
import { getSimilarAlbumsSchema, getSimilarAlbumsHandler } from './tools/get-similar-albums.js';
import { getArtistRadioSchema, getArtistRadioHandler } from './tools/get-artist-radio.js';
import { getArtistVideosSchema, getArtistVideosHandler } from './tools/get-artist-videos.js';
import {
  followArtistSchema,
  followArtistHandler,
  unfollowArtistSchema,
  unfollowArtistHandler,
} from './tools/follow-artist.js';
import { getSimilarVideosSchema, getSimilarVideosHandler } from './tools/get-similar-videos.js';
import { getRecommendationsSchema, getRecommendationsHandler } from './tools/get-recommendations.js';
import { getGenresSchema, getGenresHandler } from './tools/get-genres.js';
import {
  getSearchHistorySchema,
  getSearchHistoryHandler,
  deleteSearchHistoryEntrySchema,
  deleteSearchHistoryEntryHandler,
} from './tools/manage-search-history.js';
import { loginSchema, loginHandler } from './tools/login.js';
import { logoutSchema, logoutHandler } from './tools/logout.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg: { version: string } = JSON.parse(
  readFileSync(join(__dirname, '..', 'package.json'), 'utf-8')
);

const SERVER_INSTRUCTIONS = `TIDAL MCP provides tools to search, browse, and manage music on TIDAL.

Authentication:
- Catalogue tools (search, get_track, get_album, etc.) work without login
- User-scoped tools (playlists, collections, recommendations) require login first
- Use the "login" tool to authenticate — it opens a browser for TIDAL OAuth
- Use "logout" to clear stored tokens

Recommended workflows:
- Use search to find tracks/albums/artists, then get_track/get_album/get_artist for details
- Use get_artist_albums and get_artist_tracks to explore an artist's catalog
- Use get_similar_artists for music discovery
- Use login first, then create_playlist + add_playlist_items to build playlists
- Use add_to_collection/remove_from_collection to manage favorites
- Use get_mixes for personalized recommendations (daily, discovery, new releases)
- All paginated tools accept a cursor parameter for fetching additional pages`;

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

const WRITE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
} as const;

const DELETE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: true,
} as const;

function createServer(): McpServer {
  const server = new McpServer(
    { name: 'tidal-mcp', version: pkg.version },
    { instructions: SERVER_INSTRUCTIONS }
  );

  // --- Read Tools ---

  server.registerTool('search', {
    title: 'Search TIDAL',
    description:
      'Search TIDAL for tracks, albums, artists, playlists, and videos. Returns IDs, names, and metadata. Supports filtering by type and pagination.',
    inputSchema: searchSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, searchHandler);

  server.registerTool('search_suggestions', {
    title: 'Search Suggestions',
    description: 'Get autocomplete suggestions for a partial search query on TIDAL.',
    inputSchema: searchSuggestionsSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, searchSuggestionsHandler);

  server.registerTool('get_track', {
    title: 'Get Track',
    description:
      'Get detailed metadata for a TIDAL track: title, artists, album, duration, ISRC, BPM, popularity, and explicit status.',
    inputSchema: getTrackSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getTrackHandler);

  server.registerTool('get_album', {
    title: 'Get Album',
    description:
      'Get album details from TIDAL: title, artists, type (album/EP/single), release date, track listing, and duration.',
    inputSchema: getAlbumSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getAlbumHandler);

  server.registerTool('get_artist', {
    title: 'Get Artist',
    description:
      'Get artist details from TIDAL: name, popularity, biography, and external links.',
    inputSchema: getArtistSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getArtistHandler);

  server.registerTool('get_artist_albums', {
    title: 'Get Artist Albums',
    description: "Get an artist's discography from TIDAL. Supports pagination.",
    inputSchema: getArtistAlbumsSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getArtistAlbumsHandler);

  server.registerTool('get_artist_tracks', {
    title: 'Get Artist Tracks',
    description: "Get an artist's top/popular tracks from TIDAL. Supports pagination.",
    inputSchema: getArtistTracksSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getArtistTracksHandler);

  server.registerTool('get_similar_artists', {
    title: 'Get Similar Artists',
    description: 'Find artists similar to a given artist on TIDAL.',
    inputSchema: getSimilarArtistsSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getSimilarArtistsHandler);

  server.registerTool('get_video', {
    title: 'Get Video',
    description: 'Get video details from TIDAL: title, artists, duration, and explicit status.',
    inputSchema: getVideoSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getVideoHandler);

  server.registerTool('get_playlist', {
    title: 'Get Playlist',
    description:
      'Get playlist details from TIDAL: name, type, access, item count, duration, followers, and items listing.',
    inputSchema: getPlaylistSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getPlaylistHandler);

  server.registerTool('get_user', {
    title: 'Get User',
    description:
      'Get TIDAL user profile. Omit ID for current authenticated user, or provide an ID for any user.',
    inputSchema: getUserSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getUserHandler);

  server.registerTool('get_collection', {
    title: 'Get Collection',
    description:
      'Browse a user\'s TIDAL collection (favorites). Retrieve saved tracks, albums, artists, playlists, or videos.',
    inputSchema: getCollectionSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getCollectionHandler);

  server.registerTool('get_mixes', {
    title: 'Get Mixes',
    description:
      'Get personalized TIDAL mixes: daily mixes, discovery mixes, or new release mixes.',
    inputSchema: getMixesSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getMixesHandler);

  server.registerTool('get_lyrics', {
    title: 'Get Lyrics',
    description: 'Get song lyrics for a TIDAL track.',
    inputSchema: getLyricsSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getLyricsHandler);

  server.registerTool('get_credits', {
    title: 'Get Credits',
    description: 'Get production credits for a TIDAL track: producers, writers, performers, engineers.',
    inputSchema: getCreditsSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getCreditsHandler);

  server.registerTool('get_similar_tracks', {
    title: 'Get Similar Tracks',
    description: 'Find tracks similar to a given track on TIDAL. Supports pagination.',
    inputSchema: getSimilarTracksSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getSimilarTracksHandler);

  server.registerTool('get_similar_albums', {
    title: 'Get Similar Albums',
    description: 'Find albums similar to a given album on TIDAL. Supports pagination.',
    inputSchema: getSimilarAlbumsSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getSimilarAlbumsHandler);

  server.registerTool('get_artist_radio', {
    title: 'Get Artist Radio',
    description: 'Get a radio station of tracks based on an artist. Supports pagination.',
    inputSchema: getArtistRadioSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getArtistRadioHandler);

  server.registerTool('get_artist_videos', {
    title: 'Get Artist Videos',
    description: "Get an artist's music videos from TIDAL. Supports pagination.",
    inputSchema: getArtistVideosSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getArtistVideosHandler);

  server.registerTool('get_similar_videos', {
    title: 'Get Similar Videos',
    description: 'Find videos similar to a given video on TIDAL. Supports pagination.',
    inputSchema: getSimilarVideosSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getSimilarVideosHandler);

  server.registerTool('get_recommendations', {
    title: 'Get Recommendations',
    description: 'Get personalized music recommendations for a user: discovery mixes, my mixes, or new arrivals.',
    inputSchema: getRecommendationsSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getRecommendationsHandler);

  server.registerTool('get_genres', {
    title: 'Get Genres',
    description: 'Browse all available music genres on TIDAL.',
    inputSchema: getGenresSchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getGenresHandler);

  server.registerTool('get_search_history', {
    title: 'Get Search History',
    description: 'View recent search history on TIDAL.',
    inputSchema: getSearchHistorySchema,
    annotations: READ_ONLY_ANNOTATIONS,
  }, getSearchHistoryHandler);

  // --- Auth Tools ---

  server.registerTool('login', {
    title: 'Login to TIDAL',
    description:
      'Start the TIDAL login flow. Opens a browser URL for OAuth authorization. Required before using user-scoped tools (playlists, collections, recommendations).',
    inputSchema: loginSchema,
    annotations: WRITE_ANNOTATIONS,
  }, loginHandler);

  server.registerTool('logout', {
    title: 'Logout from TIDAL',
    description: 'Log out from TIDAL and clear stored tokens.',
    inputSchema: logoutSchema,
    annotations: DELETE_ANNOTATIONS,
  }, logoutHandler);

  // --- Write Tools ---

  server.registerTool('create_playlist', {
    title: 'Create Playlist',
    description: 'Create a new playlist on TIDAL with a name, optional description, and visibility.',
    inputSchema: createPlaylistSchema,
    annotations: WRITE_ANNOTATIONS,
  }, createPlaylistHandler);

  server.registerTool('update_playlist', {
    title: 'Update Playlist',
    description: 'Update an existing TIDAL playlist name, description, or visibility.',
    inputSchema: updatePlaylistSchema,
    annotations: WRITE_ANNOTATIONS,
  }, updatePlaylistHandler);

  server.registerTool('delete_playlist', {
    title: 'Delete Playlist',
    description: 'Permanently delete a TIDAL playlist.',
    inputSchema: deletePlaylistSchema,
    annotations: DELETE_ANNOTATIONS,
  }, deletePlaylistHandler);

  server.registerTool('add_playlist_items', {
    title: 'Add Playlist Items',
    description:
      'Add tracks or videos to a TIDAL playlist. Supports up to 20 items per request with optional positioning.',
    inputSchema: addPlaylistItemsSchema,
    annotations: WRITE_ANNOTATIONS,
  }, addPlaylistItemsHandler);

  server.registerTool('remove_playlist_items', {
    title: 'Remove Playlist Items',
    description:
      'Remove tracks or videos from a TIDAL playlist. Requires the playlist item ID for each item. Up to 20 per request.',
    inputSchema: removePlaylistItemsSchema,
    annotations: DELETE_ANNOTATIONS,
  }, removePlaylistItemsHandler);

  server.registerTool('add_to_collection', {
    title: 'Add to Collection',
    description:
      'Add tracks, albums, artists, playlists, or videos to a TIDAL user collection (favorites). Up to 20 per request.',
    inputSchema: addToCollectionSchema,
    annotations: WRITE_ANNOTATIONS,
  }, addToCollectionHandler);

  server.registerTool('remove_from_collection', {
    title: 'Remove from Collection',
    description:
      'Remove tracks, albums, artists, playlists, or videos from a TIDAL user collection. Up to 20 per request.',
    inputSchema: removeFromCollectionSchema,
    annotations: DELETE_ANNOTATIONS,
  }, removeFromCollectionHandler);

  server.registerTool('follow_artist', {
    title: 'Follow Artist',
    description: 'Follow an artist on TIDAL.',
    inputSchema: followArtistSchema,
    annotations: WRITE_ANNOTATIONS,
  }, followArtistHandler);

  server.registerTool('unfollow_artist', {
    title: 'Unfollow Artist',
    description: 'Unfollow an artist on TIDAL.',
    inputSchema: unfollowArtistSchema,
    annotations: DELETE_ANNOTATIONS,
  }, unfollowArtistHandler);

  server.registerTool('delete_search_history_entry', {
    title: 'Delete Search History Entry',
    description: 'Delete a specific entry from TIDAL search history.',
    inputSchema: deleteSearchHistoryEntrySchema,
    annotations: DELETE_ANNOTATIONS,
  }, deleteSearchHistoryEntryHandler);

  return server;
}

// --- Transport ---

function getTransportMode(): 'stdio' | 'http' {
  if (process.argv.includes('--http')) return 'http';
  if (process.argv.includes('--stdio')) return 'stdio';
  if (process.env.MCP_MODE === 'http') return 'http';
  return 'stdio';
}

async function startStdio(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

// Rate limiting
const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60_000;
const rateLimits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  entry.count++;
  return entry.count <= RATE_LIMIT;
}

function startHttp(): void {
  const port = parseInt(process.env.PORT ?? '3000', 10);

  setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of rateLimits) {
      if (now > entry.resetAt) rateLimits.delete(ip);
    }
  }, 300_000);

  const app: {
    post: (
      path: string,
      handler: (req: IncomingMessage & { body?: unknown }, res: ServerResponse) => Promise<void>
    ) => void;
    get: (
      path: string,
      handler: (
        req: IncomingMessage & { body?: unknown },
        res: ServerResponse
      ) => Promise<void> | void
    ) => void;
    delete: (
      path: string,
      handler: (req: IncomingMessage & { body?: unknown }, res: ServerResponse) => Promise<void>
    ) => void;
    listen: (port: number, cb: () => void) => void;
  } = createMcpExpressApp({ host: '0.0.0.0' });

  const transports = new Map<string, StreamableHTTPServerTransport>();

  app.post('/mcp', async (req, res) => {
    const forwarded = req.headers['x-forwarded-for'];
    const forwardedIp = typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined;
    const clientIp = forwardedIp ?? req.socket.remoteAddress ?? 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32000, message: 'Rate limit exceeded' },
          id: null,
        })
      );
      return;
    }

    const sessionHeader = req.headers['mcp-session-id'];
    const sessionId = typeof sessionHeader === 'string' ? sessionHeader : undefined;

    try {
      const existingTransport = sessionId ? transports.get(sessionId) : undefined;
      if (existingTransport) {
        await existingTransport.handleRequest(req, res, req.body);
        return;
      }

      if (!sessionId && isInitializeRequest(req.body)) {
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => randomUUID(),
          onsessioninitialized: (sid) => {
            transports.set(sid, transport);
          },
        });

        transport.onclose = () => {
          const sid = transport.sessionId;
          if (sid) transports.delete(sid);
        };

        const server = createServer();
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
        return;
      }

      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32000, message: 'Bad Request: No valid session ID provided' },
          id: null,
        })
      );
    } catch (error: unknown) {
      console.error('Error handling MCP request:', error);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            error: { code: -32603, message: 'Internal server error' },
            id: null,
          })
        );
      }
    }
  });

  app.get('/mcp', async (req, res) => {
    const sessionHeader = req.headers['mcp-session-id'];
    const sessionId = typeof sessionHeader === 'string' ? sessionHeader : undefined;
    const transport = sessionId ? transports.get(sessionId) : undefined;
    if (!transport) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Invalid or missing session ID');
      return;
    }
    await transport.handleRequest(req, res);
  });

  app.delete('/mcp', async (req, res) => {
    const sessionHeader = req.headers['mcp-session-id'];
    const sessionId = typeof sessionHeader === 'string' ? sessionHeader : undefined;
    const transport = sessionId ? transports.get(sessionId) : undefined;
    if (!transport) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Invalid or missing session ID');
      return;
    }
    await transport.handleRequest(req, res);
  });

  app.get('/health', (_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
  });

  app.listen(port, () => {
    console.error(`TIDAL MCP Streamable HTTP server listening on port ${port}`);
    console.error(`MCP endpoint: http://localhost:${port}/mcp`);
  });

  process.on('SIGINT', () => {
    const closeAll = async (): Promise<void> => {
      for (const [sid, transport] of transports) {
        await transport.close();
        transports.delete(sid);
      }
      process.exit(0);
    };
    void closeAll();
  });
}

async function main(): Promise<void> {
  const mode = getTransportMode();
  if (mode === 'http') {
    startHttp();
  } else {
    await startStdio();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to start TIDAL MCP server:', error);
  process.exit(1);
});
