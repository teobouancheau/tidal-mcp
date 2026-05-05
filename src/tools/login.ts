import { login, isLoggedIn } from '../utils/auth.js';
import { textContent } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const loginSchema = {};

// Pending login session — callback server runs in background
let pendingLogin: { waitForCallback: () => Promise<unknown>; cancel: () => void } | null = null;

export async function loginHandler() {
  try {
    const loggedIn = await isLoggedIn();
    if (loggedIn) {
      return textContent('Already logged in to TIDAL.');
    }

    // Cancel any previous pending login
    if (pendingLogin) {
      pendingLogin.cancel();
      pendingLogin = null;
    }

    const session = await login();

    // Start listening for callback in background
    pendingLogin = session;
    session.waitForCallback()
      .then(() => { pendingLogin = null; })
      .catch(() => { pendingLogin = null; });

    return textContent(
      [
        'Open this URL in your browser to log in to TIDAL:',
        '',
        session.authorizationUrl,
        '',
        'After logging in, TIDAL will redirect back to the MCP server automatically.',
        'Then use any user-scoped tool (playlists, collections, etc.) — it will work.',
        'The callback server will timeout after 5 minutes.',
      ].join('\n')
    );
  } catch (error) {
    return handleToolError('login', error);
  }
}
