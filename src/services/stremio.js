export function getBaseUrl(manifestUrl = '') {
  const trimmed = String(manifestUrl || '').trim();
  const [withoutQuery] = trimmed.split('?');
  return withoutQuery.replace(/\/manifest\.json$/i, '').replace(/\/+$/, '');
}

export function getQueryString(manifestUrl = '') {
  const idx = String(manifestUrl || '').indexOf('?');
  return idx >= 0 ? String(manifestUrl).slice(idx) : '';
}

export function isDirectPlayableUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  return !trimmed.toLowerCase().startsWith('magnet:');
}

export function extractInfoHash(stream) {
  if (stream?.infoHash) return String(stream.infoHash).trim().toLowerCase();
  const raw = String(stream?.magnetUrl || stream?.url || '');
  const match = raw.match(/btih:([a-f0-9]{40})/i);
  return match ? match[1].toLowerCase() : null;
}

export function buildMagnetFromStream(s) {
  const rawUrl = typeof s?.url === 'string' ? s.url.trim() : '';
  if (rawUrl.toLowerCase().startsWith('magnet:')) return rawUrl;

  const hash = extractInfoHash(s);
  if (!hash) return null;

  const trackers = Array.isArray(s?.sources)
    ? s.sources
        .filter((src) => typeof src === 'string' && src.startsWith('tracker:'))
        .map((src) => `&tr=${encodeURIComponent(src.replace(/^tracker:/i, ''))}`)
        .join('')
    : '';

  return `magnet:?xt=urn:btih:${hash}${trackers}`;
}

export function buildBridgeStreamUrl(bridgeUrl, infoHash, fileIdx) {
  const cleanBridge = String(bridgeUrl || '').trim().replace(/\/+$/, '');
  const hash = String(infoHash || '').trim().toLowerCase();
  if (!cleanBridge || !/^https?:\/\//i.test(cleanBridge) || !hash) return null;
  const idxPart = typeof fileIdx === 'number' ? `/${fileIdx}` : '';
  return `${cleanBridge}/${encodeURIComponent(hash)}${idxPart}`;
}

export function buildStreamEndpoint(manifestUrl, stremType, rawId, season = 1, episode = 1) {
  const baseUrl = getBaseUrl(manifestUrl);
  const query = getQueryString(manifestUrl);
  const cleanId =
    stremType === 'series' && !String(rawId).includes(':')
      ? `${rawId}:${season}:${episode}`
      : String(rawId);
  return `${baseUrl}/stream/${encodeURIComponent(stremType)}/${encodeURIComponent(cleanId)}.json${query}`;
}

export function buildSubtitlesEndpoint(manifestUrl, stremType, rawId, season = 1, episode = 1) {
  const baseUrl = getBaseUrl(manifestUrl);
  const query = getQueryString(manifestUrl);
  const cleanId =
    stremType === 'series' && !String(rawId).includes(':')
      ? `${rawId}:${season}:${episode}`
      : String(rawId);
  return `${baseUrl}/subtitles/${encodeURIComponent(stremType)}/${encodeURIComponent(cleanId)}.json${query}`;
}

export function normalizePosterUrl(url, rawId, isBackdrop = false) {
  if (typeof url === 'string' && url.trim().length > 0) {
    let clean = url.trim();
    if (clean.startsWith('//')) clean = `https:${clean}`;
    if (clean.startsWith('http://')) clean = clean.replace(/^http:\/\//i, 'https://');
    if (/^https:\/\//i.test(clean)) return clean;
  }
  if (typeof rawId === 'string' && /^tt\d+$/i.test(rawId.trim())) {
    const id = rawId.trim();
    return isBackdrop
      ? `https://images.metahub.space/background/medium/${id}/img`
      : `https://images.metahub.space/poster/medium/${id}/img`;
  }
  return null;
}

export function detectAddonType(resources, fallbackType) {
  if (!Array.isArray(resources)) return fallbackType;
  const names = resources
    .map((r) => (typeof r === 'string' ? r : r && r.name ? r.name : ''))
    .map((s) => s.toLowerCase());
  if (names.includes('stream')) return 'Streams';
  if (names.includes('catalog')) return 'Catalogo';
  if (names.includes('subtitles')) return 'Subtitulos';
  return fallbackType;
}

export function addonSupportsStreams(addon) {
  if (!addon?.enabled) return false;
  if (addon.type === 'Streams') return true;
  if (Array.isArray(addon.resources)) {
    const hasStream = addon.resources.some((r) => {
      const name = typeof r === 'string' ? r : r?.name;
      return String(name || '').toLowerCase() === 'stream';
    });
    if (hasStream) return true;
  }
  return !['cinemeta', 'opensubs', 'livetv'].includes(addon.id);
}

export function addonSupportsSubtitles(addon) {
  if (!addon?.enabled) return false;
  if (addon.type === 'Subtitulos') return true;
  if (Array.isArray(addon.resources)) {
    return addon.resources.some((r) => {
      const name = typeof r === 'string' ? r : r?.name;
      return String(name || '').toLowerCase() === 'subtitles';
    });
  }
  return false;
}

export function buildCatalogEndpoint(manifestUrl, catalog, searchQuery = '') {
  const baseUrl = getBaseUrl(manifestUrl);
  const query = getQueryString(manifestUrl);
  const type = encodeURIComponent(catalog.type);
  const id = encodeURIComponent(catalog.id);
  const extra = Array.isArray(catalog.extra) ? catalog.extra : [];
  const requiredExtra = extra.filter((e) => e && e.isRequired);
  if (requiredExtra.some((e) => e.name !== 'skip')) return null;

  const trimmedSearch = String(searchQuery || '').trim();
  if (trimmedSearch) {
    const supportsSearch = extra.some((e) => e && e.name === 'search');
    if (!supportsSearch) return null;
    return `${baseUrl}/catalog/${type}/${id}/search=${encodeURIComponent(trimmedSearch)}.json${query}`;
  }
  return `${baseUrl}/catalog/${type}/${id}.json${query}`;
}

export async function fetchJsonDetailed(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      return { ok: false, data: null, status: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return { ok: true, data, status: 'OK' };
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return { ok: false, data: null, status: isAbort ? 'Timeout' : 'Red/JSON' };
  } finally {
    clearTimeout(timer);
  }
}

export function scoreStreamForSort(stream) {
  const kindScore = stream.isDirectHttp ? 0 : stream.isBridge ? 1 : 2;
  const label = `${stream.label || ''} ${stream.speed || ''}`.toLowerCase();
  const langScore = /\b(lat|latino|spanish|español|castellano|dual)\b/.test(label) ? 0 : 1;
  return kindScore * 10 + langScore;
}

export function deduplicateAndSortStreams(streams) {
  const seen = new Set();
  const unique = [];
  for (const s of streams) {
    const key = s.infoHash
      ? `hash:${s.infoHash}`
      : `url:${String(s.magnetUrl || s.url || '').split('?')[0].toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(s);
  }
  unique.sort((a, b) => scoreStreamForSort(a) - scoreStreamForSort(b));
  return unique;
}
