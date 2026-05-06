// --- JSON:API Wire Types ---

export interface JsonApiAttributes {
  [key: string]: string | number | boolean | null | string[] | JsonApiAttributes;
}

export interface JsonApiResource {
  id: string;
  type: string;
  attributes?: JsonApiAttributes;
  relationships?: Record<string, JsonApiRelationship>;
}

interface JsonApiRelationship {
  data?: JsonApiResourceIdentifier | JsonApiResourceIdentifier[] | null;
}

interface JsonApiResourceIdentifier {
  id: string;
  type: string;
}

export interface JsonApiResponse {
  data?: JsonApiResource | JsonApiResource[];
  included?: JsonApiResource[];
  links?: {
    self?: string;
    next?: string;
    meta?: {
      nextCursor?: string;
    };
  };
}

// --- Parsed Output ---

export interface ParsedResource {
  id: string;
  type: string;
  [key: string]: unknown;
}

// --- Typed Payload Types ---

export interface ResourcePayload {
  data: {
    type: string;
    id?: string;
    attributes: JsonApiAttributes;
  };
}

export interface RelationshipItem {
  id: string;
  type: string;
  meta?: RelationshipItemMeta;
}

export interface RelationshipItemMeta {
  itemId?: string;
  addedAt?: string;
  positionBefore?: string;
}

export interface RelationshipPayload {
  data: RelationshipItem[];
  meta?: RelationshipItemMeta;
}

// --- Response Parsing ---

function resolveRelationships(
  relationships: Record<string, JsonApiRelationship>,
  included: JsonApiResource[]
): Record<string, ParsedResource | ParsedResource[] | null> {
  const resolved: Record<string, ParsedResource | ParsedResource[] | null> = {};

  for (const [key, rel] of Object.entries(relationships)) {
    if (!rel.data) {
      resolved[key] = null;
      continue;
    }

    if (Array.isArray(rel.data)) {
      resolved[key] = rel.data.map((ref) => {
        const found = included.find((r) => r.id === ref.id && r.type === ref.type);
        return found ? flattenResource(found, included) : { id: ref.id, type: ref.type };
      });
    } else {
      const ref = rel.data;
      const found = included.find((r) => r.id === ref.id && r.type === ref.type);
      resolved[key] = found
        ? flattenResource(found, included)
        : { id: ref.id, type: ref.type };
    }
  }

  return resolved;
}

function flattenResource(resource: JsonApiResource, included: JsonApiResource[]): ParsedResource {
  const result: ParsedResource = {
    id: resource.id,
    type: resource.type,
    ...resource.attributes,
  };

  if (resource.relationships) {
    const resolved = resolveRelationships(resource.relationships, included);
    Object.assign(result, resolved);
  }

  return result;
}

export function parseResource(
  data: JsonApiResource,
  included: JsonApiResource[] = []
): ParsedResource {
  return flattenResource(data, included);
}

export function parseSingleResource(response: JsonApiResponse): ParsedResource | null {
  if (!response.data || Array.isArray(response.data)) {
    return null;
  }
  return flattenResource(response.data, response.included ?? []);
}

export function parseCollection(response: JsonApiResponse): ParsedResource[] {
  const { data, included = [] } = response;

  if (!data || !Array.isArray(data)) {
    return [];
  }

  return data.map((resource) => flattenResource(resource, included));
}

/**
 * Parses a search results response where `data` is a single resource
 * with relationships pointing to the actual results in `included`.
 */
export function parseSearchResults(response: JsonApiResponse): ParsedResource[] {
  const { data, included = [] } = response;

  // Search endpoint returns a single resource, not a collection
  if (!data || Array.isArray(data)) {
    return [];
  }

  if (!data.relationships) {
    return [];
  }

  // Collect resolved resources from relationships — skip bare stubs not in included
  const results: ParsedResource[] = [];

  for (const rel of Object.values(data.relationships)) {
    if (!rel.data || !Array.isArray(rel.data)) continue;

    for (const ref of rel.data) {
      const found = included.find((r) => r.id === ref.id && r.type === ref.type);
      if (found) {
        results.push(flattenResource(found, included));
      }
    }
  }

  return results;
}

/**
 * Parses a relationship endpoint response where `data` is an array of stubs
 * and full resources are in `included`.
 */
export function parseRelationshipCollection(response: JsonApiResponse): ParsedResource[] {
  const { data, included = [] } = response;

  if (!data || !Array.isArray(data)) {
    return [];
  }

  return data.map((ref) => {
    const found = included.find((r) => r.id === ref.id && r.type === ref.type);
    return found ? flattenResource(found, included) : { id: ref.id, type: ref.type };
  });
}

export function extractCursor(response: JsonApiResponse): string | undefined {
  return response.links?.meta?.nextCursor ?? undefined;
}

// --- Request Body Building ---

export function buildResourcePayload(
  type: string,
  attributes: JsonApiAttributes,
  id?: string
): ResourcePayload {
  const data: ResourcePayload['data'] = { type, attributes };

  if (id) {
    data.id = id;
  }

  return { data };
}

export function buildRelationshipPayload(
  items: RelationshipItem[],
  meta?: RelationshipItemMeta
): RelationshipPayload {
  const payload: RelationshipPayload = {
    data: items.map(({ id, type, meta: itemMeta }) => {
      const entry: RelationshipItem = { id, type };
      if (itemMeta) {
        entry.meta = itemMeta;
      }
      return entry;
    }),
  };

  if (meta) {
    payload.meta = meta;
  }

  return payload;
}
