import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../services/configBackup';

const ADDONS_STORAGE_KEY = STORAGE_KEYS.addonsV22;

export const DEFAULT_ADDONS = [
  {
    id: 'cinemeta',
    name: 'Cinemeta',
    url: 'https://v3-cinemeta.strem.io/manifest.json',
    enabled: true,
  },
  {
    id: 'torrentio',
    name: 'Torrentio',
    url: 'https://torrentio.strem.fun/providers=yts,eztv,rarbg,1337x,ext,thepiratebay,kickasstorrents,torrentgalaxy,uindex,knaben,magnetdl,horriblesubs,nyaasi,animetosho,tokyotosho,anidex,nekobt,rutor,rutracker,comando,bludv,micoleaodublado,torrent9,ilcorsaronero,mejortorrent,wolfmax4k,besttorrents/manifest.json',
    enabled: true,
  },
  {
    id: 'mediafusion',
    name: 'MediaFusion',
    url: 'https://mediafusion.elfhosted.com/D-s4cDoakykJyG8BL1DyHRM4hBTS0ndStkhoByVkrZEqD3FXIE_HqcGsXZNG8_AsKiqFr7CAgzVRHrfOVfwTJ8QUqpo9wNiFTX0xhynKw5EDIHAJmUeuBMJvAhCgpqT-Sob5DcqHnbOxzkqUjEGkSTfWP4SySq5Z2wB9TcEan2_JpqJ21_tLa4s_THaUhM8JTJ40LeJnJouZxL9HcN02AHHxGgUx13jE8b4PU5retpII83KgKkNC0TgJbXlPjqWbYHQeFFEL-0bdG2Bg0L_q3m66jN6o4lxwvaGY1B02sfbMhlOZdDw7SB8_GQELMaVXOKAgqfjwglS2SRTQBbf542o3o_zylxw91OQuNFjBJK1TEsxBO5ph8HP3SYnKx4hGVJQJ1bxhOecweFM7v7487eLTrzuxeo69K6wJ-OWUYDiWVd40bP9Su0we4a7FfJB0bpWHiNzsQs4vgdA7Np6Lw2nYhje0sNKLN0R340pGak9i-5HNg5MpuNTb4Qpxn9qa_Diyz1g7OdT8D3uy8KCM7xFY9YnaZ3mhVUUJPUykpEbBBQ94OW2zjdLtsW18U1dnwVN9dY7I4gL1wyKHLtkZIYGJaUwhnSojSrlBmMt9JzmHZdMpTnOCkPJn8trSN4cJ-eXWvi5BP-XS_smL2a-HtdgnLu_r7HJ3gPmX8lAaN7HvwvQ6duhoGtczUNboTXqvPiirNL4rDSrf-kam9DNUuuHYF5jFhBoFnL9RAgaLHjtAiMninXd1kUreIN_Ag2V3lIyfcBZgavC_Grp8ciHzTIkvU1D4u8ceSxkOFmBbZtGsSnypJ-nwdG2wuKORfzaxyPHFjy-WO5t5i5zlvk-58REN8fyqFkdAtNFAxh2pHAsRwKCml6ihgrKlftbfwug01HCJk-kCaHg8ZjapsSAhqtn0cv2qYy2HtvBAUAdQ_E_Y_vRGWS3RonlD9NUHfAYxjPUJNsgu9nQyLGn6QzfTjrSS2nDE-FXwF4siM1n_n0uwZLZ5uyt9Wc861O0IkHM0j5a8agXFanR7XwiIxvD30QPw/manifest.json',
    enabled: true,
  },
  {
    id: 'aiostreams',
    name: 'AIOStreams',
    url: 'https://aiostreams.elfhosted.com/stremio/23cc55df-c069-4377-9f01-52d76293256c/eyJpIjoiVXNjcmVVandhQ3JmZE5DdkI2cHJzdz09IiwiZSI6ImpaOGI4VGd3V0JkT3dESXZqTUtJQUlsdG5OZzVSMnhGWmxHNnByclNzblU9IiwidCI6ImEifQ/manifest.json',
    enabled: true,
  },
  {
    id: 'addon-latam',
    name: 'Addon Latam',
    url: 'https://addonlatam.duckdns.org/esV8YSx6tDqun9O6rP6D1UmZ/manifest.json',
    enabled: true,
  },
  {
    id: 'stremio-latino',
    name: 'Stremio Latino',
    url: 'https://965d83ef8484-stremio-latino.baby-beamup.club/manifest.json',
    enabled: true,
  },
  {
    id: 'ltan-anime',
    name: 'LTAN Anime',
    url: 'https://ltan-anime.jarvhi.com/addon/eyJhbGciOiJFZERTQSIsImtpZCI6ImVkMjU1MTktODU4ZmI0MDYifQ.eyJzdWIiOiI2YjM4N2YzMjk0M2ViNDM0ZTU1NzdmODEiLCJhdWQiOiJsdGFuLWFuaW1lIiwianRpIjoiOWYxZWNlZTMtMzcxYi00NTU2LThlZGUtOTg3N2M3YmJmMzdmIiwiaWF0IjoxNzk4ODY0NzQxLCJleHAiOjE4MDQwNDg3NDB9.z3k_mtd43qIaioXkGIrkWbfxPaluXOeRxyhoxy1C5oBpnU9ss9AkuaPXGhNFKDQcWoH6tNJquIxxXop1jY_WAw/manifest.json',
    enabled: true,
  },
  {
    id: 'latinobox',
    name: 'LatinoBox',
    url: 'https://latinobox.daleplay.biz/c/eyJ1c2VyS2V5IjoidXNyX3AycF9lNTU3ZTg4ZWVmMTA4ZGY4ZmY0IiwidG9yYm94QXBpS2V5IjoiIiwiYWxsZGVicmlkQXBpS2V5IjoiIiwicmVhbGRlYnJpZEFwaUtleSI6IiIsInJlc29sdXRpb25zIjpbIjIxNjBwIiwiMTA4MHAiLCI3MjBwIiwiNDgwcCJdLCJtYXhTaXplR0IiOjEyMCwiYWxsb3dDYW0iOmZhbHNlLCJvbmx5Q2FjaGVkIjpmYWxzZSwiaW5jbHVkZUNhdGFsb2dzIjp0cnVlLCJsYW5nTW9kZSI6ImNhc2NhZGVfbGF0aW5vIiwidiI6Mn0/manifest.json',
    enabled: true,
  },
  {
    id: 'hispasubs',
    name: 'HispaSubs',
    url: 'https://hispasubs.ak-forge.workers.dev/manifest.json',
    enabled: true,
  },
  {
    id: 'vegettoson-latino',
    name: 'Vegettoson Latino',
    url: 'https://123456.vegettoson83.workers.dev/manifest.json',
    enabled: true,
  },
  {
    id: 'comet',
    name: 'Comet',
    url: 'https://comet.elfhosted.com/eyJtYXhSZXN1bHRzUGVyUmVzb2x1dGlvbiI6MCwibWF4U2l6ZSI6MCwiY2FjaGVkT25seSI6ZmFsc2UsInNvcnRDYWNoZWRVbmNhY2hlZFRvZ2V0aGVyIjpmYWxzZSwicmVtb3ZlVHJhc2giOnRydWUsInJlc3VsdEZvcm1hdCI6WyJhbGwiXSwiZGVicmlkU2VydmljZXMiOltdLCJlbmFibGVUb3JyZW50IjpmYWxzZSwiZGVkdXBsaWNhdGVTdHJlYW1zIjpmYWxzZSwic2NyYXBlRGVicmlkQWNjb3VudFRvcnJlbnRzIjpmYWxzZSwiZGVicmlkU3RyZWFtUHJveHlQYXNzd29yZCI6IiIsImxhbmd1YWdlcyI6eyJyZXF1aXJlZCI6WyJlbiIsImVzIiwibGEiXSwiYWxsb3dlZCI6WyJlbiIsImVzIiwibGEiXSwiZXhjbHVkZSI6WyJlbiIsImVzIiwibGEiXSwicHJlZmVycmVkIjpbImxhIl19LCJyZXNvbHV0aW9ucyI6e30sIm9wdGlvbnMiOnsicmVtb3ZlX3JhbmtzX3VuZGVyIjotMTAwMDAwMDAwMDAsImFsbG93X2VuZ2xpc2hfaW5fbGFuZ3VhZ2VzIjpmYWxzZSwicmVtb3ZlX3Vua25vd25fbGFuZ3VhZ2VzIjpmYWxzZX19/manifest.json',
    enabled: true,
  },
  {
    id: 'netflix-catalog',
    name: 'Netflix Catalog',
    url: 'https://7a82163c306e-stremio-netflix-catalog-addon.baby-beamup.club/bmZ4LGRucCxhbXAsYXRwLGhibTo6OjE3OTg4NjUwNDk0NjU6MDowOg%3D%3D/manifest.json',
    enabled: true,
  },
];

export function normalizeAddonUrl(url) {
  return String(url || '').trim().replace(/\s+/g, '');
}

export function inferAddonName(url) {
  try {
    const parsed = new URL(normalizeAddonUrl(url));
    const host = parsed.hostname.toLowerCase();
    if (host.includes('torrentio')) return 'Torrentio';
    if (host.includes('mediafusion')) return 'MediaFusion';
    if (host.includes('aiostreams')) return 'AIOStreams';
    if (host.includes('comet')) return 'Comet';
    if (host.includes('latinobox')) return 'LatinoBox';
    if (host.includes('hispasubs')) return 'HispaSubs';
    if (host.includes('vegettoson')) return 'Vegettoson Latino';
    if (host.includes('addonlatam')) return 'Addon Latam';
    if (host.includes('stremio-latino')) return 'Stremio Latino';
    if (host.includes('ltan-anime')) return 'LTAN Anime';
    if (host.includes('netflix-catalog')) return 'Netflix Catalog';
    if (host.includes('cinemeta')) return 'Cinemeta';
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'Addon Stremio';
  }
}

export function dedupeAndMergeAddons(incoming = []) {
  const map = new Map();

  for (const item of DEFAULT_ADDONS) {
    const url = normalizeAddonUrl(item.url);
    if (url) {
      map.set(url, { ...item, url, enabled: item.enabled !== false });
    }
  }

  for (const raw of incoming) {
    const entry = typeof raw === 'string' ? { url: raw } : raw;
    const url = normalizeAddonUrl(entry?.url);
    if (!url || !url.startsWith('http')) continue;

    const existing = map.get(url);
    if (existing) {
      map.set(url, {
        ...existing,
        name: entry?.name || existing.name,
        enabled: entry?.enabled !== undefined ? Boolean(entry.enabled) : existing.enabled,
      });
    } else {
      map.set(url, {
        id: entry?.id || `addon-${map.size + 1}`,
        name: entry?.name || inferAddonName(url),
        url,
        enabled: entry?.enabled !== undefined ? Boolean(entry.enabled) : true,
      });
    }
  }

  return Array.from(map.values());
}

export async function loadSavedAddons() {
  try {
    const raw = await AsyncStorage.getItem(ADDONS_STORAGE_KEY);
    if (!raw) return DEFAULT_ADDONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ADDONS;
    return dedupeAndMergeAddons(parsed);
  } catch {
    return DEFAULT_ADDONS;
  }
}

export async function saveAddonsList(addons) {
  try {
    const clean = dedupeAndMergeAddons(addons);
    await AsyncStorage.setItem(ADDONS_STORAGE_KEY, JSON.stringify(clean));
    return clean;
  } catch {
    return addons;
  }
}

export async function fetchAddonManifest(url) {
  const cleanUrl = normalizeAddonUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(cleanUrl, { signal: controller.signal });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return {
      ok: true,
      name: data?.name || inferAddonName(cleanUrl),
      version: data?.version || '',
      types: Array.isArray(data?.types) ? data.types : [],
      catalogCount: Array.isArray(data?.catalogs) ? data.catalogs.length : 0,
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.name === 'AbortError' ? 'Tiempo agotado' : 'No se pudo verificar',
    };
  } finally {
    clearTimeout(timer);
  }
}
