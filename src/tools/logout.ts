import { logout } from '../utils/auth.js';
import { textContent } from '../utils/format.js';
import { handleToolError } from './shared.js';

export const logoutSchema = {};

export async function logoutHandler() {
  try {
    await logout();
    return textContent('Logged out from TIDAL. Stored tokens cleared.');
  } catch (error) {
    return handleToolError('logout', error);
  }
}
