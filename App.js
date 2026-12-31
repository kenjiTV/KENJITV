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
  Clipboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WebView } from 'react-native-webview';
import KenjiLogo from './KenjiLogo';

const ADDONS_KEY = '@kenjitv_addons_v10';
const LIBRARY_KEY = '@kenjitv_library_v10';
const HISTORY_KEY = '@kenjitv_history_v10';
const REMOTE_CATALOG_KEY = '@kenjitv_remote_catalog_v10';
const M3U_URLS_KEY = '@kenjitv_m3u_urls_v8';
const BRIDGE_URL_KEY = '@kenjitv_bridge_url_v4';

const CATALOG_TYPES = ['Todos', 'Pelicula', 'Serie', 'TV en Vivo'];
const ADDON_TYPES = ['Streams', 'Catalogo', 'Subtitulos', 'TV en Vivo'];

const DEFAULT_M3U_PLAYLISTS = [
  {
    id: 'iptv-latam',
    name: 'IPTV-Org LATAM',
    url: 'https://iptv-org.github.io/iptv/regions/latam.m3u',
    enabled: true,
  },
];

const INITIAL_ADDONS = [
  {
    id: 'cinemeta',
    name: 'Cinemeta Catalog',
    type: 'Catalogo',
    description: 'Catalogo oficial de peliculas y series con posters y metadatos.',
    url: 'https://v3-cinemeta.strem.io/manifest.json',
    enabled: true,
    version: '3.0.0',
    resources: ['catalog', 'meta'],
    catalogs: [
      { type: 'movie', id: 'top' },
      { type: 'series', id: 'top' },
    ],
  },
  {
    id: 'nuvehub-plus',
    name: 'NuveHub Plus',
    type: 'Streams',
    description: 'Addon personalizado NuveHub Plus.',
    url: 'https://plus.nuvehub.app/kG_GKyFSM4JkGSfrBlsl3c9Z0IwVbdF1K04QVsxcnvXx70UiQXfbheaDsmHPN6FF/manifest.json',
    enabled: true,
    version: '1.0.0',
    resources: ['stream'],
    catalogs: [],
  },
  {
    id: 'addon-latam',
    name: 'AddonLatam',
    type: 'Streams',
    description: 'Addon de contenido latino.',
    url: 'https://addonlatam.duckdns.org/esV8YSx6tDqun9O6rP6D1UmZ/manifest.json',
    enabled: true,
    version: '1.0.0',
    resources: ['stream'],
    catalogs: [],
  },
  {
    id: 'aiostreams',
    name: 'AIOStreams',
    type: 'Streams',
    description: 'Agregador AIOStreams configurado.',
    url: 'https://aiostreams-stable.forthewizards.uk/stremio/0ca31fd7-88c6-4e4d-888c-918d07be7825/eyJpIjoiUnprR3pjN1JQSlVLV2ZTZ3hwNDRXQT09IiwiZSI6IjY2cE80cDBUNnFzS3dlOXBQK1JTd1E9PSIsInQiOiJhIn0/manifest.json',
    enabled: true,
    version: '1.0.0',
    resources: ['stream'],
    catalogs: [],
  },
  {
    id: 'torrentio-latam',
    name: 'Torrentio ES/LAT',
    type: 'Streams',
    description: 'Proveedores en espanol y latino con filtro de calidad.',
    url: 'https://torrentio.strem.fun/providers=ilcorsaronero,mejortorrent,wolfmax4k,cinecalidad,thepiratebay|language=spanish,latino|qualityfilter=threed,scr/manifest.json',
    enabled: true,
    version: '1.0.0',
    resources: ['stream'],
    catalogs: [],
  },
  {
    id: 'peerflix',
    name: 'Peerflix',
    type: 'Streams',
    description: 'Addon Peerflix codificado.',
    url: 'https://addon.peerflix.mov/enc_BOBqVmCLWfMPIz0beJRV1D281eCdbjmLKeolWMzMmhSYl07-tWNwpa7tBeb915aMhzYnEhcxnDXB-kvM1HMffHOORVjFwdU3YNEqNI8zlwTj-08-r0MLQh6e6D2JM6QEUM5_jc-6BM-thp51GlDlcMs7zTDUv3VPG_tCLwpsA_ALMn-kPLLwH9hgAyWUBvvs4Enc1fi8jcCy8WvVNvzDmdwF-4tQkK3vPl-qgB_Xm5ZBTi-L3-awtueQcJzNDcM_Astru9WlIo_sgukZIrsxy8RQX7Uvm4glDShA/manifest.json',
    enabled: true,
    version: '1.0.0',
    resources: ['stream'],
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
    resources: ['subtitles'],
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
    poster: 'https://images.metahub.space/poster/medium/tt0816692/img',
    backdrop: 'https://images.metahub.space/background/medium/tt0816692/img',
    description:
      'En una metropolis iluminada por neones, un piloto intercepta una senal orbital que altera el rumbo de la ciudad.',
    streams: [
      {
        id: 's1',
        addonId: 'torrentio-latam',
        label: '4K HDR • Demo Directa',
        size: 'Sample',
        speed: 'Rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
        isP2P: false,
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
    poster: 'https://images.metahub.space/poster/medium/tt0944947/img',
    backdrop: 'https://images.metahub.space/background/medium/tt0944947/img',
    description:
      'Dos desarrolladores descubren un nodo capaz de anticipar fallos en la red metropolitana.',
    streams: [
      {
        id: 's2',
        addonId: 'torrentio-latam',
        label: '1080p • Demo Directa',
        size: 'Sample',
        speed: 'Muy rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        isP2P: false,
      },
    ],
  },
];

function getBaseUrl(manifestUrl = '') {
  const trimmed = String(manifestUrl || '').trim();
  const [withoutQuery] = trimmed.split('?');
  return withoutQuery.replace(/\/manifest\.json$/i, '').replace(/\/+$/, '');
}

function getQueryString(manifestUrl = '') {
  const idx = String(manifestUrl || '').indexOf('?');
  return idx >= 0 ? String(manifestUrl).slice(idx) : '';
}

function isDirectPlayableUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  return !trimmed.toLowerCase().startsWith('magnet:');
}

function buildMagnetFromStream(s) {
  const rawUrl = typeof s?.url === 'string' ? s.url.trim() : '';
  if (rawUrl.toLowerCase().startsWith('magnet:')) return rawUrl;

  const hash = String(s?.infoHash || '').trim();
  if (!hash) return null;

  const trackers = Array.isArray(s?.sources)
    ? s.sources
        .filter((src) => typeof src === 'string' && src.startsWith('tracker:'))
        .map((src) => `&tr=${encodeURIComponent(src.replace(/^tracker:/i, ''))}`)
        .join('')
    : '';

  return `magnet:?xt=urn:btih:${hash}${trackers}`;
}

function extractInfoHash(stream) {
  if (stream?.infoHash) return String(stream.infoHash).trim().toLowerCase();
  const raw = String(stream?.magnetUrl || stream?.url || '');
  const match = raw.match(/btih:([a-f0-9]{40})/i);
  return match ? match[1].toLowerCase() : null;
}

function buildBridgeStreamUrl(bridgeUrl, infoHash, fileIdx) {
  const cleanBridge = String(bridgeUrl || '').trim().replace(/\/+$/, '');
  const hash = String(infoHash || '').trim().toLowerCase();
  if (!cleanBridge || !/^https?:\/\//i.test(cleanBridge) || !hash) return null;
  const idxPart = typeof fileIdx === 'number' ? `/${fileIdx}` : '';
  return `${cleanBridge}/${encodeURIComponent(hash)}${idxPart}`;
}

function buildStreamEndpoint(manifestUrl, stremType, rawId, season = 1, episode = 1) {
  const baseUrl = getBaseUrl(manifestUrl);
  const query = getQueryString(manifestUrl);
  const cleanId =
    stremType === 'series' && !String(rawId).includes(':')
      ? `${rawId}:${season}:${episode}`
      : String(rawId);
  return `${baseUrl}/stream/${encodeURIComponent(stremType)}/${encodeURIComponent(cleanId)}.json${query}`;
}

function normalizePosterUrl(url, rawId, isBackdrop = false) {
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

function detectAddonType(resources, fallbackType) {
  if (!Array.isArray(resources)) return fallbackType;
  const names = resources
    .map((r) => (typeof r === 'string' ? r : r && r.name ? r.name : ''))
    .map((s) => s.toLowerCase());
  if (names.includes('stream')) return 'Streams';
  if (names.includes('catalog')) return 'Catalogo';
  if (names.includes('subtitles')) return 'Subtitulos';
  return fallbackType;
}

function addonSupportsStreams(addon) {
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

function buildCatalogEndpoint(manifestUrl, catalog) {
  const baseUrl = getBaseUrl(manifestUrl);
  const query = getQueryString(manifestUrl);
  const type = encodeURIComponent(catalog.type);
  const id = encodeURIComponent(catalog.id);
  const extra = Array.isArray(catalog.extra) ? catalog.extra : [];
  const requiredExtra = extra.filter((e) => e && e.isRequired);
  if (requiredExtra.some((e) => e.name !== 'skip')) return null;
  return `${baseUrl}/catalog/${type}/${id}.json${query}`;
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

function parseM3uPlaylist(m3uText, sourceName = 'M3U') {
  if (typeof m3uText !== 'string' || !m3uText.includes('#EXTINF')) return [];
  const lines = m3uText.split(/\r?\n/);
  const channels = [];
  let pendingMeta = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
      const commaIdx = line.lastIndexOf(',');
      const title = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : 'Canal en Vivo';
      pendingMeta = {
        title,
        group: groupMatch ? groupMatch[1].trim() : 'TV en Vivo',
        poster: logoMatch && /^https?:\/\//i.test(logoMatch[1]) ? logoMatch[1].trim() : null,
      };
    } else if (!line.startsWith('#') && pendingMeta && /^https?:\/\//i.test(line)) {
      const haystack = `${pendingMeta.title} ${pendingMeta.group}`.toLowerCase();
      const isOfflineTag = /not 24\/7|offline|geo-blocked/i.test(pendingMeta.title);
      const isPR = /\b(puerto rico|pr|wapa|telemundo pr|wipr|teleonce)\b/.test(haystack);
      const isLatin =
        /\b(latino|latam|mexico|colombia|argentina|chile|peru|español|espanol|spanish|dominicana)\b/.test(
          haystack
        );

      channels.push({
        id: `m3u-${sourceName}-${channels.length}-${pendingMeta.title.slice(0, 14)}`,
        rawId: `m3u-${channels.length}`,
        stremType: 'tv',
        sourceAddonId: 'm3u-live',
        priority: isOfflineTag ? 9 : isPR ? 0 : isLatin ? 1 : 2,
        sourceName: isPR ? 'PR • M3U' : isLatin ? 'Latino • M3U' : sourceName,
        title: pendingMeta.title,
        year: 'LIVE',
        type: 'TV en Vivo',
        rating: isPR ? 'PR' : isLatin ? 'LAT' : 'HD',
        duration: 'Directo',
        genre: pendingMeta.group || (isPR ? 'Puerto Rico' : 'Latino'),
        color: isPR ? '#172554' : '#0f172a',
        accent: isPR ? '#38bdf8' : '#a855f7',
        poster: pendingMeta.poster,
        backdrop: pendingMeta.poster,
        description: `Senal en vivo desde ${sourceName} (${pendingMeta.group}).`,
        streams: [
          {
            id: `m3u-s-${channels.length}`,
            addonId: 'm3u-live',
            label: `${pendingMeta.title} • HLS/M3U`,
            size: 'LIVE',
            speed: 'Directo',
            url: line,
            isP2P: false,
          },
        ],
      });
      pendingMeta = null;
    }
  }

  channels.sort((a, b) => (a.priority ?? 2) - (b.priority ?? 2));
  return channels.slice(0, 150);
}

async function fetchM3uChannels(playlist) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const res = await fetch(playlist.url, { signal: controller.signal });
    if (!res.ok) return [];
    const text = await res.text();
    return parseM3uPlaylist(text, playlist.name);
  } catch {
    return [];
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
    const endpoint = buildCatalogEndpoint(addon.url, cat);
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
        poster: normalizePosterUrl(m?.poster || m?.image, rawId, false),
        backdrop: normalizePosterUrl(m?.background || m?.backdrop, rawId, true),
        description: m?.description || `Catalogo de ${addon.name}.`,
        streams: [],
      });
    }
  }

  return results;
}

function KenjiVideoPlayer({ stream, title, bridgeUrl, onClose, onExternalOpen, onCopyMagnet, onProgress }) {
  const directUrl = isDirectPlayableUrl(stream?.url) ? stream.url.trim() : null;
  const infoHash = extractInfoHash(stream);
  const fallbackExternalUrl = stream?.magnetUrl || stream?.url || buildMagnetFromStream(stream);
  const [playerState, setPlayerState] = useState(directUrl ? 'Cargando stream...' : 'Enlace P2P');
  const [p2pMode, setP2pMode] = useState('webview');

  const player = useVideoPlayer(directUrl || '', (p) => {
    p.loop = false;
    if (directUrl) p.play();
  });

  useEffect(() => {
    if (!directUrl || !player) return;
    const sub = player.addListener('statusChange', (ev) => {
      if (ev.status === 'readyToPlay') {
        setPlayerState('Reproduciendo');
        player.play();
      } else if (ev.status === 'loading') {
        setPlayerState('Cargando stream...');
      } else if (ev.status === 'error') {
        setPlayerState('Error de stream (offline, DRM o bloqueado)');
      }
    });
    return () => {
      sub?.remove?.();
    };
  }, [directUrl, player]);

  if (!directUrl) {
    const bridgeTarget = bridgeUrl && infoHash ? buildBridgeStreamUrl(bridgeUrl, infoHash, stream?.fileIdx) : null;
    const webtorHtml = `
      <!doctype html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
          <style>
            html,body{margin:0;padding:0;background:#05060b;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;}
            .box{padding:16px;max-width:420px;}
            .hash{font-size:11px;color:#94a3b8;word-break:break-all;margin-top:8px;}
          </style>
        </head>
        <body>
          <div class="box">
            <div style="font-size:15px;font-weight:700;">Motor P2P / Magnet</div>
            <div style="font-size:12px;color:#94a3b8;margin-top:6px;">
              Sin Bridge HTTP configurado, este reproductor no puede descargar torrents en el telefono. Usa Abrir app o Copiar.
            </div>
            <div class="hash">infoHash: ${infoHash || 'no disponible'}</div>
          </div>
        </body>
      </html>
    `;

    return (
      <SafeAreaView style={styles.player}>
        <View style={styles.playerHead}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="arrow-back" size={26} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.playerTitle} numberOfLines={1}>
            {title}
          </Text>
          <KenjiLogo small />
        </View>

        <View style={{ flex: 1, backgroundColor: '#05060b' }}>
          {p2pMode === 'webview' && bridgeTarget ? (
            <WebView
              source={{ uri: bridgeTarget }}
              style={{ flex: 1, backgroundColor: '#000' }}
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
            />
          ) : p2pMode === 'webview' ? (
            <WebView source={{ html: webtorHtml }} style={{ flex: 1, backgroundColor: '#05060b' }} />
          ) : (
            <View style={styles.playerMid}>
              <Ionicons name="magnet-outline" size={44} color="#38bdf8" style={{ marginBottom: 12 }} />
              <Text style={styles.playerSub}>{stream?.label || 'Stream P2P / Magnet'}</Text>
              {fallbackExternalUrl ? (
                <Text style={[styles.addonUrl, { marginTop: 10, paddingHorizontal: 16 }]} numberOfLines={2}>
                  {fallbackExternalUrl}
                </Text>
              ) : null}
            </View>
          )}
        </View>

        <View style={styles.playerFoot}>
          <View style={styles.rowBetween}>
            <TouchableOpacity
              style={[styles.secondaryCta, { backgroundColor: '#1e293b' }]}
              onPress={() => setP2pMode((m) => (m === 'webview' ? 'info' : 'webview'))}
            >
              <Text style={styles.secondaryCtaText}>
                {p2pMode === 'webview' ? 'Ver enlace' : 'Motor P2P'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.extBtn, { marginTop: 0, marginHorizontal: 8 }]}
              onPress={() => onExternalOpen({ ...stream, url: fallbackExternalUrl })}
            >
              <Ionicons name="open-outline" size={16} color="#fff" />
              <Text style={styles.primaryCtaText}>Abrir app</Text>
            </TouchableOpacity>

            {fallbackExternalUrl ? (
              <TouchableOpacity style={styles.secondaryCta} onPress={() => onCopyMagnet(fallbackExternalUrl)}>
                <Ionicons name="copy-outline" size={15} color="#fff" />
                <Text style={styles.secondaryCtaText}>Copiar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.player}>
      <View style={styles.playerHead}>
        <TouchableOpacity onPress={onClose}>
          <Ionicons name="arrow-back" size={26} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.playerTitle} numberOfLines={1}>
          {title}
        </Text>
        <KenjiLogo small />
      </View>

      <VideoView
        player={player}
        style={{ flex: 1, width: '100%', backgroundColor: '#000' }}
        nativeControls
        allowsFullscreen
        contentFit="contain"
      />

      <View style={styles.playerFoot}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {playerState}
            </Text>
            <Text style={styles.cardMeta} numberOfLines={1}>
              {stream?.label}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.secondaryCta, { backgroundColor: '#0284c7', marginRight: 8 }]}
            onPress={() => onExternalOpen({ ...stream, url: directUrl })}
          >
            <Text style={styles.secondaryCtaText}>Externo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryCta}
            onPress={() => {
              if (onProgress) onProgress(0.85);
              onClose();
            }}
          >
            <Text style={styles.secondaryCtaText}>Salir</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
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
          <Ionicons
            name={item.type === 'TV en Vivo' ? 'radio' : 'star'}
            size={11}
            color={item.type === 'TV en Vivo' ? '#38bdf8' : '#facc15'}
          />
          <Text style={[styles.ratingText, item.type === 'TV en Vivo' && { color: '#7dd3fc' }]}>
            {item.rating}
          </Text>
        </View>

        {onToggleLib && (
          <TouchableOpacity style={styles.favBtn} onPress={onToggleLib}>
            <Ionicons
              name={inLib ? 'heart' : 'heart-outline'}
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
  const [m3uPlaylists, setM3uPlaylists] = useState(DEFAULT_M3U_PLAYLISTS);
  const [bridgeUrl, setBridgeUrl] = useState('');
  const [m3uChannels, setM3uChannels] = useState([]);
  const [libraryIds, setLibraryIds] = useState(['local-1', 'local-2']);
  const [history, setHistory] = useState([]);
  const [remoteCatalog, setRemoteCatalog] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const [selectedType, setSelectedType] = useState('Todos');
  const [liveFilter, setLiveFilter] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [manualMagnet, setManualMagnet] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);
  const [resolvedStreams, setResolvedStreams] = useState([]);
  const [streamStatusNote, setStreamStatusNote] = useState('');
  const [isLoadingStreams, setIsLoadingStreams] = useState(false);
  const [playerStream, setPlayerStream] = useState(null);
  const [toast, setToast] = useState(null);
  const [heroFailed, setHeroFailed] = useState(false);

  const [addonUrl, setAddonUrl] = useState('');
  const [addonName, setAddonName] = useState('');
  const [addonType, setAddonType] = useState('Catalogo');
  const [m3uUrl, setM3uUrl] = useState('');
  const [m3uName, setM3uName] = useState('');
  const [isInstalling, setIsInstalling] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [urlSuccess, setUrlSuccess] = useState('');

  useEffect(() => {
    const hydrate = async () => {
      try {
        const [a, l, h, r, m, b] = await Promise.all([
          AsyncStorage.getItem(ADDONS_KEY),
          AsyncStorage.getItem(LIBRARY_KEY),
          AsyncStorage.getItem(HISTORY_KEY),
          AsyncStorage.getItem(REMOTE_CATALOG_KEY),
          AsyncStorage.getItem(M3U_URLS_KEY),
          AsyncStorage.getItem(BRIDGE_URL_KEY),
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
        if (m) {
          const parsed = JSON.parse(m);
          if (Array.isArray(parsed) && parsed.length > 0) setM3uPlaylists(parsed);
        }
        if (b) setBridgeUrl(b);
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
    AsyncStorage.setItem(M3U_URLS_KEY, JSON.stringify(m3uPlaylists)).catch(() => {});
  }, [m3uPlaylists, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(BRIDGE_URL_KEY, bridgeUrl).catch(() => {});
  }, [bridgeUrl, isLoaded]);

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

  const activeM3uSignature = useMemo(
    () =>
      m3uPlaylists
        .filter((m) => m.enabled)
        .map((m) => `${m.id}:${m.url}`)
        .join('|'),
    [m3uPlaylists]
  );

  const activeAddonsCount = useMemo(() => addons.filter((a) => a.enabled).length, [addons]);

  const syncCatalogAddons = useCallback(
    async (silent = false) => {
      setIsSyncing(true);
      const enabledAddons = addons.filter((a) => a.enabled);
      const enabledM3u = m3uPlaylists.filter((m) => m.enabled);

      const [perAddon, perM3u] = await Promise.all([
        enabledAddons.length > 0
          ? Promise.all(enabledAddons.map((addon) => fetchAddonCatalogItems(addon)))
          : Promise.resolve([]),
        enabledM3u.length > 0
          ? Promise.all(enabledM3u.map((pl) => fetchM3uChannels(pl)))
          : Promise.resolve([]),
      ]);

      const merged = perAddon.flat();
      const mergedM3u = perM3u.flat();
      setRemoteCatalog(merged);
      setM3uChannels(mergedM3u);
      setIsSyncing(false);

      if (!silent) {
        showToast(`${merged.length} titulos • ${mergedM3u.length} canales TV`);
      }
    },
    [addons, m3uPlaylists, showToast]
  );

  useEffect(() => {
    if (!isLoaded) return;
    syncCatalogAddons(true);
  }, [isLoaded, activeAddonSignature, activeM3uSignature, syncCatalogAddons]);

  const loadStreamsForItem = useCallback(
    async (item, sNum = 1, eNum = 1) => {
      if (!item) return;
      setIsLoadingStreams(true);
      setStreamStatusNote('');
      const baseStreams = Array.isArray(item.streams) ? [...item.streams] : [];
      const streamAddons = addons.filter((a) => addonSupportsStreams(a));
      const fetched = [];
      let checkedAddons = 0;

      if (item.stremType !== 'tv' && item.rawId && item.stremType && streamAddons.length > 0) {
        checkedAddons = streamAddons.length;
        await Promise.all(
          streamAddons.map(async (addon) => {
            const url = buildStreamEndpoint(addon.url, item.stremType, item.rawId, sNum, eNum);
            const data = await fetchJsonTimeout(url, 7000);
            const list = Array.isArray(data?.streams) ? data.streams : [];
            list.slice(0, 15).forEach((s, i) => {
              const rawUrl = typeof s?.url === 'string' ? s.url.trim() : '';
              const isHttp = /^https?:\/\//i.test(rawUrl);
              const magnetUrl = buildMagnetFromStream(s);
              const bridgeStreamUrl = !isHttp
                ? buildBridgeStreamUrl(bridgeUrl, s?.infoHash, s?.fileIdx)
                : null;
              const playableOrExternal = isHttp ? rawUrl : bridgeStreamUrl || magnetUrl;

              if (!playableOrExternal) return;

              fetched.push({
                id: `rem-${addon.id}-${i}`,
                addonId: addon.id,
                label: s.title || s.name || `${addon.name} Stream`,
                size: s.behaviorHints?.videoSize
                  ? `${(s.behaviorHints.videoSize / 1e9).toFixed(1)} GB`
                  : isHttp
                  ? 'HTTP/HLS'
                  : bridgeStreamUrl
                  ? 'Bridge HTTP'
                  : 'P2P',
                speed: addon.name,
                url: playableOrExternal,
                magnetUrl,
                infoHash: s?.infoHash || null,
                sources: s?.sources || null,
                isP2P: !isHttp && !bridgeStreamUrl,
              });
            });
          })
        );
      }

      fetched.sort((a, b) => (a.isP2P ? 1 : 0) - (b.isP2P ? 1 : 0));
      const all = [...fetched, ...baseStreams];
      setResolvedStreams(all);

      if (all.length === 0 && item.stremType !== 'tv') {
        setStreamStatusNote(
          checkedAddons === 0
            ? 'No hay addons activos en Ajustes.'
            : `Se consultaron ${checkedAddons} addon(s), pero ninguno devolvio streams para este ID (${item.rawId}).`
        );
      }
      setIsLoadingStreams(false);
    },
    [addons, bridgeUrl]
  );

  const openItemModal = (item) => {
    setSelectedItem(item);
    setSeason(1);
    setEpisode(1);
    setPlayerStream(null);
    loadStreamsForItem(item, 1, 1);
  };

  const combinedCatalog = useMemo(() => {
    const enabledIds = new Set(addons.filter((a) => a.enabled).map((a) => a.id));
    const map = new Map();
    remoteCatalog.forEach((item) => {
      if (!item?.id || map.has(item.id)) return;
      if (item.sourceAddonId && !enabledIds.has(item.sourceAddonId)) return;
      map.set(item.id, item);
    });
    m3uChannels.forEach((ch) => {
      if (!ch?.id || map.has(ch.id)) return;
      map.set(ch.id, ch);
    });
    INITIAL_CATALOG.forEach((item) => {
      if (!map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  }, [remoteCatalog, m3uChannels, addons]);

  const moviesList = useMemo(() => combinedCatalog.filter((i) => i.type === 'Pelicula'), [combinedCatalog]);
  const seriesList = useMemo(() => combinedCatalog.filter((i) => i.type === 'Serie'), [combinedCatalog]);
  const liveList = useMemo(
    () =>
      combinedCatalog
        .filter((i) => i.type === 'TV en Vivo')
        .sort((a, b) => (a.priority ?? 2) - (b.priority ?? 2)),
    [combinedCatalog]
  );

  const filteredLiveList = useMemo(() => {
    if (liveFilter === 'PR') return liveList.filter((c) => c.priority === 0);
    if (liveFilter === 'Latino') return liveList.filter((c) => c.priority <= 1);
    return liveList;
  }, [liveList, liveFilter]);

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

  const toggleAddon = (id) => setAddons((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  const removeAddon = (id) => {
    setAddons((prev) => prev.filter((a) => a.id !== id));
    showToast('Addon eliminado');
  };

  const toggleM3u = (id) => setM3uPlaylists((prev) => prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)));
  const removeM3u = (id) => {
    setM3uPlaylists((prev) => prev.filter((m) => m.id !== id));
    showToast('Lista M3U eliminada');
  };

  const handleAddM3u = () => {
    const trimmed = m3uUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      showToast('URL M3U invalida');
      return;
    }
    const newPl = {
      id: `m3u-${Date.now()}`,
      name: m3uName.trim() || 'Lista M3U',
      url: trimmed,
      enabled: true,
    };
    setM3uPlaylists((prev) => [newPl, ...prev]);
    setM3uUrl('');
    setM3uName('');
    showToast(`Lista ${newPl.name} anadida`);
  };

  const resetAddons = () => {
    setAddons(INITIAL_ADDONS);
    setM3uPlaylists(DEFAULT_M3U_PLAYLISTS);
    showToast('Addons y M3U restaurados');
  };

  const clearCache = async () => {
    setRemoteCatalog([]);
    setM3uChannels([]);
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
      showToast(exists ? 'Quitado de Lista' : 'Guardado en Lista');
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
    const resources = Array.isArray(manifest?.resources) ? manifest.resources : [];
    const newAddon = {
      id: manifest?.id || `addon-${Date.now()}`,
      name: addonName.trim() || manifest?.name || hostName,
      type: detectAddonType(resources, addonType),
      description: manifest?.description || 'Addon instalado manualmente.',
      url: trimmed,
      enabled: true,
      version: manifest?.version || '1.0.0',
      resources,
      catalogs: Array.isArray(manifest?.catalogs) ? manifest.catalogs : [],
    };
    setAddons((prev) => [newAddon, ...prev]);
    setAddonUrl('');
    setAddonName('');
    setUrlSuccess(`Instalado: ${newAddon.name}`);
  };

  const openStreamUrl = async (stream) => {
    const targetUrl = stream?.magnetUrl || stream?.url || buildMagnetFromStream(stream);
    if (!targetUrl) {
      showToast('Stream sin enlace directo');
      return;
    }
    try {
      await Linking.openURL(targetUrl);
    } catch {
      showToast('No se pudo abrir el enlace en una app externa');
    }
  };

  const copyMagnetUrl = (url) => {
    if (!url) return;
    try {
      Clipboard.setString(url);
      showToast('Enlace copiado');
    } catch {
      showToast('No se pudo copiar');
    }
  };

  const launchManualP2P = () => {
    const trimmed = manualMagnet.trim();
    if (!trimmed) {
      showToast('Pega un magnet o infoHash');
      return;
    }
    const hashMatch = trimmed.match(/btih:([a-f0-9]{40})/i) || trimmed.match(/^([a-f0-9]{40})$/i);
    const infoHash = hashMatch ? hashMatch[1].toLowerCase() : null;
    const magnetUrl = trimmed.toLowerCase().startsWith('magnet:')
      ? trimmed
      : infoHash
      ? `magnet:?xt=urn:btih:${infoHash}`
      : trimmed;
    const streamObj = {
      id: 'manual-p2p',
      label: 'Enlace P2P manual',
      url: magnetUrl,
      magnetUrl,
      infoHash,
      isP2P: true,
    };
    setSelectedItem({ title: 'Reproductor P2P' });
    setPlayerStream(streamObj);
  };

  const featured = combinedCatalog[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#05060b" />

      <View style={styles.header}>
        <KenjiLogo small />
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.syncBtn} onPress={() => syncCatalogAddons(false)} disabled={isSyncing}>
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
                placeholder="Buscar peliculas, series o canal TV..."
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
              <TouchableOpacity style={styles.hero} activeOpacity={0.92} onPress={() => openItemModal(featured)}>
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
                    <TouchableOpacity style={styles.secondaryCta} onPress={() => toggleLibrary(featured.id)}>
                      <Ionicons
                        name={libraryIds.includes(featured.id) ? 'heart' : 'heart-outline'}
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
                        {h.poster ? <Image source={{ uri: h.poster }} style={styles.fillImg} resizeMode="cover" /> : null}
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
                  <Text style={styles.railTitle}>TV en Vivo PR & Latino ({liveList.length})</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {liveList.slice(0, 20).map((item) => (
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

        {activeTab === 'buscar' && (
          <View>
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Buscar en KenjiTV</Text>
              <View style={styles.searchBar}>
                <Ionicons name="search" size={18} color="#94a3b8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Titulo, genero, addon o canal..."
                  placeholderTextColor="#64748b"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoCorrect={false}
                />
                {searchQuery ? (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={18} color="#64748b" />
                  </TouchableOpacity>
                ) : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ minHeight: 36 }}>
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
            </View>

            <Text style={styles.railTitle}>Resultados ({filteredCatalog.length})</Text>
            {filteredCatalog.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="search-outline" size={28} color="#64748b" />
                <Text style={styles.emptyText}>No se encontraron coincidencias para "{searchQuery}".</Text>
              </View>
            ) : (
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
            )}
          </View>
        )}

        {activeTab === 'peliculas' && (
          <View>
            <Text style={styles.railTitle}>Peliculas ({moviesList.length})</Text>
            <View style={styles.grid}>
              {moviesList.map((item) => (
                <PosterCard
                  key={item.id}
                  item={item}
                  inLib={libraryIds.includes(item.id)}
                  onPress={() => openItemModal(item)}
                  onToggleLib={() => toggleLibrary(item.id)}
                />
              ))}
            </View>
          </View>
        )}

        {activeTab === 'tv' && (
          <View>
            <Text style={styles.railTitle}>TV en Vivo ({filteredLiveList.length})</Text>
            <View style={styles.rowWrap}>
              {['Todos', 'PR', 'Latino'].map((f) => (
                <TouchableOpacity
                  key={f}
                  style={[styles.chip, liveFilter === f && styles.chipActive]}
                  onPress={() => setLiveFilter(f)}
                >
                  <Text style={[styles.chipText, liveFilter === f && styles.chipTextActive]}>
                    {f === 'Todos' ? 'Todos' : f === 'PR' ? 'Puerto Rico' : 'Latino'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={[styles.grid, { marginTop: 10 }]}>
              {filteredLiveList.map((item) => (
                <PosterCard
                  key={item.id}
                  item={item}
                  inLib={libraryIds.includes(item.id)}
                  onPress={() => openItemModal(item)}
                  onToggleLib={() => toggleLibrary(item.id)}
                />
              ))}
            </View>
          </View>
        )}

        {activeTab === 'p2p' && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Reproductor P2P / Magnet</Text>
            <Text style={styles.addonDesc}>
              Pega un enlace magnet o infoHash de 40 caracteres. Si configuraste un Bridge HTTP en Ajustes, intentara abrirlo adentro; si no, usa Abrir app o Copiar.
            </Text>
            <TextInput
              style={[styles.input, { marginTop: 10 }]}
              placeholder="magnet:?xt=urn:btih:... o infoHash"
              placeholderTextColor="#64748b"
              value={manualMagnet}
              onChangeText={setManualMagnet}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.rowWrap}>
              <TouchableOpacity style={styles.primaryCta} onPress={launchManualP2P}>
                <Ionicons name="play" size={15} color="#fff" />
                <Text style={styles.primaryCtaText}>Abrir en reproductor</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryCta} onPress={() => copyMagnetUrl(manualMagnet.trim())}>
                <Ionicons name="copy-outline" size={15} color="#fff" />
                <Text style={styles.secondaryCtaText}>Copiar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {activeTab === 'ajustes' && (
          <View>
            <View style={styles.panel}>
              <KenjiLogo />
              <Text style={styles.panelSub}>
                KenjiTV 1.9.5 • {remoteCatalog.length} remotos • {m3uChannels.length} TV • {activeAddonsCount} addons
              </Text>
              <View style={styles.rowWrap}>
                <TouchableOpacity style={styles.actionChip} onPress={() => syncCatalogAddons(false)}>
                  <Ionicons name="sync" size={14} color="#38bdf8" />
                  <Text style={styles.actionChipText}>Sync todo</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionChip} onPress={resetAddons}>
                  <Ionicons name="refresh" size={14} color="#e2e8f0" />
                  <Text style={styles.actionChipText}>Restaurar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionChip} onPress={clearCache}>
                  <Ionicons name="trash-bin-outline" size={14} color="#fda4af" />
                  <Text style={[styles.actionChipText, { color: '#fda4af' }]}>Limpiar cache</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Bridge HTTP P2P (opcional)</Text>
              <Text style={styles.addonDesc}>
                Si tienes un servidor HTTP que convierta infoHash en stream, pegalo aqui para reproducir P2P dentro del APK.
              </Text>
              <TextInput
                style={[styles.input, { marginTop: 8 }]}
                placeholder="https://tu-bridge.ejemplo.com"
                placeholderTextColor="#64748b"
                value={bridgeUrl}
                onChangeText={setBridgeUrl}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Lista / Favoritos ({libraryItems.length})</Text>
              {libraryItems.length === 0 ? (
                <Text style={styles.emptyText}>No tienes titulos guardados en tu lista.</Text>
              ) : (
                libraryItems.map((item) => (
                  <TouchableOpacity key={item.id} style={styles.libRow} onPress={() => openItemModal(item)}>
                    <View style={[styles.libThumb, { backgroundColor: item.color || '#1e293b' }]}>
                      {item.poster ? <Image source={{ uri: item.poster }} style={styles.fillImg} resizeMode="cover" /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{item.title}</Text>
                      <Text style={styles.cardMeta}>
                        {item.type} • {item.sourceName}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => toggleLibrary(item.id)}>
                      <Ionicons name="heart" size={20} color="#f43f5e" />
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))
              )}
            </View>

            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Listas M3U (TV en Vivo)</Text>
              {m3uPlaylists.map((pl) => (
                <View key={pl.id} style={styles.addonCard}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.addonName}>{pl.name}</Text>
                    <Text style={styles.addonUrl} numberOfLines={1}>
                      {pl.url}
                    </Text>
                  </View>
                  <View style={styles.addonRight}>
                    <Switch
                      value={pl.enabled}
                      onValueChange={() => toggleM3u(pl.id)}
                      trackColor={{ false: '#1e293b', true: '#38bdf8' }}
                      thumbColor="#fff"
                    />
                    <TouchableOpacity onPress={() => removeM3u(pl.id)} style={{ marginTop: 8 }}>
                      <Ionicons name="trash-outline" size={18} color="#94a3b8" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              <TextInput
                style={[styles.input, { marginTop: 8 }]}
                placeholder="https://ejemplo.com/lista.m3u"
                placeholderTextColor="#64748b"
                value={m3uUrl}
                onChangeText={setM3uUrl}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TextInput
                style={[styles.input, { marginTop: 8 }]}
                placeholder="Nombre de la lista (ej. PR TV)"
                placeholderTextColor="#64748b"
                value={m3uName}
                onChangeText={setM3uName}
              />
              <TouchableOpacity style={[styles.submitBtn, { backgroundColor: '#0284c7' }]} onPress={handleAddM3u}>
                <Ionicons name="tv-outline" size={17} color="#fff" />
                <Text style={styles.submitBtnText}>Anadir lista M3U</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Addons instalados ({addons.length})</Text>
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
                <Text style={styles.submitBtnText}>{isInstalling ? 'Verificando...' : 'Instalar Addon'}</Text>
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
          { id: 'buscar', label: 'Buscar', icon: 'search' },
          { id: 'peliculas', label: 'Peliculas', icon: 'film' },
          { id: 'tv', label: 'TV', icon: 'radio' },
          { id: 'p2p', label: 'P2P', icon: 'magnet' },
          { id: 'ajustes', label: 'Ajustes', icon: 'settings' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity key={tab.id} style={styles.tabItem} onPress={() => setActiveTab(tab.id)}>
              <Ionicons
                name={active ? tab.icon : `${tab.icon}-outline`}
                size={19}
                color={active ? '#f43f5e' : '#64748b'}
              />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]} numberOfLines={1}>
                {tab.label}
              </Text>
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
                    {selectedItem.poster ? <Image source={{ uri: selectedItem.poster }} style={styles.fillImg} resizeMode="cover" /> : null}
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

                {selectedItem.stremType === 'series' && (
                  <View style={styles.epBar}>
                    <View style={styles.epGroup}>
                      <Text style={styles.epLabel}>Temp {season}</Text>
                      <TouchableOpacity
                        style={styles.epBtn}
                        onPress={() => {
                          const next = Math.max(1, season - 1);
                          setSeason(next);
                          loadStreamsForItem(selectedItem, next, episode);
                        }}
                      >
                        <Text style={styles.epBtnText}>-</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.epBtn}
                        onPress={() => {
                          const next = season + 1;
                          setSeason(next);
                          loadStreamsForItem(selectedItem, next, episode);
                        }}
                      >
                        <Text style={styles.epBtnText}>+</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.epGroup}>
                      <Text style={styles.epLabel}>Ep {episode}</Text>
                      <TouchableOpacity
                        style={styles.epBtn}
                        onPress={() => {
                          const next = Math.max(1, episode - 1);
                          setEpisode(next);
                          loadStreamsForItem(selectedItem, season, next);
                        }}
                      >
                        <Text style={styles.epBtnText}>-</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.epBtn}
                        onPress={() => {
                          const next = episode + 1;
                          setEpisode(next);
                          loadStreamsForItem(selectedItem, season, next);
                        }}
                      >
                        <Text style={styles.epBtnText}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <Text style={styles.sheetLabel}>
                  {isLoadingStreams ? 'Buscando streams en addons...' : `Streams (${resolvedStreams.length})`}
                </Text>

                {isLoadingStreams ? (
                  <ActivityIndicator color="#f43f5e" style={{ marginVertical: 16 }} />
                ) : resolvedStreams.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>
                      {streamStatusNote || 'No llegaron streams para este titulo. Revisa tus addons en Ajustes.'}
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
                        {s.url || s.magnetUrl || s.infoHash ? (
                          <TouchableOpacity style={styles.extIcon} onPress={() => openStreamUrl(s)}>
                            <Ionicons name="open-outline" size={18} color="#38bdf8" />
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          onPress={() => {
                            setPlayerStream(s);
                            recordHistory(selectedItem, s, 0.25);
                          }}
                        >
                          <Ionicons
                            name={s.isP2P ? 'magnet-outline' : 'play-circle'}
                            size={28}
                            color={s.isP2P ? '#38bdf8' : '#f43f5e'}
                          />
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

      <Modal visible={!!playerStream} animationType="fade" transparent={false} onRequestClose={() => setPlayerStream(null)}>
        <KenjiVideoPlayer
          stream={playerStream}
          title={selectedItem?.title}
          bridgeUrl={bridgeUrl}
          onClose={() => setPlayerStream(null)}
          onExternalOpen={openStreamUrl}
          onCopyMagnet={copyMagnetUrl}
          onProgress={(val) => recordHistory(selectedItem, playerStream, val)}
        />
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
    paddingHorizontal: 10,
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
  addonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#05060b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 12,
    marginBottom: 10,
  },
  addonTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  addonName: { color: '#f8fafc', fontSize: 14, fontWeight: '700', marginRight: 8 },
  tag: { backgroundColor: '#172554', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  tagText: { color: '#7dd3fc', fontSize: 10, fontWeight: '700' },
  addonDesc: { color: '#94a3b8', fontSize: 12, lineHeight: 16 },
  addonUrl: { color: '#64748b', fontSize: 11, marginTop: 4 },
  addonRight: { alignItems: 'center' },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#0c111e',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 20,
  },
  emptyText: { color: '#94a3b8', fontSize: 13, textAlign: 'center', marginTop: 6 },
  libRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#05060b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 10,
    marginBottom: 10,
  },
  libThumb: { width: 52, height: 74, borderRadius: 8, overflow: 'hidden', marginRight: 12 },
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
  tabLabel: { color: '#64748b', fontSize: 10, marginTop: 2 },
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
  epBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#05060b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 8,
    marginBottom: 10,
  },
  epGroup: { flexDirection: 'row', alignItems: 'center' },
  epLabel: { color: '#e2e8f0', fontSize: 12, fontWeight: '700', marginRight: 8 },
  epBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 6,
  },
  epBtnText: { color: '#fff', fontSize: 13, fontWeight: '800' },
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
  playerMid: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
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
  playerFoot: { padding: 16, backgroundColor: '#090c16', borderTopWidth: 1, borderTopColor: '#192138' },
});
