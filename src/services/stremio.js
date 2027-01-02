export function getBaseUrl(manifestUrl) {
  if (!manifestUrl || typeof manifestUrl !== 'string') return '';
  let url = manifestUrl.trim();
  if (url.toLowerCase().startsWith('stremio://')) {
    url = 'https://' + url.slice('stremio://'.length);
  }
  return url.replace(/\/manifest\.json(\?.*)?$/i, '').replace(/\/+$/, '');
}

export function extractInfoHash(stream) {
  if (!stream || typeof stream !== 'object') return null;
  if (typeof stream.infoHash === 'string' && /^[a-f0-9]{40}$/i.test(stream.infoHash.trim())) {
    return stream.infoHash.trim().toLowerCase();
  }
  const candidates = [stream.url, stream.magnetUrl, stream.behaviorHints?.bingeGroup];
  for (const c of candidates) {
    if (typeof c !== 'string') continue;
    const match = c.match(/btih:([a-f0-9]{40})/i);
    if (match) return match[1].toLowerCase();
  }
  return null;
}

export function buildMagnetFromStream(stream) {
  if (!stream || typeof stream !== 'object') return null;
  if (typeof stream.url === 'string' && stream.url.toLowerCase().startsWith('magnet:')) {
    return stream.url;
  }
  const hash = extractInfoHash(stream);
  if (!hash) return null;
  const trackers = Array.isArray(stream.sources)
    ? stream.sources
        .filter((s) => typeof s === 'string' && s.startsWith('tracker:'))
        .map((s) => `&tr=${encodeURIComponent(s.slice('tracker:'.length))}`)
        .join('')
    : '';
  return `magnet:?xt=urn:btih:${hash}${trackers}`;
}

export function buildBridgeStreamUrl(bridgeUrl, infoHash, fileIdx) {
  if (!bridgeUrl || !infoHash) return null;
  const clean = String(bridgeUrl).trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(clean)) return null;
  const idxParam = Number.isFinite(Number(fileIdx)) ? `/${Number(fileIdx)}` : '';
  return `${clean}/stream/${infoHash}${idxParam}`;
}

export function normalizePosterUrl(url, rawId, isBackdrop = false) {
  if (typeof url === 'string' && /^https?:\/\//i.test(url.trim())) {
    return url.trim();
  }
  if (typeof rawId === 'string' && /^tt\d+$/i.test(rawId.trim())) {
    const kind = isBackdrop ? 'background' : 'poster';
    return `https://images.metahub.space/${kind}/medium/${rawId.trim()}/img`;
  }
  return '';
}

export function detectAddonType(resources = [], fallback = 'Catalogo') {
  const list = Array.isArray(resources)
    ? resources.map((r) => (typeof r === 'string' ? r : r?.name || '')).map((s) => s.toLowerCase())
    : [];
  if (list.includes('stream')) return 'Streams';
  if (list.includes('subtitles')) return 'Subtitulos';
  if (list.includes('catalog')) return 'Catalogo';
  return fallback;
}

export function addonSupportsStreams(addon) {
  if (!addon?.enabled) return false;
  if (addon.type === 'Streams') return true;
  const list = Array.isArray(addon.resources)
    ? addon.resources.map((r) => (typeof r === 'string' ? r : r?.name || '')).map((s) => s.toLowerCase())
    : [];
  return list.includes('stream');
}

export function addonSupportsSubtitles(addon) {
  if (!addon?.enabled) return false;
  if (addon.type === 'Subtitulos') return true;
  const list = Array.isArray(addon.resources)
    ? addon.resources.map((r) => (typeof r === 'string' ? r : r?.name || '')).map((s) => s.toLowerCase())
    : [];
  return list.includes('subtitles');
}

export function buildCatalogEndpoint(manifestUrl, catalog, queryText = '') {
  const base = getBaseUrl(manifestUrl);
  if (!base || !catalog?.type || !catalog?.id) return null;
  const type = encodeURIComponent(catalog.type);
  const id = encodeURIComponent(catalog.id);
  if (queryText && String(queryText).trim().length >= 2) {
    return `${base}/catalog/${type}/${id}/search=${encodeURIComponent(String(queryText).trim())}.json`;
  }
  return `${base}/catalog/${type}/${id}.json`;
}

export function buildStreamEndpoint(manifestUrl, kind, rawId, season = 1, episode = 1) {
  const base = getBaseUrl(manifestUrl);
  if (!base || !rawId) return null;
  const type = kind === 'series' ? 'series' : kind === 'tv' ? 'tv' : 'movie';
  const id = type === 'series' && !String(rawId).includes(':') ? `${rawId}:${season}:${episode}` : rawId;
  return `${base}/stream/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`;
}

export function buildSubtitlesEndpoint(manifestUrl, kind, rawId, season = 1, episode = 1) {
  const base = getBaseUrl(manifestUrl);
  if (!base || !rawId) return null;
  const type = kind === 'series' ? 'series' : 'movie';
  const id = type === 'series' && !String(rawId).includes(':') ? `${rawId}:${season}:${episode}` : rawId;
  return `${base}/subtitles/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`;
}

export async function fetchJsonDetailed(url, timeoutMs = 8000) {
  if (!url || !/^https?:\/\//i.test(url)) {
    return { ok: false, status: 'URL inválida', data: null };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json, text/plain, */*' },
    });
    if (!res.ok) return { ok: false, status: `HTTP ${res.status}`, data: null };
    const data = await res.json();
    return { ok: true, status: 'OK', data };
  } catch (e) {
    return { ok: false, status: e?.name === 'AbortError' ? 'Timeout' : 'Red', data: null };
  } finally {
    clearTimeout(timer);
  }
}

export function deduplicateAndSortStreams(streams = []) {
  const seen = new Set();
  const unique = [];
  for (const s of streams) {
    const key = s?.url || s?.magnetUrl || s?.infoHash || s?.id;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(s);
  }
  return unique.sort((a, b) => {
    const score = (x) => (x?.isDirectHttp ? 0 : x?.isBridge ? 1 : x?.isP2P ? 2 : 3);
    return score(a) - score(b);
  });
}
