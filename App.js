import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Switch,
  StatusBar,
  SafeAreaView,
  Platform,
  ActivityIndicator,
  Linking,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import KenjiLogo from './KenjiLogo';

const ADDONS_KEY = '@kenjitv_addons_v3';
const LIBRARY_KEY = '@kenjitv_library_v3';
const HISTORY_KEY = '@kenjitv_history_v3';
const REMOTE_CATALOG_KEY = '@kenjitv_remote_catalog_v3';

const CATALOG_TYPES = ['Todos', 'Pelicula', 'Serie', 'TV en Vivo'];
const ADDON_TYPES = ['Streams', 'Catalogo', 'Subtitulos', 'TV en Vivo'];

const INITIAL_ADDONS = [
  {
    id: 'cinemeta',
    name: 'Cinemeta Catalog',
    type: 'Catalogo',
    description: 'Catalogo oficial de peliculas y series con posters y metadatos.',
    url: 'https://v3-cinemeta.strem.io/manifest.json',
    enabled: true,
    version: '3.0.0',
    catalogs: [
      { type: 'movie', id: 'top' },
      { type: 'series', id: 'top' },
    ],
  },
  {
    id: 'torrentio',
    name: 'KenjiStream 4K',
    type: 'Streams',
    description: 'Resuelve enlaces de reproduccion desde addons compatibles.',
    url: 'https://torrentio.strem.fun/manifest.json',
    enabled: true,
    version: '2.4.0',
    catalogs: [],
  },
  {
    id: 'opensubs',
    name: 'OpenSubtitles Pro',
    type: 'Subtitulos',
    description: 'Subtitulos en espanol, ingles y otros idiomas.',
    url: 'https://opensubtitles-v3.strem.io/manifest.json',
    enabled: true,
    version: '3.1.0',
    catalogs: [],
  },
  {
    id: 'livetv',
    name: 'KenjiTV Live',
    type: 'TV en Vivo',
    description: 'Canales y senales en directo.',
    url: 'https://kenjilive.addon/manifest.json',
    enabled: false,
    version: '1.2.5',
    catalogs: [],
  },
];

const INITIAL_CATALOG = [
  {
    id: 'local-1',
    rawId: 'tt0816692',
    stremType: 'movie',
    sourceName: 'KenjiTV',
    title: 'Horizonte Neon',
    year: '2026',
    type: 'Pelicula',
    rating: '8.9',
    duration: '2h 14m',
    genre: 'Sci-Fi',
    color: '#172554',
    accent: '#e11d48',
    poster: 'https://images.metahub.space/poster/tt0816692/medium',
    backdrop: 'https://images.metahub.space/background/tt0816692/medium',
    description:
      'En una metropolis iluminada por neones, un piloto intercepta una senal orbital que altera el rumbo de la ciudad.',
    streams: [
      {
        id: 's1',
        addonId: 'torrentio',
        label: '4K HDR • Demo Directa',
        size: 'Sample',
        speed: 'Rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
      },
    ],
  },
  {
    id: 'local-2',
    rawId: 'tt0944947',
    stremType: 'series',
    sourceName: 'KenjiTV',
    title: 'Cronicas de Shibuya',
    year: '2025',
    type: 'Serie',
    rating: '9.2',
    duration: '12 ep.',
    genre: 'Anime',
    color: '#1e1b4b',
    accent: '#38bdf8',
    poster: 'https://images.metahub.space/poster/tt0944947/medium',
    backdrop: 'https://images.metahub.space/background/tt0944947/medium',
    description:
      'Dos desarrolladores descubren un nodo capaz de anticipar fallos en la red metropolitana.',
    streams: [
      {
        id: 's2',
        addonId: 'torrentio',
        label: '1080p • Demo Directa',
        size: 'Sample',
        speed: 'Muy rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      },
    ],
  },
  {
    id: 'local-3',
    rawId: 'tt15398776',
    stremType: 'movie',
    sourceName: 'KenjiTV',
    title: 'Ultima Frecuencia',
    year: '2026',
    type: 'Pelicula',
    rating: '8.4',
    duration: '1h 58m',
    genre: 'Accion',
    color: '#3f0d12',
    accent: '#f43f5e',
    poster: 'https://images.metahub.space/poster/tt15398776/medium',
    backdrop: 'https://images.metahub.space/background/tt15398776/medium',
    description:
      'Una ingeniera de radio responde a una baliza de emergencia desde una estacion polar.',
    streams: [
      {
        id: 's3',
        addonId: 'torrentio',
        label: 'HD • Demo Directa',
        size: 'Sample',
        speed: 'Rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
      },
    ],
  },
  {
    id: 'local-4',
    rawId: 'live-kenji',
    stremType: 'tv',
    sourceName: 'KenjiTV Live',
    title: 'Kenji News 24/7',
    year: 'LIVE',
    type: 'TV en Vivo',
    rating: '9.0',
    duration: 'Directo',
    genre: 'Noticias',
    color: '#0f172a',
    accent: '#a855f7',
    poster: null,
    backdrop: null,
    description: 'Senal continua de estrenos, tecnologia y cultura streaming.',
    streams: [
      {
        id: 's4',
        addonId: 'livetv',
        label: 'HLS 1080p • En Vivo',
        size: 'Live',
        speed: 'Baja latencia',
        url: null,
      },
    ],
  },
];

function getBaseUrl(manifestUrl = '') {
  return manifestUrl.trim().replace(/\/manifest\.json$/i, '').replace(/\/+$/, '');
}

function normalizePosterUrl(url, rawId) {
  if (typeof url === 'string' && /^https?:\/\//i.test(url.trim())) {
    return url.trim();
  }
  if (typeof rawId === 'string' && /^tt\d+$/i.test(rawId.trim())) {
    return `https://images.metahub.space/poster/${rawId.trim()}/medium`;
  }
  return null;
}

function detectAddonType(resources, fallbackType) {
  if (!Array.isArray(resources)) return fallbackType;
  const names = resources
    .map((r) => (typeof r === 'string' ? r : r && r.name ? r.name : ''))
    .map((s) => s.toLowerCase());
  if (names.includes('stream')) return 'Streams';
  if (names.includes('subtitles')) return 'Subtitulos';
  if (names.includes('catalog')) return 'Catalogo';
  return fallbackType;
}

function buildCatalogEndpoint(baseUrl, catalog) {
  const type = encodeURIComponent(catalog.type);
  const id = encodeURIComponent(catalog.id);
  const extra = Array.isArray(catalog.extra) ? catalog.extra : [];
  const requiredExtra = extra.filter((e) => e && e.isRequired);

  if (requiredExtra.some((e) => e.name !== 'skip')) {
    return null;
  }

  return `${baseUrl}/catalog/${type}/${id}.json`;
}

async function fetchJsonTimeout(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAddonCatalogItems(addon) {
  const baseUrl = getBaseUrl(addon.url);
  if (!baseUrl) return [];

  const manifest = await fetchJsonTimeout(addon.url, 5500);
  const catalogs =
    (Array.isArray(manifest?.catalogs) && manifest.catalogs.length > 0
      ? manifest.catalogs
      : addon.catalogs) || [];

  const results = [];
  const seen = new Set();

  for (const cat of catalogs.slice(0, 6)) {
    if (!cat?.type || !cat?.id) continue;
    const endpoint = buildCatalogEndpoint(baseUrl, cat);
    if (!endpoint) continue;

    const data = await fetchJsonTimeout(endpoint, 7000);
    const metas =
      (Array.isArray(data?.metas) && data.metas) ||
      (Array.isArray(data?.items) && data.items) ||
      [];

    for (let i = 0; i < Math.min(metas.length, 20); i += 1) {
      const m = metas[i];
      const rawId = String(m?.id || m?.imdb_id || `${cat.id}-${i}`);
      const uniqueId = `${addon.id}:${cat.type}:${rawId}`;
      if (seen.has(uniqueId)) continue;
      seen.add(uniqueId);

      const rawType = String(m?.type || cat.type || '').toLowerCase();
      const isSeries = rawType === 'series' || rawType === 'anime';
      const isLive = rawType === 'tv' || rawType === 'channel' || rawType === 'live';

      results.push({
        id: uniqueId,
        rawId,
        stremType: isLive ? 'tv' : isSeries ? 'series' : 'movie',
        sourceAddonId: addon.id,
        sourceName: manifest?.name || addon.name,
        title: m?.name || m?.title || 'Sin titulo',
        year: String(m?.releaseInfo || m?.year || '').slice(0, 4) || '2026',
        type: isLive ? 'TV en Vivo' : isSeries ? 'Serie' : 'Pelicula',
        rating: String(m?.imdbRating || m?.rating || '8.0'),
        duration: isLive ? 'Directo' : isSeries ? 'Serie' : 'Pelicula',
        genre: Array.isArray(m?.genres) && m.genres[0] ? m.genres[0] : addon.name,
        color: isSeries ? '#1e1b4b' : '#0f172a',
        accent: isSeries ? '#38bdf8' : '#e11d48',
        poster: normalizePosterUrl(m?.poster || m?.image, rawId),
        backdrop: normalizePosterUrl(m?.background || m?.backdrop, rawId),
        description: m?.description || `Catalogo de ${addon.name}.`,
        streams: [],
      });
    }
  }

  return results;
}

function PosterCard({ item, onPress, onToggleLib, inLib, compact = false }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(item.poster) && !imgFailed;

  return (
    <TouchableOpacity
      style={[
        compact ? styles.railCard : styles.gridCard,
        { borderColor: (item.accent || '#e11d48') + '44' },
      ]}
      activeOpacity={0.86}
      onPress={onPress}
    >
      <View style={[styles.posterBox, { backgroundColor: item.color || '#111827' }]}>
        {showImage ? (
          <Image
            source={{ uri: item.poster }}
            style={styles.fillImg}
            resizeMode="cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <View style={styles.posterPlaceholder}>
            <Ionicons name="tv-outline" size={28} color="#e2e8f0" />
            <Text style={styles.placeholderTitle} numberOfLines={2}>
              {item.title}
            </Text>
          </View>
        )}

        <View style={styles.ratingPill}>
          <Ionicons name="star" size={11} color="#facc15" />
          <Text style={styles.ratingText}>{item.rating}</Text>
        </View>

        {onToggleLib && (
          <TouchableOpacity style={styles.favBtn} onPress={onToggleLib}>
            <Ionicons
              name={inLib ? 'bookmark' : 'bookmark-outline'}
              size={15}
              color={inLib ? '#f43f5e' : '#fff'}
            />
          </TouchableOpacity>
        )}

        <View style={styles.sourcePill}>
          <Text style={styles.sourcePillText} numberOfLines={1}>
            {item.sourceName || item.type}
          </Text>
        </View>
      </View>

      <Text style={styles.cardTitle} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.cardMeta} numberOfLines={1}>
        {item.year} • {item.genre}
      </Text>
    </TouchableOpacity>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('inicio');
  const [addons, setAddons] = useState(INITIAL_ADDONS);
  const [libraryIds, setLibraryIds] = useState(['local-1', 'local-2']);
  const [history, setHistory] = useState([]);
  const [remoteCatalog, setRemoteCatalog] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const [selectedType, setSelectedType] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [resolvedStreams, setResolvedStreams] = useState([]);
  const [isLoadingStreams, setIsLoadingStreams] = useState(false);
  const [playerStream, setPlayerStream] = useState(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0.25);
  const [toast, setToast] = useState(null);
  const [heroFailed, setHeroFailed] = useState(false);

  const [addonUrl, setAddonUrl] = useState('');
  const [addonName, setAddonName] = useState('');
  const [addonType, setAddonType] = useState('Catalogo');
  const [isInstalling, setIsInstalling] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [urlSuccess, setUrlSuccess] = useState('');

  useEffect(() => {
    const hydrate = async () => {
      try {
        const [a, l, h, r] = await Promise.all([
          AsyncStorage.getItem(ADDONS_KEY),
          AsyncStorage.getItem(LIBRARY_KEY),
          AsyncStorage.getItem(HISTORY_KEY),
          AsyncStorage.getItem(REMOTE_CATALOG_KEY),
        ]);
        if (a) {
          const parsed = JSON.parse(a);
          if (Array.isArray(parsed) && parsed.length > 0) setAddons(parsed);
        }
        if (l) {
          const parsed = JSON.parse(l);
          if (Array.isArray(parsed)) setLibraryIds(parsed);
        }
        if (h) {
          const parsed = JSON.parse(h);
          if (Array.isArray(parsed)) setHistory(parsed);
        }
        if (r) {
          const parsed = JSON.parse(r);
          if (Array.isArray(parsed)) setRemoteCatalog(parsed);
        }
      } catch {
        // Mantiene estado inicial
      } finally {
        setIsLoaded(true);
      }
    };
    hydrate();
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(ADDONS_KEY, JSON.stringify(addons)).catch(() => {});
  }, [addons, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(libraryIds)).catch(() => {});
  }, [libraryIds, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history)).catch(() => {});
  }, [history, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(REMOTE_CATALOG_KEY, JSON.stringify(remoteCatalog)).catch(() => {});
  }, [remoteCatalog, isLoaded]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const activeAddonSignature = useMemo(
    () =>
      addons
        .filter((a) => a.enabled)
        .map((a) => `${a.id}:${a.url}`)
        .join('|'),
    [addons]
  );

  const activeAddonsCount = useMemo(
    () => addons.filter((a) => a.enabled).length,
    [addons]
  );

  const syncCatalogAddons = useCallback(
    async (silent = false) => {
      const enabledAddons = addons.filter((a) => a.enabled);
      if (enabledAddons.length === 0) {
        setRemoteCatalog([]);
        if (!silent) showToast('Activa un addon para cargar catalogo');
        return;
      }

      setIsSyncing(true);
      const perAddon = await Promise.all(
        enabledAddons.map((addon) => fetchAddonCatalogItems(addon))
      );
      const merged = perAddon.flat();
      setIsSyncing(false);

      if (merged.length > 0) {
        setRemoteCatalog(merged);
        if (!silent) showToast(`${merged.length} titulos sincronizados`);
      } else {
        setRemoteCatalog([]);
        if (!silent) showToast('Sin titulos en los addons activos');
      }
    },
    [addons, showToast]
  );

  useEffect(() => {
    if (!isLoaded) return;
    syncCatalogAddons(true);
  }, [isLoaded, activeAddonSignature, syncCatalogAddons]);

  const loadStreamsForItem = useCallback(
    async (item) => {
      if (!item) return;
      setIsLoadingStreams(true);
      const baseStreams = Array.isArray(item.streams) ? [...item.streams] : [];
      const streamAddons = addons.filter((a) => a.enabled && a.type === 'Streams');
      const fetched = [];

      if (item.rawId && item.stremType && streamAddons.length > 0) {
        await Promise.all(
          streamAddons.map(async (addon) => {
            const base = getBaseUrl(addon.url);
            const url = `${base}/stream/${encodeURIComponent(item.stremType)}/${encodeURIComponent(item.rawId)}.json`;
            const data = await fetchJsonTimeout(url, 5500);
            const list = Array.isArray(data?.streams) ? data.streams : [];
            list.slice(0, 8).forEach((s, i) => {
              const directUrl =
                s.url ||
                (s.infoHash ? `magnet:?xt=urn:btih:${s.infoHash}` : null);
              fetched.push({
                id: `rem-${addon.id}-${i}`,
                addonId: addon.id,
                label: s.title || s.name || `${addon.name} Stream`,
                size: s.behaviorHints?.videoSize
                  ? `${(s.behaviorHints.videoSize / 1e9).toFixed(1)} GB`
                  : 'Addon',
                speed: addon.name,
                url: directUrl,
              });
            });
          })
        );
      }

      setResolvedStreams([...fetched, ...baseStreams]);
      setIsLoadingStreams(false);
    },
    [addons]
  );

  const openItemModal = (item) => {
    setSelectedItem(item);
    setPlayerStream(null);
    loadStreamsForItem(item);
  };

  const combinedCatalog = useMemo(() => {
    const enabledIds = new Set(addons.filter((a) => a.enabled).map((a) => a.id));
    const map = new Map();
    remoteCatalog.forEach((item) => {
      if (!item?.id || map.has(item.id)) return;
      if (item.sourceAddonId && !enabledIds.has(item.sourceAddonId)) return;
      map.set(item.id, item);
    });
    INITIAL_CATALOG.forEach((item) => {
      if (!map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  }, [remoteCatalog, addons]);

  const moviesList = useMemo(
    () => combinedCatalog.filter((i) => i.type === 'Pelicula'),
    [combinedCatalog]
  );
  const seriesList = useMemo(
    () => combinedCatalog.filter((i) => i.type === 'Serie'),
    [combinedCatalog]
  );
  const liveList = useMemo(
    () => combinedCatalog.filter((i) => i.type === 'TV en Vivo'),
    [combinedCatalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedCatalog.filter((item) => {
      const okType = selectedType === 'Todos' || item.type === selectedType;
      const okQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.genre.toLowerCase().includes(q) ||
        (item.sourceName || '').toLowerCase().includes(q);
      return okType && okQuery;
    });
  }, [combinedCatalog, searchQuery, selectedType]);

  const libraryItems = combinedCatalog.filter((i) => libraryIds.includes(i.id));

  const toggleAddon = (id) => {
    setAddons((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  };

  const removeAddon = (id) => {
    setAddons((prev) => prev.filter((a) => a.id !== id));
    showToast('Addon eliminado');
  };

  const resetAddons = () => {
    setAddons(INITIAL_ADDONS);
    showToast('Addons restaurados');
  };

  const clearCache = async () => {
    setRemoteCatalog([]);
    setHistory([]);
    await Promise.all([
      AsyncStorage.removeItem(REMOTE_CATALOG_KEY),
      AsyncStorage.removeItem(HISTORY_KEY),
    ]).catch(() => {});
    showToast('Cache limpiada');
  };

  const toggleLibrary = (id) => {
    setLibraryIds((prev) => {
      const exists = prev.includes(id);
      showToast(exists ? 'Quitado de Biblioteca' : 'Guardado en Biblioteca');
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const recordHistory = (item, stream, nextProgress = 0.25) => {
    if (!item) return;
    setHistory((prev) => {
      const rest = prev.filter((h) => h.id !== item.id);
      return [
        {
          id: item.id,
          title: item.title,
          poster: item.poster,
          color: item.color,
          streamLabel: stream?.label || 'Stream',
          progress: nextProgress,
        },
        ...rest,
      ].slice(0, 10);
    });
  };

  const handleInstallAddon = async () => {
    setUrlError('');
    setUrlSuccess('');
    const trimmed = addonUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      setUrlError('Usa una URL valida con http:// o https://');
      return;
    }
    if (addons.some((a) => a.url.toLowerCase() === trimmed.toLowerCase())) {
      setUrlError('Ese addon ya esta instalado.');
      return;
    }

    setIsInstalling(true);
    const manifest = await fetchJsonTimeout(trimmed, 6000);
    setIsInstalling(false);

    const hostName = trimmed.replace(/^https?:\/\//i, '').split('/')[0];
    const newAddon = {
      id: manifest?.id || `addon-${Date.now()}`,
      name: addonName.trim() || manifest?.name || hostName,
      type: detectAddonType(manifest?.resources, addonType),
      description: manifest?.description || 'Addon instalado manualmente.',
      url: trimmed,
      enabled: true,
      version: manifest?.version || '1.0.0',
      catalogs: Array.isArray(manifest?.catalogs) ? manifest.catalogs : [],
    };

    setAddons((prev) => [newAddon, ...prev]);
    setAddonUrl('');
    setAddonName('');
    setUrlSuccess(`Instalado: ${newAddon.name}`);
    showToast(`Addon ${newAddon.name} listo`);
  };

  const openStreamUrl = async (stream) => {
    if (!stream?.url) {
      showToast('Stream sin enlace directo');
      return;
    }
    try {
      await Linking.openURL(stream.url);
    } catch {
      showToast('No se pudo abrir el enlace');
    }
  };

  const featured = combinedCatalog[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#05060b" />

      <View style={styles.header}>
        <KenjiLogo small />
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.syncBtn}
            onPress={() => syncCatalogAddons(false)}
            disabled={isSyncing}
          >
            {isSyncing ? (
              <ActivityIndicator size="small" color="#38bdf8" />
            ) : (
              <Ionicons name="sync" size={14} color="#38bdf8" />
            )}
            <Text style={styles.syncText}>Sync</Text>
          </TouchableOpacity>
          <View style={styles.badge}>
            <View style={styles.dot} />
            <Text style={styles.badgeText}>{activeAddonsCount}</Text>
          </View>
        </View>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {activeTab === 'inicio' && (
          <View>
            <View style={styles.searchBar}>
              <Ionicons name="search" size={18} color="#94a3b8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar peliculas, series o addon..."
                placeholderTextColor="#64748b"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color="#64748b" />
                </TouchableOpacity>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
              {CATALOG_TYPES.map((type) => {
                const active = selectedType === type;
                return (
                  <TouchableOpacity
                    key={type}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSelectedType(type)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{type}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {!searchQuery && selectedType === 'Todos' && featured && (
              <TouchableOpacity
                style={styles.hero}
                activeOpacity={0.92}
                onPress={() => openItemModal(featured)}
              >
                {featured.backdrop && !heroFailed ? (
                  <Image
                    source={{ uri: featured.backdrop }}
                    style={styles.fillImg}
                    resizeMode="cover"
                    onError={() => setHeroFailed(true)}
                  />
                ) : null}
                <View style={styles.heroScrim} />
                <View style={styles.heroContent}>
                  <View style={styles.heroPill}>
                    <Text style={styles.heroPillText}>DESTACADO • {featured.sourceName}</Text>
                  </View>
                  <Text style={styles.heroTitle}>{featured.title}</Text>
                  <Text style={styles.heroMeta}>
                    {featured.year} • {featured.genre} • ★ {featured.rating}
                  </Text>
                  <Text style={styles.heroDesc} numberOfLines={2}>
                    {featured.description}
                  </Text>
                  <View style={styles.heroBtnRow}>
                    <View style={styles.primaryCta}>
                      <Ionicons name="play" size={15} color="#fff" />
                      <Text style={styles.primaryCtaText}>Ver streams</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.secondaryCta}
                      onPress={() => toggleLibrary(featured.id)}
                    >
                      <Ionicons
                        name={libraryIds.includes(featured.id) ? 'bookmark' : 'bookmark-outline'}
                        size={15}
                        color="#fff"
                      />
                      <Text style={styles.secondaryCtaText}>Lista</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            )}

            {history.length > 0 && !searchQuery && selectedType === 'Todos' && (
              <View style={styles.railSection}>
                <Text style={styles.railTitle}>Continuar viendo</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {history.map((h) => (
                    <TouchableOpacity
                      key={h.id}
                      style={styles.historyCard}
                      onPress={() => {
                        const found = combinedCatalog.find((c) => c.id === h.id);
                        if (found) openItemModal(found);
                      }}
                    >
                      <View style={[styles.historyThumb, { backgroundColor: h.color || '#1e293b' }]}>
                        {h.poster ? (
                          <Image source={{ uri: h.poster }} style={styles.fillImg} resizeMode="cover" />
                        ) : null}
                        <View style={styles.historyOverlay}>
                          <Ionicons name="play-circle" size={26} color="#fff" />
                        </View>
                      </View>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {h.title}
                      </Text>
                      <View style={styles.bar}>
                        <View style={[styles.barFill, { width: `${Math.round((h.progress || 0.25) * 100)}%` }]} />
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {!searchQuery && selectedType === 'Todos' ? (
              <>
                <View style={styles.railSection}>
                  <Text style={styles.railTitle}>Peliculas ({moviesList.length})</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {moviesList.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        compact
                        inLib={libraryIds.includes(item.id)}
                        onPress={() => openItemModal(item)}
                        onToggleLib={() => toggleLibrary(item.id)}
                      />
                    ))}
                  </ScrollView>
                </View>

                <View style={styles.railSection}>
                  <Text style={styles.railTitle}>Series & Anime ({seriesList.length})</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {seriesList.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        compact
                        inLib={libraryIds.includes(item.id)}
                        onPress={() => openItemModal(item)}
                        onToggleLib={() => toggleLibrary(item.id)}
                      />
                    ))}
                  </ScrollView>
                </View>

                <View style={styles.railSection}>
                  <Text style={styles.railTitle}>TV en Vivo ({liveList.length})</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {liveList.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        compact
                        inLib={libraryIds.includes(item.id)}
                        onPress={() => openItemModal(item)}
                        onToggleLib={() => toggleLibrary(item.id)}
                      />
                    ))}
                  </ScrollView>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.railTitle}>
                  {searchQuery ? 'Resultados' : selectedType} ({filteredCatalog.length})
                </Text>
                <View style={styles.grid}>
                  {filteredCatalog.map((item) => (
                    <PosterCard
                      key={item.id}
                      item={item}
                      inLib={libraryIds.includes(item.id)}
                      onPress={() => openItemModal(item)}
                      onToggleLib={() => toggleLibrary(item.id)}
                    />
                  ))}
                </View>
              </>
            )}
          </View>
        )}

        {activeTab === 'addons' && (
          <View>
            <View style={styles.rowBetween}>
              <Text style={styles.railTitle}>Addons ({addons.length})</Text>
              <View style={{ flexDirection: 'row' }}>
                <TouchableOpacity style={styles.ghostBtn} onPress={() => syncCatalogAddons(false)}>
                  <Text style={styles.ghostBtnText}>Actualizar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.ghostBtn} onPress={() => setActiveTab('ajustes')}>
                  <Text style={styles.ghostBtnText}>+ URL</Text>
                </TouchableOpacity>
              </View>
            </View>

            {addons.map((addon) => (
              <View key={addon.id} style={styles.addonCard}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <View style={styles.addonTop}>
                    <Text style={styles.addonName}>{addon.name}</Text>
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>{addon.type}</Text>
                    </View>
                  </View>
                  <Text style={styles.addonDesc}>{addon.description}</Text>
                  <Text style={styles.addonUrl} numberOfLines={1}>
                    {addon.url}
                  </Text>
                </View>
                <View style={styles.addonRight}>
                  <Switch
                    value={addon.enabled}
                    onValueChange={() => toggleAddon(addon.id)}
                    trackColor={{ false: '#1e293b', true: '#e11d48' }}
                    thumbColor="#fff"
                  />
                  <TouchableOpacity onPress={() => removeAddon(addon.id)} style={{ marginTop: 8 }}>
                    <Ionicons name="trash-outline" size={18} color="#94a3b8" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {activeTab === 'biblioteca' && (
          <View>
            <Text style={styles.railTitle}>Mi Biblioteca ({libraryItems.length})</Text>
            {libraryItems.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="bookmark-outline" size={36} color="#64748b" />
                <Text style={styles.emptyText}>Guarda titulos para verlos aqui.</Text>
              </View>
            ) : (
              libraryItems.map((item) => (
                <TouchableOpacity key={item.id} style={styles.libRow} onPress={() => openItemModal(item)}>
                  <View style={[styles.libThumb, { backgroundColor: item.color || '#1e293b' }]}>
                    {item.poster ? (
                      <Image source={{ uri: item.poster }} style={styles.fillImg} resizeMode="cover" />
                    ) : (
                      <Ionicons name="film" size={20} color="#fff" />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.cardMeta}>
                      {item.type} • {item.sourceName}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => toggleLibrary(item.id)}>
                    <Ionicons name="bookmark" size={20} color="#f43f5e" />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {activeTab === 'ajustes' && (
          <View>
            <View style={styles.panel}>
              <KenjiLogo />
              <Text style={styles.panelSub}>
                KenjiTV 1.5.1 • {remoteCatalog.length} remotos • {activeAddonsCount} activos
              </Text>
              <View style={styles.rowWrap}>
                <TouchableOpacity style={styles.actionChip} onPress={resetAddons}>
                  <Ionicons name="refresh" size={14} color="#e2e8f0" />
                  <Text style={styles.actionChipText}>Restaurar addons</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionChip} onPress={clearCache}>
                  <Ionicons name="trash-bin-outline" size={14} color="#fda4af" />
                  <Text style={[styles.actionChipText, { color: '#fda4af' }]}>Limpiar cache</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Instalar Addon por manifest.json</Text>
              <TextInput
                style={styles.input}
                placeholder="https://ejemplo.com/manifest.json"
                placeholderTextColor="#64748b"
                value={addonUrl}
                onChangeText={setAddonUrl}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TextInput
                style={[styles.input, { marginTop: 8 }]}
                placeholder="Nombre opcional"
                placeholderTextColor="#64748b"
                value={addonName}
                onChangeText={setAddonName}
              />
              <View style={styles.rowWrap}>
                {ADDON_TYPES.map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.chip, addonType === t && styles.chipActive]}
                    onPress={() => setAddonType(t)}
                  >
                    <Text style={[styles.chipText, addonType === t && styles.chipTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {urlError ? <Text style={styles.errorText}>{urlError}</Text> : null}
              {urlSuccess ? <Text style={styles.okText}>{urlSuccess}</Text> : null}
              <TouchableOpacity style={styles.submitBtn} onPress={handleInstallAddon} disabled={isInstalling}>
                {isInstalling ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="download-outline" size={17} color="#fff" />
                )}
                <Text style={styles.submitBtnText}>
                  {isInstalling ? 'Verificando...' : 'Instalar Addon'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {toast ? (
        <View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={15} color="#4ade80" />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      <View style={styles.tabBar}>
        {[
          { id: 'inicio', label: 'Inicio', icon: 'home' },
          { id: 'addons', label: 'Addons', icon: 'extension-puzzle' },
          { id: 'biblioteca', label: 'Lista', icon: 'bookmark' },
          { id: 'ajustes', label: 'Ajustes', icon: 'settings' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity key={tab.id} style={styles.tabItem} onPress={() => setActiveTab(tab.id)}>
              <Ionicons
                name={active ? tab.icon : `${tab.icon}-outline`}
                size={22}
                color={active ? '#f43f5e' : '#64748b'}
              />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Modal
        visible={!!selectedItem && !playerStream}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalBg}>
          <View style={styles.sheet}>
            {selectedItem && (
              <>
                <View style={styles.sheetTop}>
                  <View style={[styles.sheetPoster, { backgroundColor: selectedItem.color || '#1e293b' }]}>
                    {selectedItem.poster ? (
                      <Image source={{ uri: selectedItem.poster }} style={styles.fillImg} resizeMode="cover" />
                    ) : null}
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.sheetTitle} numberOfLines={2}>
                        {selectedItem.title}
                      </Text>
                      <TouchableOpacity onPress={() => setSelectedItem(null)}>
                        <Ionicons name="close" size={24} color="#94a3b8" />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.cardMeta}>
                      {selectedItem.year} • {selectedItem.type} • {selectedItem.sourceName}
                    </Text>
                    <Text style={styles.sheetDesc} numberOfLines={4}>
                      {selectedItem.description}
                    </Text>
                  </View>
                </View>

                <Text style={styles.sheetLabel}>
                  {isLoadingStreams ? 'Buscando streams en addons...' : `Streams (${resolvedStreams.length})`}
                </Text>

                {isLoadingStreams ? (
                  <ActivityIndicator color="#f43f5e" style={{ marginVertical: 16 }} />
                ) : resolvedStreams.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>
                      No llegaron streams para este titulo. Verifica tu addon en la pestana Addons.
                    </Text>
                  </View>
                ) : (
                  <ScrollView style={{ maxHeight: 240 }}>
                    {resolvedStreams.map((s) => (
                      <View key={s.id} style={styles.streamRow}>
                        <TouchableOpacity
                          style={{ flex: 1 }}
                          onPress={() => {
                            setPlayerStream(s);
                            setIsPlaying(true);
                            recordHistory(selectedItem, s, 0.25);
                          }}
                        >
                          <Text style={styles.streamTitle} numberOfLines={2}>
                            {s.label}
                          </Text>
                          <Text style={styles.cardMeta}>
                            {s.size} • {s.speed}
                          </Text>
                        </TouchableOpacity>
                        {s.url ? (
                          <TouchableOpacity style={styles.extIcon} onPress={() => openStreamUrl(s)}>
                            <Ionicons name="open-outline" size={18} color="#38bdf8" />
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          onPress={() => {
                            setPlayerStream(s);
                            setIsPlaying(true);
                            recordHistory(selectedItem, s, 0.25);
                          }}
                        >
                          <Ionicons name="play-circle" size={28} color="#f43f5e" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!playerStream}
        animationType="fade"
        transparent={false}
        onRequestClose={() => setPlayerStream(null)}
      >
        <SafeAreaView style={styles.player}>
          <View style={styles.playerHead}>
            <TouchableOpacity onPress={() => setPlayerStream(null)}>
              <Ionicons name="arrow-back" size={26} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.playerTitle} numberOfLines={1}>
              {selectedItem?.title}
            </Text>
            <KenjiLogo small />
          </View>

          <View style={styles.playerMid}>
            <TouchableOpacity style={styles.playCircle} onPress={() => setIsPlaying((p) => !p)}>
              <Ionicons name={isPlaying ? 'pause' : 'play'} size={40} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.playerSub} numberOfLines={2}>
              {playerStream?.label}
            </Text>
            {playerStream?.url ? (
              <TouchableOpacity style={styles.extBtn} onPress={() => openStreamUrl(playerStream)}>
                <Ionicons name="open-outline" size={16} color="#fff" />
                <Text style={styles.primaryCtaText}>Abrir en reproductor / app</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.playerFoot}>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.round(progress * 100)}%` }]} />
            </View>
            <View style={styles.rowBetween}>
              <TouchableOpacity
                onPress={() => {
                  const next = Math.max(0.05, progress - 0.15);
                  setProgress(next);
                  recordHistory(selectedItem, playerStream, next);
                }}
              >
                <Text style={styles.cardMeta}>-15%</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  const next = Math.min(1, progress + 0.15);
                  setProgress(next);
                  recordHistory(selectedItem, playerStream, next);
                }}
              >
                <Text style={styles.cardMeta}>+15%</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#05060b',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 8 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#090c16',
    borderBottomWidth: 1,
    borderBottomColor: '#192138',
  },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#082f49',
    borderWidth: 1,
    borderColor: '#38bdf866',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginRight: 8,
  },
  syncText: { color: '#7dd3fc', fontSize: 12, fontWeight: '700', marginLeft: 4 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1f2937',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#22c55e', marginRight: 5 },
  badgeText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 32 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0e1424',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  searchInput: { flex: 1, color: '#f8fafc', marginLeft: 8, fontSize: 14 },
  chipsScroll: { marginBottom: 14, minHeight: 36 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#0e1424',
    borderWidth: 1,
    borderColor: '#1e293b',
    marginRight: 8,
  },
  chipActive: { backgroundColor: '#e11d48', borderColor: '#e11d48' },
  chipText: { color: '#94a3b8', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#fff' },
  hero: {
    height: 230,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#e11d4866',
    marginBottom: 20,
    justifyContent: 'flex-end',
  },
  fillImg: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  heroScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(5,6,11,0.72)' },
  heroContent: { padding: 16 },
  heroPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#e11d48',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 7,
  },
  heroPillText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  heroMeta: { color: '#cbd5e1', fontSize: 12, marginTop: 2, marginBottom: 6 },
  heroDesc: { color: '#e2e8f0', fontSize: 12, lineHeight: 17, marginBottom: 12 },
  heroBtnRow: { flexDirection: 'row', alignItems: 'center' },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e11d48',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginRight: 8,
  },
  primaryCtaText: { color: '#fff', fontWeight: '700', fontSize: 13, marginLeft: 6 },
  secondaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  secondaryCtaText: { color: '#fff', fontWeight: '700', fontSize: 13, marginLeft: 5 },
  railSection: { marginBottom: 18 },
  railTitle: { color: '#f8fafc', fontSize: 17, fontWeight: '700', marginBottom: 10 },
  railCard: {
    width: 134,
    backgroundColor: '#0c111e',
    borderRadius: 14,
    padding: 6,
    marginRight: 10,
    borderWidth: 1,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridCard: {
    width: '48.5%',
    backgroundColor: '#0c111e',
    borderRadius: 14,
    padding: 6,
    marginBottom: 14,
    borderWidth: 1,
  },
  posterBox: { height: 182, borderRadius: 10, overflow: 'hidden', marginBottom: 7 },
  posterPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  placeholderTitle: { color: '#f8fafc', fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  ratingPill: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: { color: '#facc15', fontSize: 11, fontWeight: '700', marginLeft: 3 },
  favBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.75)',
    padding: 5,
    borderRadius: 8,
  },
  sourcePill: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    right: 6,
    backgroundColor: 'rgba(5,6,11,0.82)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sourcePillText: { color: '#bae6fd', fontSize: 10, fontWeight: '700' },
  cardTitle: { color: '#f1f5f9', fontSize: 13, fontWeight: '700' },
  cardMeta: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  historyCard: {
    width: 150,
    backgroundColor: '#0c111e',
    borderRadius: 12,
    padding: 6,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  historyThumb: { height: 84, borderRadius: 8, overflow: 'hidden', marginBottom: 6 },
  historyOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: { height: 4, backgroundColor: '#1e293b', borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  barFill: { height: 4, backgroundColor: '#e11d48' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  ghostBtn: {
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginLeft: 6,
  },
  ghostBtnText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  addonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0c111e',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 14,
    marginBottom: 10,
  },
  addonTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  addonName: { color: '#f8fafc', fontSize: 15, fontWeight: '700', marginRight: 8 },
  tag: { backgroundColor: '#172554', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  tagText: { color: '#7dd3fc', fontSize: 10, fontWeight: '700' },
  addonDesc: { color: '#94a3b8', fontSize: 12, lineHeight: 17 },
  addonUrl: { color: '#64748b', fontSize: 11, marginTop: 4 },
  addonRight: { alignItems: 'center' },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#0c111e',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 24,
  },
  emptyText: { color: '#94a3b8', fontSize: 13, textAlign: 'center', marginTop: 8 },
  libRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0c111e',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 10,
    marginBottom: 10,
  },
  libThumb: { width: 52, height: 74, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  panel: {
    backgroundColor: '#0c111e',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 16,
    marginBottom: 14,
  },
  panelTitle: { color: '#f8fafc', fontSize: 16, fontWeight: '700', marginBottom: 10 },
  panelSub: { color: '#94a3b8', fontSize: 12, marginTop: 8 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 6,
  },
  actionChipText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700', marginLeft: 6 },
  input: {
    backgroundColor: '#05060b',
    color: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  errorText: { color: '#fda4af', fontSize: 12, marginTop: 8 },
  okText: { color: '#4ade80', fontSize: 12, marginTop: 8 },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e11d48',
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 12,
  },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 14, marginLeft: 8 },
  toast: {
    position: 'absolute',
    bottom: 70,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  toastText: { color: '#f8fafc', fontSize: 12, fontWeight: '700', marginLeft: 6 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#090c16',
    borderTopWidth: 1,
    borderTopColor: '#192138',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabLabel: { color: '#64748b', fontSize: 11, marginTop: 2 },
  tabLabelActive: { color: '#f43f5e', fontWeight: '700' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#0c111e',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: '#1e293b',
    padding: 18,
  },
  sheetTop: { flexDirection: 'row', marginBottom: 12 },
  sheetPoster: { width: 82, height: 122, borderRadius: 10, overflow: 'hidden' },
  sheetTitle: { color: '#fff', fontSize: 18, fontWeight: '800', flex: 1, marginRight: 8 },
  sheetDesc: { color: '#cbd5e1', fontSize: 12, lineHeight: 17, marginTop: 6 },
  sheetLabel: { color: '#e2e8f0', fontSize: 13, fontWeight: '700', marginBottom: 8 },
  streamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#05060b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 12,
    marginBottom: 8,
  },
  streamTitle: { color: '#f8fafc', fontSize: 13, fontWeight: '700' },
  extIcon: { paddingHorizontal: 10 },
  player: { flex: 1, backgroundColor: '#000', justifyContent: 'space-between' },
  playerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  playerTitle: { color: '#fff', fontSize: 16, fontWeight: '700', flex: 1, marginHorizontal: 12 },
  playerMid: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  playCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#e11d48',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  playerSub: { color: '#e2e8f0', fontSize: 13, textAlign: 'center' },
  extBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284c7',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 16,
  },
  playerFoot: { padding: 20 },
});
