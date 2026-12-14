import { getTestAccessToken } from './test-oauth.js';
import { TEST_DB } from './environment.js';
export function createPreviewFetch(validated, raw, transport = fetch, tokenProvider = getTestAccessToken) {
  if (validated.production) return transport;
  return async (url, options = {}) => {
    const target = new URL(url);
    if (target.origin !== TEST_DB || target.username || target.password || target.searchParams.has('auth') || target.searchParams.has('access_token')) throw new Error('Invalid preview database target');
    const token = await tokenProvider(raw);
    const headers = new Headers(options.headers);
    headers.set('Authorization', 'Bearer ' + token);
    return transport(target.toString(), {...options, headers, redirect:'error'});
  };
}
