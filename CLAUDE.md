# TIDAL MCP

MCP Server for TIDAL music streaming API. Published on npm as `tidal-mcp`. Exposes 35 tools for search, browse, playlist management, collection management, and music discovery.

## Architecture

```
src/
├── index.ts           — Server entry, tool registration, stdio + HTTP transport
├── tools/             — One file per tool, exports { schema, handler }
└── utils/
    ├── auth.ts        — OAuth 2.0 Client Credentials (token cache + auto-refresh)
    ├── tidal.ts       — TIDAL API client (fetchTidal + per-resource functions)
    ├── jsonapi.ts     — JSON:API response parser + request body builder
    └── format.ts      — MCP text response formatters
```

## API Reference

- Base URL: `https://openapi.tidal.com/v2`
- Auth: OAuth 2.0 Client Credentials → `https://auth.tidal.com/v1/oauth2/token`
- Format: JSON:API (`application/vnd.api+json`)
- Pagination: Cursor-based (`page[cursor]`)
- OpenAPI spec: `https://tidal-music.github.io/tidal-api-reference/tidal-api-oas.json`

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `TIDAL_CLIENT_ID` | Yes | OAuth client ID |
| `TIDAL_CLIENT_SECRET` | Yes | OAuth client secret |
| `TIDAL_DEFAULT_COUNTRY` | No | Default country code (fallback: US) |
| `MCP_MODE` | No | Transport: stdio (default) or http |
| `PORT` | No | HTTP port (default: 3000) |

## Commands

```bash
npm run build          # Compile TypeScript
npm start              # Run stdio transport
npm run start:http     # Run HTTP transport
npm run typecheck      # Type check
npm run lint           # ESLint
npm test               # Vitest
npm run validate       # typecheck + lint + test
```

## Patterns

- **Tool files**: Export `schema` (Zod object properties) + `handler` (async function returning `textContent()`)
- **API functions**: All in `tidal.ts`, use `fetchTidal(method, path, opts)` — never call fetch directly
- **JSON:API parsing**: Use `parseResource`/`parseCollection` from `jsonapi.ts` — never parse raw responses in tools
- **Request bodies**: Use `buildResourcePayload`/`buildRelationshipPayload` from `jsonapi.ts`
- **Relationship endpoints**: Use generic `getTrackRelationship`/`getArtistRelationship`/`getAlbumRelationship`/`getVideoRelationship` in `tidal.ts`
- **Errors**: `fetchTidal` maps HTTP errors to typed errors. Tool handlers catch and return text, never throw
