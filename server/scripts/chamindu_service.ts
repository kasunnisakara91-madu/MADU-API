/**
 * Chamindu API Upstream Bridge (https://api.chamindu.site)
 *
 * Proxies /api/search, /api/song, /api/download, and /api/ytmp3 to api.chamindu.site
 * when CHAMINDU_API_KEY is configured in environment variables.
 */

const CHAMINDU_API_URL = (process.env.CHAMINDU_API_URL || 'https://api.chamindu.site').replace(/\/$/, '');
const CHAMINDU_API_KEY = process.env.CHAMINDU_API_KEY || '';

export function isChaminduConfigured(): boolean {
  return Boolean(CHAMINDU_API_KEY && CHAMINDU_API_KEY.trim().length > 0);
}

async function fetchChaminduEndpoint(endpoint: string, params: Record<string, string>) {
  if (!isChaminduConfigured()) {
    throw new Error('CHAMINDU_API_KEY is not configured');
  }

  const url = new URL(`${CHAMINDU_API_URL}${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'X-API-Key': CHAMINDU_API_KEY.trim(),
      'User-Agent': 'CRIMINAL-API/1.4.0',
    },
  });

  const text = await response.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Chamindu API returned invalid JSON (HTTP ${response.status})`);
  }

  if (!response.ok || json?.status === false) {
    throw new Error(json?.detail || json?.message || `Chamindu API error (HTTP ${response.status})`);
  }

  return json;
}

export async function chaminduSearch(query: string) {
  return fetchChaminduEndpoint('/api/search', { q: query.trim() });
}

export async function chaminduSong(queryOrUrl: string) {
  const value = queryOrUrl.trim();
  return fetchChaminduEndpoint('/api/song', { q: value });
}

export async function chaminduDownload(queryOrUrl: string) {
  const value = queryOrUrl.trim();
  const isUrl = /^https?:\/\//i.test(value);
  return fetchChaminduEndpoint('/api/download', isUrl ? { url: value, q: value } : { q: value });
}

export async function chaminduYtmp3(urlOrQuery: string) {
  const value = urlOrQuery.trim();
  const isUrl = /^https?:\/\//i.test(value);
  return fetchChaminduEndpoint('/api/ytmp3', isUrl ? { url: value } : { q: value, url: value });
}
