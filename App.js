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

const ADDONS_KEY = '@kenjitv_addons_v1';
const LIBRARY_KEY = '@kenjitv_library_v1';
const HISTORY_KEY = '@kenjitv_history_v1';
const REMOTE_CATALOG_KEY = '@kenjitv_remote_catalog_v1';

const CATALOG_TYPES = ['Todos', 'Pelicula', 'Serie', 'TV en Vivo'];
const ADDON_TYPES = ['Streams', 'Catalogo', 'Subtitulos', 'TV en Vivo'];

const INITIAL_ADDONS = [
  {
    id: 'torrentio',
    name: 'KenjiStream 4K',
    type: 'Streams',
    description: 'Enlaces HD y 4K ultrarrapidos desde servidores comunitarios.',
    url: 'https://kenjistream.addon/manifest.json',
    enabled: true,
    version: '2.4.0',
    catalogs: [],
  },
  {
    id: 'cinemeta',
    name: 'CineCatalog ES',
    type: 'Catalogo',
    description: 'Metadatos, sinopsis y posters actualizados.',
    url: 'https://v3-cinemeta.strem.io/manifest.json',
    enabled: true,
    version: '1.8.2',
    catalogs: [
      { type: 'movie', id: 'top' },
      { type: 'series', id: 'top' },
    ],
  },
  {
    id: 'opensubs',
    name: 'OpenSubtitles Pro',
    type: 'Subtitulos',
    description: 'Subtitulos sincronizados en espanol, ingles y japones.',
    url: 'https://opensubs.addon/manifest.json',
    enabled: true,
    version: '3.1.0',
    catalogs: [],
  },
  {
    id: 'livetv',
    name: 'KenjiTV Live',
    type: 'TV en Vivo',
    description: 'Canales de noticias, deportes y entretenimiento en directo.',
    url: 'https://kenjilive.addon/manifest.json',
    enabled: false,
    version: '1.2.5',
    catalogs: [],
  },
];

const INITIAL_CATALOG = [
  {
    id: '1',
    title: 'Horizonte Neon',
    year: '2026',
    type: 'Pelicula',
    rating: '8.9',
    duration: '2h 14m',
    genre: 'Sci-Fi',
    color: '#1e1b4b',
    accent: '#ef4444',
    poster: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=600&q=80',
    backdrop: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1000&q=80',
    description:
      'En una metropolis sumergida en luces de neon, un piloto descubre una senal oculta en la red de satelites.',
    streams: [
      {
        id: 's1',
        addonId: 'torrentio',
        label: '4K HDR • Latino / Original',
        size: '6.4 GB',
        speed: 'Rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
      },
      {
        id: 's2',
        addonId: 'torrentio',
        label: '1080p Full HD • Sub Espanol',
        size: '2.1 GB',
        speed: 'Muy rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      },
    ],
  },
  {
    id: '2',
    title: 'Cronicas de Shibuya',
    year: '2025',
    type: 'Serie',
    rating: '9.2',
    duration: '12 episodios',
    genre: 'Anime',
    color: '#312e81',
    accent: '#3b82f6',
    poster: 'https://images.unsplash.com/photo-1542204165-65bf26472b9b?auto=format&fit=crop&w=600&q=80',
    backdrop: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1000&q=80',
    description:
      'Dos jovenes programadores crean una app capaz de predecir el futuro de la ciudad durante 24 horas.',
    streams: [
      {
        id: 's3',
        addonId: 'torrentio',
        label: '1080p WEB-DL • Audio Dual',
        size: '1.1 GB',
        speed: 'Muy rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
      },
      { id: 's4', addonId: 'opensubs', label: 'Subtitulos ES-LA incluidos', size: 'Auto', speed: 'Instantaneo' },
    ],
  },
  {
    id: '3',
    title: 'Ultima Frecuencia',
    year: '2026',
    type: 'Pelicula',
    rating: '8.4',
    duration: '1h 58m',
    genre: 'Accion',
    color: '#450a0a',
    accent: '#ef4444',
    poster: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=600&q=80',
    backdrop: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1000&q=80',
    description:
      'Una ingeniera de radio intercepta una transmision de rescate desde una estacion abandonada en el Artico.',
    streams: [
      {
        id: 's5',
        addonId: 'torrentio',
        label: '4K Dolby • Espanol',
        size: '5.8 GB',
        speed: 'Rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      },
    ],
  },
  {
    id: '4',
    title: 'Kenji News 24/7',
    year: 'EN VIVO',
    type: 'TV en Vivo',
    rating: '9.0',
    duration: 'Directo',
    genre: 'Noticias',
    color: '#0f172a',
    accent: '#a855f7',
    poster: 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=600&q=80',
    backdrop: 'https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1000&q=80',
    description:
      'Transmision continua de tecnologia, cine, estrenos y cultura streaming.',
    streams: [
      { id: 's6', addonId: 'livetv', label: 'HLS 1080p • En Vivo', size: 'Live', speed: 'Baja latencia' },
    ],
  },
  {
    id: '5',
    title: 'Sombra en el Arrecife',
    year: '2026',
    type: 'Serie',
    rating: '8.7',
    duration: '8 episodios',
    genre: 'Suspenso',
    color: '#082f49',
    accent: '#06b6d4',
    poster: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=600&q=80',
    backdrop: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80',
    description:
      'Una expedicion marina descubre una estructura sumergida que responde a pulsos de sonar.',
    streams: [
      {
        id: 's7',
        addonId: 'torrentio',
        label: '4K HDR • Temporada 1',
        size: '4.2 GB',
        speed: 'Rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      },
    ],
  },
  {
    id: '6',
    title: 'Reactor Cero',
    year: '2025',
    type: 'Pelicula',
    rating: '8.2',
    duration: '2h 05m',
    genre: 'Thriller',
    color: '#1f2937',
    accent: '#f97316',
    poster: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80',
    backdrop: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1000&q=80',
    description:
      'Un apagon global deja a una ciudad aislada; solo un equipo de mantenimiento puede evitar el colapso.',
    streams: [
      {
        id: 's8',
        addonId: 'torrentio',
        label: '1080p • Audio Latino',
        size: '2.7 GB',
        speed: 'Muy rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
      },
    ],
  },
];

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

function buildCatalogUrlsFromAddon(addon) {
  const base = addon.url.replace(/\/manifest\.json$/i, '').replace(/\/+$/, '');
  const candidates = [
    `${base}/catalog/movie/top.json`,
    `${base}/catalog/movie/tmdb.json`,
    `${base}/catalog/series/top.json`,
    `${base}/catalog/series/tmdb.json`,
  ];

  if (Array.isArray(addon.catalogs)) {
    addon.catalogs.forEach((cat) => {
      if (cat && cat.type && cat.id) {
        candidates.unshift(`${base}/catalog/${cat.type}/${cat.id}.json`);
      }
    });
  }

  return [...new Set(candidates)];
}

function PosterCard({ item, onPress, onToggleLib, inLib, compact = false }) {
  const [imgError, setImgError] = useState(false);

  return (
    <TouchableOpacity
      style={[
        compact ? styles.railCard : styles.gridCard,
        { borderColor: (item.accent || '#ef4444') + '44' },
      ]}
      activeOpacity={0.86}
      onPress={onPress}
    >
      <View style={[styles.posterWrap, { backgroundColor: item.color || '#0f172a' }]}>
        {item.poster && !imgError ? (
          <Image
            source={{ uri: item.poster }}
            style={styles.posterImg}
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <View style={styles.posterFallback}>
            <Ionicons name="film-outline" size={30} color="#ffffff66" />
          </View>
        )}
        <View style={styles.posterShade} />
        <View style={styles.cardRating}>
          <Ionicons name="star" size={11} color="#facc15" />
          <Text style={styles.cardRatingText}>{item.rating}</Text>
        </View>
        {onToggleLib && (
          <TouchableOpacity style={styles.cardFavBtn} onPress={onToggleLib}>
            <Ionicons
              name={inLib ? 'bookmark' : 'bookmark-outline'}
              size={15}
              color={inLib ? '#ef4444' : '#f8fafc'}
            />
          </TouchableOpacity>
        )}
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
  const [libraryIds, setLibraryIds] = useState(['1', '2']);
  const [history, setHistory] = useState([]);
  const [remoteCatalog, setRemoteCatalog] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const [selectedType, setSelectedType] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [playerStream, setPlayerStream] = useState(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0.28);
  const [toast, setToast] = useState(null);
  const [heroImgError, setHeroImgError] = useState(false);

  const [addonUrl, setAddonUrl] = useState('');
  const [addonName, setAddonName] = useState('');
  const [addonType, setAddonType] = useState('Streams');
  const [isInstalling, setIsInstalling] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [urlSuccess, setUrlSuccess] = useState('');

  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const [savedAddons, savedLibrary, savedHistory, savedRemote] = await Promise.all([
          AsyncStorage.getItem(ADDONS_KEY),
          AsyncStorage.getItem(LIBRARY_KEY),
          AsyncStorage.getItem(HISTORY_KEY),
          AsyncStorage.getItem(REMOTE_CATALOG_KEY),
        ]);
        if (savedAddons) {
          const parsed = JSON.parse(savedAddons);
          if (Array.isArray(parsed) && parsed.length > 0) setAddons(parsed);
        }
        if (savedLibrary) {
          const parsedLib = JSON.parse(savedLibrary);
          if (Array.isArray(parsedLib)) setLibraryIds(parsedLib);
        }
        if (savedHistory) {
          const parsedHist = JSON.parse(savedHistory);
          if (Array.isArray(parsedHist)) setHistory(parsedHist);
        }
        if (savedRemote) {
          const parsedRemote = JSON.parse(savedRemote);
          if (Array.isArray(parsedRemote)) setRemoteCatalog(parsedRemote);
        }
      } catch {
        // Fallback silencioso
      } finally {
        setIsLoaded(true);
      }
    };
    loadSavedData();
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

  const showToast = useCallback((message) => {
    setToast(message);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const activeAddonsCount = useMemo(
    () => addons.filter((a) => a.enabled).length,
    [addons]
  );

  const syncCatalogAddons = useCallback(
    async (silent = false) => {
      const enabledAddons = addons.filter(
        (a) =>
          a.enabled &&
          (a.type === 'Catalogo' ||
            a.type === 'Streams' ||
            (Array.isArray(a.catalogs) && a.catalogs.length > 0))
      );

      if (enabledAddons.length === 0) {
        if (!silent) showToast('Activa un addon para cargar peliculas');
        return;
      }

      setIsSyncing(true);
      const collected = [];
      const seenIds = new Set();

      for (const addon of enabledAddons) {
        const urls = buildCatalogUrlsFromAddon(addon);

        for (const catalogUrl of urls) {
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 6000);
            const res = await fetch(catalogUrl, { signal: controller.signal });
            clearTimeout(timer);

            if (!res.ok) continue;
            const data = await res.json();
            const rawList =
              (Array.isArray(data?.metas) && data.metas) ||
              (Array.isArray(data?.items) && data.items) ||
              (Array.isArray(data?.catalog) && data.catalog) ||
              [];

            if (rawList.length === 0) continue;

            rawList.slice(0, 15).forEach((m, idx) => {
              const rawId = String(m.id || m.imdb_id || `${addon.id}-${idx}`);
              const uniqueId = `addon-${addon.id}-${rawId}`;
              if (seenIds.has(uniqueId)) return;
              seenIds.add(uniqueId);

              const isSeries = m.type === 'series' || catalogUrl.includes('/series/');
              collected.push({
                id: uniqueId,
                sourceAddonId: addon.id,
                title: m.name || m.title || 'Titulo de addon',
                year: String(m.releaseInfo || m.year || '2026').slice(0, 4),
                type: isSeries ? 'Serie' : 'Pelicula',
                rating: String(m.imdbRating || m.rating || '8.5'),
                duration: isSeries ? 'Serie' : 'Pelicula',
                genre: Array.isArray(m.genres) && m.genres[0] ? m.genres[0] : addon.name,
                color: '#172554',
                accent: '#38bdf8',
                poster: m.poster || m.image || null,
                backdrop: m.background || m.backdrop || m.poster || null,
                description: m.description || `Catalogo de ${addon.name}.`,
                streams:
                  Array.isArray(m.streams) && m.streams.length > 0
                    ? m.streams.map((s, sIdx) => ({
                        id: `st-${uniqueId}-${sIdx}`,
                        addonId: addon.id,
                        label: s.title || s.name || 'Stream del addon',
                        size: s.size || 'Auto',
                        speed: 'Addon',
                        url: s.url || null,
                      }))
                    : [
                        {
                          id: `st-${uniqueId}-default`,
                          addonId: addon.id,
                          label: `Abrir en ${addon.name}`,
                          size: 'Auto',
                          speed: 'Remoto',
                          url: m.url || null,
                        },
                      ],
              });
            });
          } catch {
            // Continua con la siguiente ruta candidata
          }
        }
      }

      setIsSyncing(false);

      if (collected.length > 0) {
        setRemoteCatalog(collected);
        if (!silent) showToast(`${collected.length} peliculas/series cargadas`);
      } else if (!silent) {
        showToast('El addon no expuso catalog/*.json valido');
      }
    },
    [addons, showToast]
  );

  useEffect(() => {
    if (!isLoaded) return;
    syncCatalogAddons(true);
  }, [isLoaded, activeAddonsCount, syncCatalogAddons]);

  const combinedCatalog = useMemo(() => {
    const map = new Map();
    remoteCatalog.forEach((item) => {
      if (item && item.id && !map.has(item.id)) map.set(item.id, item);
    });
    INITIAL_CATALOG.forEach((item) => {
      if (!map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  }, [remoteCatalog]);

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
      const matchesType = selectedType === 'Todos' || item.type === selectedType;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.genre.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [combinedCatalog, searchQuery, selectedType]);

  const libraryItems = combinedCatalog.filter((item) => libraryIds.includes(item.id));

  const toggleAddon = (id) => {
    setAddons((prev) =>
      prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
    );
  };

  const removeAddon = (id) => {
    setAddons((prev) => prev.filter((a) => a.id !== id));
    showToast('Addon eliminado');
  };

  const resetAddonsToDefault = () => {
    setAddons(INITIAL_ADDONS);
    setUrlError('');
    setUrlSuccess('');
    showToast('Addons restaurados');
  };

  const clearLocalData = async () => {
    setHistory([]);
    setRemoteCatalog([]);
    setLibraryIds(['1', '2']);
    await Promise.all([
      AsyncStorage.removeItem(HISTORY_KEY),
      AsyncStorage.removeItem(REMOTE_CATALOG_KEY),
    ]).catch(() => {});
    showToast('Historial y cache limpiados');
  };

  const toggleLibrary = (id) => {
    setLibraryIds((prev) => {
      const exists = prev.includes(id);
      showToast(exists ? 'Quitado de tu biblioteca' : 'Guardado en tu biblioteca');
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const recordHistory = (item, stream, currentProgress = 0.28) => {
    if (!item) return;
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.id !== item.id);
      return [
        {
          id: item.id,
          title: item.title,
          type: item.type,
          color: item.color,
          poster: item.poster,
          streamLabel: stream ? stream.label : 'Stream',
          progress: currentProgress,
        },
        ...filtered,
      ].slice(0, 12);
    });
  };

  const handleInstallAddonUrl = async () => {
    setUrlError('');
    setUrlSuccess('');
    const trimmedUrl = addonUrl.trim();

    if (!trimmedUrl || !/^https?:\/\//i.test(trimmedUrl)) {
      setUrlError('Introduce una URL valida que empiece por http:// o https://');
      return;
    }
    if (addons.some((a) => a.url.toLowerCase() === trimmedUrl.toLowerCase())) {
      setUrlError('Ese addon ya esta instalado.');
      return;
    }

    setIsInstalling(true);
    let manifestData = null;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(trimmedUrl, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (response.ok) {
        const json = await response.json();
        if (json && (json.name || json.id)) manifestData = json;
      }
    } catch {
      manifestData = null;
    } finally {
      setIsInstalling(false);
    }

    const fallbackName =
      addonName.trim() ||
      trimmedUrl
        .replace(/^https?:\/\//i, '')
        .split('/')[0]
        .replace(/\.(com|net|org|io|addon|app)$/i, '');

    const newAddon = {
      id: (manifestData && manifestData.id) || `custom-${Date.now()}`,
      name:
        addonName.trim() ||
        (manifestData && manifestData.name) ||
        fallbackName ||
        'Addon Personalizado',
      type: detectAddonType(manifestData && manifestData.resources, addonType),
      description:
        (manifestData && manifestData.description) ||
        'Addon anadido manualmente via URL.',
      url: trimmedUrl,
      enabled: true,
      version: (manifestData && manifestData.version) || '1.0.0',
      catalogs: Array.isArray(manifestData?.catalogs) ? manifestData.catalogs : [],
    };

    setAddons((prev) => [newAddon, ...prev]);
    setAddonUrl('');
    setAddonName('');
    setUrlSuccess(`"${newAddon.name}" v${newAddon.version} listo.`);
    showToast(`"${newAddon.name}" instalado`);
  };

  const getAvailableStreams = (item) => {
    const enabledIds = new Set(addons.filter((a) => a.enabled).map((a) => a.id));
    const streams = item.streams || [];
    if (String(item.id).startsWith('addon-')) {
      return streams.filter((s) => !s.addonId || enabledIds.has(s.addonId));
    }
    return streams.filter((s) => enabledIds.has(s.addonId));
  };

  const openExternalStream = async (stream) => {
    if (!stream || !stream.url) {
      showToast('Este stream no tiene enlace directo');
      return;
    }
    try {
      await Linking.openURL(stream.url);
    } catch {
      showToast('No se pudo abrir el enlace externo');
    }
  };

  const featuredItem = combinedCatalog[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#05060b" />

      <View style={styles.header}>
        <KenjiLogo small />
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.syncPill}
            onPress={() => syncCatalogAddons(false)}
            disabled={isSyncing}
          >
            {isSyncing ? (
              <ActivityIndicator size="small" color="#38bdf8" />
            ) : (
              <Ionicons name="sync" size={14} color="#38bdf8" />
            )}
            <Text style={styles.syncPillText}>Sync</Text>
          </TouchableOpacity>
          <View style={styles.headerBadge}>
            <View style={styles.greenDot} />
            <Text style={styles.headerBadgeText}>{activeAddonsCount} addons</Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'inicio' && (
          <View>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color="#94a3b8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar peliculas, series, anime..."
                placeholderTextColor="#64748b"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color="#64748b" />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
              {CATALOG_TYPES.map((type) => {
                const active = selectedType === type;
                return (
                  <TouchableOpacity
                    key={type}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setSelectedType(type)}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {type}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {!searchQuery && selectedType === 'Todos' && featuredItem && (
              <TouchableOpacity
                style={styles.heroCard}
                activeOpacity={0.92}
                onPress={() => setSelectedItem(featuredItem)}
              >
                {featuredItem.backdrop && !heroImgError && (
                  <Image
                    source={{ uri: featuredItem.backdrop }}
                    style={styles.heroBackdrop}
                    resizeMode="cover"
                    onError={() => setHeroImgError(true)}
                  />
                )}
                <View style={styles.heroOverlay} />
                <View style={styles.heroContent}>
                  <View style={styles.heroTag}>
                    <Text style={styles.heroTagText}>DESTACADO 4K</Text>
                  </View>
                  <Text style={styles.heroTitle}>{featuredItem.title}</Text>
                  <Text style={styles.heroMeta}>
                    {featuredItem.year} • {featuredItem.genre} • ★ {featuredItem.rating}
                  </Text>
                  <Text style={styles.heroDesc} numberOfLines={2}>
                    {featuredItem.description}
                  </Text>
                  <View style={styles.playBtn}>
                    <Ionicons name="play" size={16} color="#fff" />
                    <Text style={styles.playBtnText}>Ver streams</Text>
                  </View>
                </View>
              </TouchableOpacity>
            )}

            {history.length > 0 && !searchQuery && selectedType === 'Todos' && (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>Continuar viendo</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {history.slice(0, 6).map((h) => (
                    <TouchableOpacity
                      key={h.id}
                      style={styles.historyCard}
                      onPress={() => {
                        const found = combinedCatalog.find((c) => c.id === h.id);
                        if (found) setSelectedItem(found);
                      }}
                    >
                      <View style={[styles.historyThumb, { backgroundColor: h.color || '#1e293b' }]}>
                        {h.poster ? (
                          <Image source={{ uri: h.poster }} style={styles.posterImg} resizeMode="cover" />
                        ) : null}
                        <View style={styles.historyPlayIcon}>
                          <Ionicons name="play-circle" size={28} color="#fff" />
                        </View>
                      </View>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {h.title}
                      </Text>
                      <View style={styles.miniBar}>
                        <View
                          style={[
                            styles.miniBarFill,
                            { width: `${Math.round((h.progress || 0.28) * 100)}%` },
                          ]}
                        />
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {!searchQuery && selectedType === 'Todos' ? (
              <>
                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionTitle}>Peliculas ({moviesList.length})</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {moviesList.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        compact
                        inLib={libraryIds.includes(item.id)}
                        onPress={() => setSelectedItem(item)}
                        onToggleLib={() => toggleLibrary(item.id)}
                      />
                    ))}
                  </ScrollView>
                </View>

                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionTitle}>Series & Anime ({seriesList.length})</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {seriesList.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        compact
                        inLib={libraryIds.includes(item.id)}
                        onPress={() => setSelectedItem(item)}
                        onToggleLib={() => toggleLibrary(item.id)}
                      />
                    ))}
                  </ScrollView>
                </View>

                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionTitle}>TV en Vivo ({liveList.length})</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {liveList.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        compact
                        inLib={libraryIds.includes(item.id)}
                        onPress={() => setSelectedItem(item)}
                        onToggleLib={() => toggleLibrary(item.id)}
                      />
                    ))}
                  </ScrollView>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.sectionTitle}>
                  {searchQuery ? 'Resultados' : selectedType} ({filteredCatalog.length})
                </Text>
                <View style={styles.grid}>
                  {filteredCatalog.map((item) => (
                    <PosterCard
                      key={item.id}
                      item={item}
                      inLib={libraryIds.includes(item.id)}
                      onPress={() => setSelectedItem(item)}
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
              <Text style={styles.sectionTitle}>Mis Addons ({addons.length})</Text>
              <TouchableOpacity style={styles.smallOutlineBtn} onPress={() => setActiveTab('ajustes')}>
                <Ionicons name="add" size={16} color="#ef4444" />
                <Text style={styles.smallOutlineBtnText}>Via URL</Text>
              </TouchableOpacity>
            </View>

            {addons.map((addon) => (
              <View key={addon.id} style={styles.addonCard}>
                <View style={styles.addonInfo}>
                  <View style={styles.addonHeaderRow}>
                    <Text style={styles.addonName}>{addon.name}</Text>
                    <View style={styles.typePill}>
                      <Text style={styles.typePillText}>{addon.type}</Text>
                    </View>
                  </View>
                  <Text style={styles.addonDesc}>{addon.description}</Text>
                  <Text style={styles.addonUrlText} numberOfLines={1}>
                    v{addon.version} • {addon.url}
                  </Text>
                </View>

                <View style={styles.addonActions}>
                  <Switch
                    value={addon.enabled}
                    onValueChange={() => toggleAddon(addon.id)}
                    trackColor={{ false: '#1e293b', true: '#ef4444' }}
                    thumbColor="#fff"
                  />
                  <TouchableOpacity style={styles.trashBtn} onPress={() => removeAddon(addon.id)}>
                    <Ionicons name="trash-outline" size={18} color="#94a3b8" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {activeTab === 'biblioteca' && (
          <View>
            <Text style={styles.sectionTitle}>Mi Biblioteca ({libraryItems.length})</Text>
            {libraryItems.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="bookmark-outline" size={40} color="#475569" />
                <Text style={styles.emptyText}>No has guardado titulos todavia.</Text>
              </View>
            ) : (
              libraryItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.listCard}
                  onPress={() => setSelectedItem(item)}
                >
                  <View style={[styles.listThumb, { backgroundColor: item.color || '#0f172a' }]}>
                    {item.poster ? (
                      <Image source={{ uri: item.poster }} style={styles.posterImg} resizeMode="cover" />
                    ) : (
                      <Ionicons name="play" size={20} color="#fff" />
                    )}
                  </View>
                  <View style={styles.listInfo}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.cardMeta}>
                      {item.type} • {item.year} • {item.duration}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => toggleLibrary(item.id)}>
                    <Ionicons name="bookmark" size={20} color="#ef4444" />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {activeTab === 'ajustes' && (
          <View>
            <View style={styles.settingsCard}>
              <KenjiLogo />
              <Text style={[styles.addonDesc, { marginTop: 8 }]}>
                Version 1.4.3 • {activeAddonsCount}/{addons.length} addons activos • {remoteCatalog.length} remotos
              </Text>
              <View style={styles.chipsRow}>
                <TouchableOpacity style={styles.secondaryBtn} onPress={resetAddonsToDefault}>
                  <Ionicons name="refresh" size={15} color="#e2e8f0" />
                  <Text style={styles.secondaryBtnText}>Restaurar addons</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.secondaryBtn} onPress={clearLocalData}>
                  <Ionicons name="trash-bin-outline" size={15} color="#f87171" />
                  <Text style={[styles.secondaryBtnText, { color: '#f87171' }]}>Limpiar historial</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.settingsCard}>
              <View style={styles.cardHeadingRow}>
                <Ionicons name="link" size={18} color="#ef4444" />
                <Text style={styles.cardHeading}>Anadir Addon via URL</Text>
              </View>

              <Text style={styles.inputLabel}>URL del Manifest *</Text>
              <TextInput
                style={styles.input}
                placeholder="https://ejemplo.com/manifest.json"
                placeholderTextColor="#64748b"
                value={addonUrl}
                onChangeText={setAddonUrl}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />

              <Text style={styles.inputLabel}>Nombre personalizado (opcional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Se detecta del manifest si lo dejas vacio"
                placeholderTextColor="#64748b"
                value={addonName}
                onChangeText={setAddonName}
              />

              <Text style={styles.inputLabel}>Tipo de Addon (fallback)</Text>
              <View style={styles.chipsRow}>
                {ADDON_TYPES.map((type) => {
                  const selected = addonType === type;
                  return (
                    <TouchableOpacity
                      key={type}
                      style={[styles.chip, selected && styles.chipActive]}
                      onPress={() => setAddonType(type)}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>{type}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {urlError ? <Text style={styles.errorText}>{urlError}</Text> : null}
              {urlSuccess ? <Text style={styles.successText}>{urlSuccess}</Text> : null}

              <TouchableOpacity
                style={[styles.primaryBtn, isInstalling && { opacity: 0.7 }]}
                onPress={handleInstallAddonUrl}
                disabled={isInstalling}
              >
                {isInstalling ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="download-outline" size={18} color="#fff" />
                )}
                <Text style={styles.primaryBtnText}>
                  {isInstalling ? 'Leyendo manifest...' : 'Instalar Addon'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {toast && (
        <View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={16} color="#4ade80" />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      <View style={styles.tabBar}>
        {[
          { id: 'inicio', label: 'Inicio', icon: 'home' },
          { id: 'addons', label: 'Addons', icon: 'extension-puzzle' },
          { id: 'biblioteca', label: 'Biblioteca', icon: 'bookmark' },
          { id: 'ajustes', label: 'Ajustes', icon: 'settings' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={styles.tabItem}
              onPress={() => setActiveTab(tab.id)}
            >
              <Ionicons
                name={active ? tab.icon : `${tab.icon}-outline`}
                size={22}
                color={active ? '#ef4444' : '#64748b'}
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
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            {selectedItem && (
              <>
                <View style={styles.modalTopRow}>
                  {selectedItem.poster && (
                    <Image
                      source={{ uri: selectedItem.poster }}
                      style={styles.modalPoster}
                      resizeMode="cover"
                    />
                  )}
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.modalTitle} numberOfLines={2}>
                        {selectedItem.title}
                      </Text>
                      <TouchableOpacity onPress={() => setSelectedItem(null)}>
                        <Ionicons name="close" size={24} color="#94a3b8" />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.heroMeta}>
                      {selectedItem.year} • {selectedItem.type} • ★ {selectedItem.rating}
                    </Text>
                    <Text style={styles.modalDesc} numberOfLines={4}>
                      {selectedItem.description}
                    </Text>
                  </View>
                </View>

                <Text style={styles.inputLabel}>Streams disponibles</Text>
                {getAvailableStreams(selectedItem).length === 0 ? (
                  <View style={styles.emptyStreams}>
                    <Text style={styles.emptyText}>
                      Activa un addon compatible en la pestana Addons.
                    </Text>
                  </View>
                ) : (
                  getAvailableStreams(selectedItem).map((s) => (
                    <View key={s.id} style={styles.streamRow}>
                      <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() => {
                          setPlayerStream(s);
                          setIsPlaying(true);
                          setProgress(0.28);
                          recordHistory(selectedItem, s, 0.28);
                        }}
                      >
                        <Text style={styles.streamLabel}>{s.label}</Text>
                        <Text style={styles.streamMeta}>
                          {s.size} • {s.speed}
                        </Text>
                      </TouchableOpacity>
                      {s.url ? (
                        <TouchableOpacity
                          style={styles.extBtn}
                          onPress={() => {
                            recordHistory(selectedItem, s, 0.5);
                            openExternalStream(s);
                          }}
                        >
                          <Ionicons name="open-outline" size={18} color="#38bdf8" />
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        onPress={() => {
                          setPlayerStream(s);
                          setIsPlaying(true);
                          recordHistory(selectedItem, s, 0.28);
                        }}
                      >
                        <Ionicons name="play-circle" size={28} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  ))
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
        <SafeAreaView style={styles.playerScreen}>
          <View style={styles.playerHeader}>
            <TouchableOpacity onPress={() => setPlayerStream(null)}>
              <Ionicons name="arrow-back" size={26} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.playerTitle} numberOfLines={1}>
              {selectedItem && selectedItem.title}
            </Text>
            <KenjiLogo small />
          </View>

          <View style={styles.playerCenter}>
            <TouchableOpacity
              style={styles.playerPlayCircle}
              onPress={() => setIsPlaying((p) => !p)}
            >
              <Ionicons name={isPlaying ? 'pause' : 'play'} size={42} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.playerStreamLabel}>
              {isPlaying ? 'Reproduciendo' : 'En pausa'} • {playerStream && playerStream.label}
            </Text>
            {playerStream && playerStream.url ? (
              <TouchableOpacity
                style={styles.extPlayerBtn}
                onPress={() => openExternalStream(playerStream)}
              >
                <Ionicons name="open-outline" size={16} color="#fff" />
                <Text style={styles.playBtnText}>Abrir en reproductor externo</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.playerFooter}>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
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
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#131829',
    backgroundColor: '#070912',
    zIndex: 10,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0c4a6e44',
    borderWidth: 1,
    borderColor: '#38bdf866',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
    marginRight: 8,
  },
  syncPillText: { color: '#7dd3fc', fontSize: 11, fontWeight: '700', marginLeft: 4 },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  greenDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#22c55e', marginRight: 6 },
  headerBadgeText: { color: '#cbd5e1', fontSize: 12, fontWeight: '600' },
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 32 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0d111d',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 10,
  },
  searchInput: { flex: 1, color: '#f8fafc', marginLeft: 8, fontSize: 14 },
  filterScroll: { marginBottom: 14, minHeight: 38 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: '#0b0f1b',
    borderWidth: 1,
    borderColor: '#1e293b',
    marginRight: 8,
  },
  filterChipActive: { backgroundColor: '#ef4444', borderColor: '#ef4444' },
  filterChipText: { color: '#94a3b8', fontSize: 12, fontWeight: '700' },
  filterChipTextActive: { color: '#fff' },
  heroCard: {
    height: 225,
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ef444466',
    backgroundColor: '#0f1324',
    justifyContent: 'flex-end',
  },
  heroBackdrop: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(5,6,11,0.68)' },
  heroContent: { padding: 16 },
  heroTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#ef4444',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  heroTagText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 3 },
  heroMeta: { color: '#cbd5e1', fontSize: 12, marginBottom: 6 },
  heroDesc: { color: '#e2e8f0', fontSize: 12, lineHeight: 17, marginBottom: 12 },
  playBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ef4444',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  playBtnText: { color: '#fff', fontWeight: '700', marginLeft: 6, fontSize: 13 },
  sectionBlock: { marginBottom: 18 },
  sectionTitle: { color: '#f8fafc', fontSize: 17, fontWeight: '700', marginBottom: 10 },
  historyCard: {
    width: 150,
    backgroundColor: '#0b0f1b',
    borderRadius: 12,
    padding: 7,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  historyThumb: {
    height: 86,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  historyPlayIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  miniBar: { height: 3, backgroundColor: '#1e293b', borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  miniBarFill: { height: 3, backgroundColor: '#ef4444' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridCard: {
    width: '48.5%',
    backgroundColor: '#0b0f1b',
    borderRadius: 14,
    padding: 7,
    marginBottom: 14,
    borderWidth: 1,
  },
  railCard: {
    width: 134,
    backgroundColor: '#0b0f1b',
    borderRadius: 14,
    padding: 7,
    marginRight: 10,
    borderWidth: 1,
  },
  posterWrap: {
    height: 182,
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 8,
  },
  posterImg: { width: '100%', height: '100%' },
  posterFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  posterShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.12)' },
  cardRating: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000000bb',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cardRatingText: { color: '#facc15', fontSize: 11, fontWeight: '700', marginLeft: 3 },
  cardFavBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#000000bb',
    padding: 5,
    borderRadius: 8,
  },
  cardTitle: { color: '#f1f5f9', fontSize: 13, fontWeight: '700' },
  cardMeta: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  smallOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ef4444',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  smallOutlineBtnText: { color: '#ef4444', fontSize: 12, fontWeight: '700', marginLeft: 3 },
  addonCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0b0f1b',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  addonInfo: { flex: 1, paddingRight: 10 },
  addonHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  addonName: { color: '#f8fafc', fontSize: 15, fontWeight: '700', marginRight: 8 },
  typePill: { backgroundColor: '#1e1b4b', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  typePillText: { color: '#93c5fd', fontSize: 10, fontWeight: '700' },
  addonDesc: { color: '#94a3b8', fontSize: 12, lineHeight: 17 },
  addonUrlText: { color: '#475569', fontSize: 11, marginTop: 4 },
  addonActions: { alignItems: 'center' },
  trashBtn: { marginTop: 8, padding: 4 },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: '#0b0f1b',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  emptyText: { color: '#94a3b8', fontSize: 13, marginTop: 10, textAlign: 'center' },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0b0f1b',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  listThumb: {
    width: 54,
    height: 76,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  listInfo: { flex: 1 },
  settingsCard: {
    backgroundColor: '#0b0f1b',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  cardHeadingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  cardHeading: { color: '#f8fafc', fontSize: 16, fontWeight: '700', marginLeft: 8 },
  inputLabel: { color: '#cbd5e1', fontSize: 12, fontWeight: '600', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: '#05060b',
    color: '#f8fafc',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    fontSize: 13,
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#05060b',
    borderWidth: 1,
    borderColor: '#1e293b',
    marginRight: 6,
    marginBottom: 6,
  },
  chipActive: { backgroundColor: '#ef444422', borderColor: '#ef4444' },
  chipText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#ef4444' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginRight: 8,
    marginBottom: 6,
  },
  secondaryBtnText: { color: '#e2e8f0', fontSize: 12, fontWeight: '600', marginLeft: 6 },
  errorText: { color: '#f87171', fontSize: 12, marginTop: 8 },
  successText: { color: '#4ade80', fontSize: 12, marginTop: 8 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef4444',
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 14,
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14, marginLeft: 8 },
  toast: {
    position: 'absolute',
    bottom: 72,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#334155',
  },
  toastText: { color: '#f8fafc', fontSize: 12, fontWeight: '600', marginLeft: 6 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#070912',
    borderTopWidth: 1,
    borderTopColor: '#131829',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { color: '#64748b', fontSize: 11, marginTop: 3 },
  tabLabelActive: { color: '#ef4444', fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: '#000000aa', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#0b0f1b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#1e293b',
  },
  modalTopRow: { flexDirection: 'row', marginBottom: 10 },
  modalPoster: { width: 84, height: 124, borderRadius: 10 },
  modalTitle: { color: '#fff', fontSize: 18, fontWeight: '800', flex: 1, marginRight: 8 },
  modalDesc: { color: '#cbd5e1', fontSize: 12, lineHeight: 18 },
  emptyStreams: {
    backgroundColor: '#05060b',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  streamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#05060b',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  streamLabel: { color: '#f8fafc', fontSize: 13, fontWeight: '700' },
  streamMeta: { color: '#64748b', fontSize: 11, marginTop: 2 },
  extBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  playerScreen: { flex: 1, backgroundColor: '#000', justifyContent: 'space-between' },
  playerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  playerTitle: { color: '#fff', fontSize: 16, fontWeight: '700', flex: 1, marginHorizontal: 12 },
  playerCenter: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  playerPlayCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#ef4444cc',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  playerStreamLabel: { color: '#cbd5e1', fontSize: 13, textAlign: 'center' },
  extPlayerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284c7',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 16,
  },
  playerFooter: { padding: 20 },
  progressBar: { height: 5, backgroundColor: '#334155', borderRadius: 3, marginBottom: 10 },
  progressFill: { height: 5, backgroundColor: '#ef4444', borderRadius: 3 },
});
