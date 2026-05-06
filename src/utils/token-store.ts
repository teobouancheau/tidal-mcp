import { z } from 'zod';
import { homedir } from 'os';
import { join } from 'path';
import { mkdir, readFile, writeFile, chmod } from 'fs/promises';
import { existsSync } from 'fs';

const STORE_DIR = join(homedir(), '.tidal-mcp');
const STORE_PATH = join(STORE_DIR, 'tokens.json');
const FILE_PERMISSIONS = 0o600;

const storedTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresAt: z.number(),
  scopes: z.array(z.string()),
});

export type StoredTokens = z.infer<typeof storedTokensSchema>;

export async function loadTokens(): Promise<StoredTokens | null> {
  if (!existsSync(STORE_PATH)) {
    return null;
  }

  try {
    const raw = await readFile(STORE_PATH, 'utf-8');
    const parsed = storedTokensSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  await mkdir(STORE_DIR, { recursive: true });
  await writeFile(STORE_PATH, JSON.stringify(tokens, null, 2), 'utf-8');
  await chmod(STORE_PATH, FILE_PERMISSIONS);
}

export async function clearTokens(): Promise<void> {
  if (existsSync(STORE_PATH)) {
    await writeFile(STORE_PATH, '{}', 'utf-8');
    await chmod(STORE_PATH, FILE_PERMISSIONS);
  }
}
