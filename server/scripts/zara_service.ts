/**
 * Zara API Upstream Bridge (https://zara.laksidu.site)
 *
 * Proxies /api/search, /api/download, and /api/ytmp3 to zara.laksidu.site
 * when ZARA_API_KEY is configured in environment variables.
 */

const ZARA_API_URL = (process.env.ZARA_API_URL || 'https://zara.laksidu.site').replace(/\/$/, '');
const ZARA_API_KEY = process.env.ZARA_API_KEY || '';

export function isZaraConfigured(): boolean {
  return Boolean(ZARA_API_KEY && ZARA_API_KEY.trim().length > 0);
}

async function fetchZaraEndpoint(endpoint: string, params: Record<string, string>) {
  if (!isZaraConfigured()) {
    throw new Error('ZARA_API_KEY is not configured');
  }

  const url = new URL(`${ZARA_API_URL}${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'x-api-key': ZARA_API_KEY.trim(),
      'User-Agent': 'CRIMINAL-API/1.4.0',
    },
  });

  const text = await response.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Zara API returned invalid JSON (HTTP ${response.status})`);
  }

  if (!response.ok || json?.status === false) {
    throw new Error(json?.message || `Zara API error (HTTP ${response.status})`);
  }

  return json;
}

export async function zaraSearch(query: string) {
  return fetchZaraEndpoint('/api/search', { q: query.trim() });
}

export async function zaraDownload(queryOrUrl: string) {
  const value = queryOrUrl.trim();
  const isUrl = /^https?:\/\//i.test(value);
  return fetchZaraEndpoint('/api/download', isUrl ? { url: value, q: value } : { q: value });
}

export async function zaraYtmp3(urlOrQuery: string) {
  const value = urlOrQuery.trim();
  const isUrl = /^https?:\/\//i.test(value);
  return fetchZaraEndpoint('/api/ytmp3', isUrl ? { url: value } : { q: value, url: value });
}
