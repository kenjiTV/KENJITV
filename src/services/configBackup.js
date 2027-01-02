import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  addonsV22: '@kenjitv_addons_v22',
  addonsV20: '@kenjitv_addons_v20',
  m3uV22: '@kenjitv_m3u_urls_v22',
  m3uV20: '@kenjitv_m3u_urls_v18',
  libraryV22: '@kenjitv_library_v22',
  libraryV20: '@kenjitv_library_v20',
  historyV22: '@kenjitv_history_v22',
  historyV20: '@kenjitv_history_v20',
  bridgeUrl: '@kenjitv_bridge_url_v12',
  remoteCatalogV22: '@kenjitv_remote_catalog_v22',
  remoteCatalogV20: '@kenjitv_remote_catalog_v20',
  lastSync: '@kenjitv_last_sync_v11',
  deviceMode: '@kenjitv_device_mode_v1',
  lowEndMode: '@kenjitv_low_end_mode_v1',
};

export async function readWithLegacyFallback(newKey, legacyKey, fallbackValue) {
  try {
    const rawNew = await AsyncStorage.getItem(newKey);
    if (rawNew !== null) return JSON.parse(rawNew);
    if (legacyKey) {
      const rawLegacy = await AsyncStorage.getItem(legacyKey);
      if (rawLegacy !== null) {
        const parsed = JSON.parse(rawLegacy);
        await AsyncStorage.setItem(newKey, JSON.stringify(parsed)).catch(() => {});
        return parsed;
      }
    }
  } catch {}
  return fallbackValue;
}

export function buildBackupPayload({ addons, m3uPlaylists, bridgeUrl, libraryIds, history, deviceMode, lowEndMode }) {
  return JSON.stringify(
    {
      app: 'KenjiTV',
      schema: 1,
      exportedAt: new Date().toISOString(),
      bridgeUrl: String(bridgeUrl || ''),
      deviceMode: deviceMode || 'phone',
      lowEndMode: Boolean(lowEndMode),
      addons: Array.isArray(addons) ? addons : [],
      m3uPlaylists: Array.isArray(m3uPlaylists) ? m3uPlaylists : [],
      libraryIds: Array.isArray(libraryIds) ? libraryIds : [],
      history: Array.isArray(history) ? history : [],
    },
    null,
    2
  );
}

export function parseBackupPayload(rawText) {
  const parsed = JSON.parse(String(rawText || '').trim());
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON inválido');
  }
  return {
    bridgeUrl: typeof parsed.bridgeUrl === 'string' ? parsed.bridgeUrl : '',
    deviceMode: parsed.deviceMode === 'tv' ? 'tv' : parsed.deviceMode === 'phone' ? 'phone' : null,
    lowEndMode: Boolean(parsed.lowEndMode),
    addons: Array.isArray(parsed.addons) ? parsed.addons : null,
    m3uPlaylists: Array.isArray(parsed.m3uPlaylists) ? parsed.m3uPlaylists : null,
    libraryIds: Array.isArray(parsed.libraryIds) ? parsed.libraryIds : null,
    history: Array.isArray(parsed.history) ? parsed.history : null,
  };
}

export async function probeEndpointHealth(url, timeoutMs = 4500) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: '*/*' },
    });
    const ms = Date.now() - started;
    if (!res.ok) return { ok: false, label: `HTTP ${res.status} (${ms}ms)` };
    return { ok: true, label: `OK ${ms}ms` };
  } catch {
    return { ok: false, label: 'Sin respuesta' };
  } finally {
    clearTimeout(timer);
  }
}
