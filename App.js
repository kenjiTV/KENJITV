import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  Switch,
  StatusBar,
  SafeAreaView,
  Platform,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ScreenOrientation from 'expo-screen-orientation';
import KenjiLogo from './KenjiLogo';
import KenjiVideoPlayer from './src/components/KenjiVideoPlayer';
import { CoilPosterImage } from './src/components/Media3CoilNative';
import { fetchM3uChannels } from './src/services/m3u';
import {
  STORAGE_KEYS,
  readWithLegacyFallback,
  buildBackupPayload,
  parseBackupPayload,
  probeEndpointHealth,
} from './src/services/configBackup';
import {
  getBaseUrl,
  buildMagnetFromStream,
  extractInfoHash,
  buildBridgeStreamUrl,
  buildStreamEndpoint,
  buildSubtitlesEndpoint,
  normalizePosterUrl,
  detectAddonType,
  addonSupportsStreams,
  addonSupportsSubtitles,
  buildCatalogEndpoint,
  fetchJsonDetailed,
  deduplicateAndSortStreams,
} from './src/services/stremio';

const SYNC_TTL_MS = 6 * 60 * 60 * 1000;
const CATALOG_TYPES = ['Todos', 'Pelicula', 'Serie', 'TV en Vivo'];
const ADDON_TYPES = ['Streams', 'Catalogo', 'Subtitulos', 'TV en Vivo'];
const STREAM_FILTERS = ['Todos', 'HTTP', 'Bridge', 'HD/4K', 'P2P'];
const AVATAR_COLORS = ['#e11d48', '#0284c7', '#7c3aed', '#0d9488', '#d97706'];

const LIVE_COUNTRY_FILTERS = [
  { id: 'Todos', label: 'Todos' },
  { id: 'PR', label: 'Puerto Rico' },
  { id: 'US', label: 'USA' },
  { id: 'Latino', label: 'Latino' },
  { id: 'ES', label: 'España' },
  { id: 'MX', label: 'México' },
  { id: 'CO', label: 'Colombia' },
  { id: 'AR', label: 'Argentina' },
  { id: 'CL', label: 'Chile' },
];

const LIVE_GENRE_FILTERS = [
  { id: 'Todos', label: 'Todo tema' },
  { id: 'Deportes', label: 'Deportes' },
  { id: 'Entretenimiento', label: 'Entretenimiento' },
  { id: 'Noticias', label: 'Noticias' },
  { id: 'Peliculas', label: 'Películas' },
  { id: 'Infantil', label: 'Infantil' },
  { id: 'Musica', label: 'Música' },
];

const DEFAULT_M3U_PLAYLISTS = [
  { id: 'iptv-latam', name: 'IPTV-Org LATAM', url: 'https://iptv-org.github.io/iptv/regions/latam.m3u', enabled: true },
  { id: 'tecnotv-master', name: 'TecnoTV Master', url: 'https://tecnotv.club/kk8t/listamaster.m3u', enabled: true },
  { id: 'tecnotv-deportes', name: 'TecnoTV Deportiva', url: 'https://tecnotv.club/kk8t/listadeportiva.m3u', enabled: true },
  { id: 'tecnotv-peliculas', name: 'TecnoTV Películas', url: 'https://tecnotv.club/kk8t/peliculas.m3u', enabled: true },
  { id: 'tecnotv-lista2', name: 'TecnoTV Lista 2', url: 'https://tecnotv.club/kk8t/lista2.m3u', enabled: true },
  { id: 'tecnotv-lista3', name: 'TecnoTV Lista 3', url: 'https://tecnotv.club/kk8t/lista3.m3u', enabled: true },
  { id: 'tecnotv-lista4', name: 'TecnoTV Lista 4', url: 'https://tecnotv.club/kk8t/lista4.m3u', enabled: true },
  { id: 'tecnotv-lista5', name: 'TecnoTV Lista 5', url: 'https://tecnotv.club/kk8t/lista5.m3u', enabled: true },
  { id: 'tecnotv-lista6', name: 'TecnoTV Lista 6', url: 'https://tecnotv.club/kk8t/lista6.m3u', enabled: true },
  { id: 'tecnotv-lista7', name: 'TecnoTV Lista 7', url: 'https://tecnotv.club/kk8t/lista7.m3u', enabled: true },
  { id: 'iptv-pr', name: 'IPTV-Org Puerto Rico', url: 'https://iptv-org.github.io/iptv/countries/pr.m3u', enabled: true },
  { id: 'iptv-us', name: 'IPTV-Org USA', url: 'https://iptv-org.github.io/iptv/countries/us.m3u', enabled: true },
  { id: 'iptv-spa', name: 'IPTV-Org Español', url: 'https://iptv-org.github.io/iptv/languages/spa.m3u', enabled: true },
];

const INITIAL_ADDONS = [
  { id: 'cinemeta', name: 'Cinemeta Catalog', type: 'Catalogo', description: 'Catalogo oficial de peliculas y series con posters y metadatos.', url: 'https://v3-cinemeta.strem.io/manifest.json', enabled: true, version: '3.0.0', resources: ['catalog', 'meta'], catalogs: [{ type: 'movie', id: 'top' }, { type: 'series', id: 'top' }] },
  { id: 'cyberflix', name: 'Cyberflix Catalog', type: 'Catalogo', description: 'Catalogos amplios de peliculas y series por plataforma y genero.', url: 'https://cyberflix.strem.fun/manifest.json', enabled: true, version: '1.0.0', resources: ['catalog'], catalogs: [] },
  { id: 'streaming-catalogs', name: 'Streaming Catalogs', type: 'Catalogo', description: 'Catalogos de servicios de streaming.', url: 'https://7a82163c306e-stremio-streaming-catalogs.baby-beamup.club/manifest.json', enabled: true, version: '1.0.0', resources: ['catalog'], catalogs: [] },
  { id: 'tmdb-catalog', name: 'TMDB Catalog', type: 'Catalogo', description: 'Catalogo TMDB de estrenos, populares y series.', url: 'https://94c8e0f71d-tmdb-catalog.strem.io/manifest.json', enabled: true, version: '1.0.0', resources: ['catalog'], catalogs: [] },
  { id: 'nuvehub-plus', name: 'NuveHub Plus', type: 'Streams', description: 'Addon personalizado NuveHub Plus.', url: 'https://plus.nuvehub.app/kG_GKyFSM4JkGSfrBlsl3c9Z0IwVbdF1K04QVsxcnvXx70UiQXfbheaDsmHPN6FF/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'addon-latam', name: 'AddonLatam', type: 'Streams', description: 'Addon de contenido latino.', url: 'https://addonlatam.duckdns.org/esV8YSx6tDqun9O6rP6D1UmZ/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'aiostreams', name: 'AIOStreams', type: 'Streams', description: 'Agregador AIOStreams configurado.', url: 'https://aiostreams-stable.forthewizards.uk/stremio/0ca31fd7-88c6-4e4d-888c-918d07be7825/eyJpIjoiUnprR3pjN1JQSlVLV2ZTZ3hwNDRXQT09IiwiZSI6IjY2cE80cDBUNnFzS3dlOXBQK1JTd1E9PSIsInQiOiJhIn0/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'torrentio-latam', name: 'Torrentio ES/LAT', type: 'Streams', description: 'Proveedores en espanol y latino con filtro de calidad.', url: 'https://torrentio.strem.fun/providers=ilcorsaronero,mejortorrent,wolfmax4k,cinecalidad,thepiratebay|language=spanish,latino|qualityfilter=threed,scr/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'peerflix', name: 'Peerflix', type: 'Streams', description: 'Addon Peerflix codificado.', url: 'https://addon.peerflix.mov/enc_BOBqVmCLWfMPIz0beJRV1D281eCdbjmLKeolWMzMmhSYl07-tWNwpa7tBeb915aMhzYnEhcxnDXB-kvM1HMffHOORVjFwdU3YNEqNI8zlwTj-08-r0MLQh6e6D2JM6QEUM5_jc-6BM-thp51GlDlcMs7zTDUv3VPG_tCLwpsA_ALMn-kPLLwH9hgAyWUBvvs4Enc1fi8jcCy8WvVNvzDmdwF-4tQkK3vPl-qgB_Xm5ZBTi-L3-awtueQcJzNDcM_Astru9WlIo_sgukZIrsxy8RQX7Uvm4glDShA/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'opensubs', name: 'OpenSubtitles Pro', type: 'Subtitulos', description: 'Subtitulos en espanol, ingles y otros idiomas.', url: 'https://opensubtitles-v3.strem.io/manifest.json', enabled: true, version: '3.1.0', resources: ['subtitles'], catalogs: [] },
  { id: 'torrentio-global', name: 'Torrentio Global', type: 'Streams', description: 'Múltiples trackers y proveedores globales.', url: 'https://torrentio.strem.fun/providers=yts,eztv,rarbg,1337x,ext,thepiratebay,kickasstorrents,torrentgalaxy,uindex,knaben,magnetdl,horriblesubs,nyaasi,animetosho,tokyotosho,anidex,nekobt,rutor,rutracker,comando,bludv,micoleaodublado,torrent9,ilcorsaronero,mejortorrent,wolfmax4k,besttorrents/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'mediafusion-elf', name: 'MediaFusion ElfHosted', type: 'Streams', description: 'Streams y eventos en vivo vía MediaFusion.', url: 'https://mediafusion.elfhosted.com/D-s4cDoakykJyG8BL1DyHRM4hBTS0ndStkhoByVkrZEqD3FXIE_HqcGsXZNG8_AsKiqFr7CAgzVRHrfOVfwTJ8QUqpo9wNiFTX0xhynKw5EDIHAJmUeuBMJvAhCgpqT-Sob5DcqHnbOxzkqUjEGkSTfWP4SySq5Z2wB9TcEan2_JpqJ21_tLa4s_THaUhM8JTJ40LeJnJouZxL9HcN02AHHxGgUx13jE8b4PU5retpII83KgKkNC0TgJbXlPjqWbYHQeFFEL-0bdG2Bg0L_q3m66jN6o4lxwvaGY1B02sfbMhlOZdDw7SB8_GQELMaVXOKAgqfjwglS2SRTQBbf542o3o_zylxw91OQuNFjBJK1TEsxBO5ph8HP3SYnKx4hGVJQJ1bxhOecweFM7v7487eLTrzuxeo69K6wJ-OWUYDiWVd40bP9Su0we4a7FfJB0bpWHiNzsQs4vgdA7Np6Lw2nYhje0sNKLN0R340pGak9i-5HNg5MpuNTb4Qpxn9qa_Diyz1g7OdT8D3uy8KCM7xFY9YnaZ3mhVUUJPUykpEbBBQ94OW2zjdLtsW18U1dnwVN9dY7I4gL1wyKHLtkZIYGJaUwhnSojSrlBmMt9JzmHZdMpTnOCkPJn8trSN4cJ-eXWvi5BP-XS_smL2a-HtdgnLu_r7HJ3gPmX8lAaN7HvwvQ6duhoGtczUNboTXqvPiirNL4rDSrf-kam9DNUuuHYF5jFhBoFnL9RAgaLHjtAiMninXd1kUreIN_Ag2V3lIyfcBZgavC_Grp8ciHzTIkvU1D4u8ceSxkOFmBbZtGsSnypJ-nwdG2wuKORfzaxyPHFjy-WO5t5i5zlvk-58REN8fyqFkdAtNFAxh2pHAsRwKCml6ihgrKlftbfwug01HCJk-kCaHg8ZjapsSAhqtn0cv2qYy2HtvBAUAdQ_E_Y_vRGWS3RonlD9NUHfAYxjPUJNsgu9nQyLGn6QzfTjrSS2nDE-FXwF4siM1n_n0uwZLZ5uyt9Wc861O0IkHM0j5a8agXFanR7XwiIxvD30QPw/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'aiostreams-elf', name: 'AIOStreams ElfHosted', type: 'Streams', description: 'Agregador AIOStreams en ElfHosted.', url: 'https://aiostreams.elfhosted.com/stremio/23cc55df-c069-4377-9f01-52d76293256c/eyJpIjoiVXNjcmVVandhQ3JmZE5DdkI2cHJzdz09IiwiZSI6ImpaOGI4VGd3V0JkT3dESXZqTUtJQUlsdG5OZzVSMnhGWmxHNnByclNzblU9IiwidCI6ImEifQ/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'stremio-latino', name: 'Stremio Latino', type: 'Catalogo', description: 'Catálogo latino para Stremio.', url: 'https://965d83ef8484-stremio-latino.baby-beamup.club/manifest.json', enabled: true, version: '1.0.0', resources: ['catalog'], catalogs: [] },
  { id: 'ltan-anime', name: 'LTAN Anime', type: 'Catalogo', description: 'Catálogo y streams de anime.', url: 'https://ltan-anime.jarvhi.com/addon/eyJhbGciOiJFZERTQSIsImtpZCI6ImVkMjU1MTktODU4ZmI0MDYifQ.eyJzdWIiOiI2YjM4N2YzMjk0M2ViNDM0ZTU1NzdmODEiLCJhdWQiOiJsdGFuLWFuaW1lIiwianRpIjoiOWYxZWNlZTMtMzcxYi00NTU2LThlZGUtOTg3N2M3YmJmMzdmIiwiaWF0IjoxNzk4ODY0NzQxLCJleHAiOjE4MDQwNDg3NDB9.z3k_mtd43qIaioXkGIrkWbfxPaluXOeRxyhoxy1C5oBpnU9ss9AkuaPXGhNFKDQcWoH6tNJquIxxXop1jY_WAw/manifest.json', enabled: true, version: '1.0.0', resources: ['catalog', 'stream'], catalogs: [] },
  { id: 'latinobox', name: 'LatinoBox', type: 'Streams', description: 'Enlaces y catálogos en español latino.', url: 'https://latinobox.daleplay.biz/c/eyJ1c2VyS2V5IjoidXNyX3AycF9lNTU3ZTg4ZWVmMTA4ZGY4ZmY0IiwidG9yYm94QXBpS2V5IjoiIiwiYWxsZGVicmlkQXBpS2V5IjoiIiwicmVhbGRlYnJpZEFwaUtleSI6IiIsInJlc29sdXRpb25zIjpbIjIxNjBwIiwiMTA4MHAiLCI3MjBwIiwiNDgwcCJdLCJtYXhTaXplR0IiOjEyMCwiYWxsb3dDYW0iOmZhbHNlLCJvbmx5Q2FjaGVkIjpmYWxzZSwiaW5jbHVkZUNhdGFsb2dzIjp0cnVlLCJsYW5nTW9kZSI6ImNhc2NhZGVfbGF0aW5vIiwidiI6Mn0/manifest.json', enabled: true, version: '1.0.0', resources: ['catalog', 'stream'], catalogs: [] },
  { id: 'hispasubs', name: 'HispaSubs', type: 'Subtitulos', description: 'Subtítulos en español.', url: 'https://hispasubs.ak-forge.workers.dev/manifest.json', enabled: true, version: '1.0.0', resources: ['subtitles'], catalogs: [] },
  { id: 'vegettoson83', name: 'Vegettoson83', type: 'Streams', description: 'Addon personalizado de streams.', url: 'https://123456.vegettoson83.workers.dev/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'comet-elf', name: 'Comet ElfHosted', type: 'Streams', description: 'Scraper rápido de streams (ES/LAT/EN).', url: 'https://comet.elfhosted.com/eyJtYXhSZXN1bHRzUGVyUmVzb2x1dGlvbiI6MCwibWF4U2l6ZSI6MCwiY2FjaGVkT25seSI6ZmFsc2UsInNvcnRDYWNoZWRVbmNhY2hlZFRvZ2V0aGVyIjpmYWxzZSwicmVtb3ZlVHJhc2giOnRydWUsInJlc3VsdEZvcm1hdCI6WyJhbGwiXSwiZGVicmlkU2VydmljZXMiOltdLCJlbmFibGVUb3JyZW50IjpmYWxzZSwiZGVkdXBsaWNhdGVTdHJlYW1zIjpmYWxzZSwic2NyYXBlRGVicmlkQWNjb3VudFRvcnJlbnRzIjpmYWxzZSwiZGVicmlkU3RyZWFtUHJveHlQYXNzd29yZCI6IiIsImxhbmd1YWdlcyI6eyJyZXF1aXJlZCI6WyJlbiIsImVzIiwibGEiXSwiYWxsb3dlZCI6WyJlbiIsImVzIiwibGEiXSwiZXhjbHVkZSI6WyJlbiIsImVzIiwibGEiXSwicHJlZmVycmVkIjpbImxhIl19LCJyZXNvbHV0aW9ucyI6e30sIm9wdGlvbnMiOnsicmVtb3ZlX3JhbmtzX3VuZGVyIjotMTAwMDAwMDAwMDAsImFsbG93X2VuZ2xpc2hfaW5fbGFuZ3VhZ2VzIjpmYWxzZSwicmVtb3ZlX3Vua25vd25fbGFuZ3VhZ2VzIjpmYWxzZX19/manifest.json', enabled: true, version: '1.0.0', resources: ['stream'], catalogs: [] },
  { id: 'netflix-catalog', name: 'Netflix Catalog', type: 'Catalogo', description: 'Catálogo de títulos de Netflix.', url: 'https://7a82163c306e-stremio-netflix-catalog-addon.baby-beamup.club/bmZ4LGRucCxhbXAsYXRwLGhibTo6OjE3OTg4NjUwNDk0NjU6MDowOg%3D%3D/manifest.json', enabled: true, version: '1.0.0', resources: ['catalog'], catalogs: [] },
];

const INITIAL_CATALOG = [
  {
    id: 'local-1',
    rawId: 'tt0816692',
    stremType: 'movie',
    sourceName: 'KenjiTV',
    title: 'Horizonte Neon',
    year: '2027',
    type: 'Pelicula',
    rating: '8.9',
    duration: '2h 14m',
    genre: 'Sci-Fi',
    color: '#172554',
    accent: '#e11d48',
    poster: 'https://images.metahub.space/poster/medium/tt0816692/img',
    backdrop: 'https://images.metahub.space/background/medium/tt0816692/img',
    description: 'En una metropolis iluminada por neones, un piloto intercepta una senal orbital que altera el rumbo de la ciudad.',
    streams: [
      {
        id: 's1',
        addonId: 'torrentio-latam',
        label: '4K HDR • Demo Directa',
        size: 'Sample',
        speed: 'Rapido',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
        isDirectHttp: true,
        isBridge: false,
        isP2P: false,
      },
    ],
  },
];

async function copyTextSafe(text) {
  if (!text) return false;
  try {
    const ExpoClipboard = require('expo-clipboard');
    if (ExpoClipboard?.setStringAsync) {
      await ExpoClipboard.setStringAsync(text);
      return true;
    }
  } catch {}
  return false;
}

function canTryInternalPlayer(stream, bridgeUrl) {
  const rawUrl = String(stream?.url || '').trim();
  if (/^https?:\/\//i.test(rawUrl)) return true;
  const infoHash = extractInfoHash(stream);
  return Boolean(bridgeUrl && /^https?:\/\//i.test(String(bridgeUrl).trim()) && infoHash);
}

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <SafeAreaView style={styles.onboardingWrap}>
          <Text style={styles.playerFallbackTitle}>Error al iniciar KenjiTV</Text>
          <Text style={[styles.cardMeta, { marginTop: 10, textAlign: 'center' }]}>
            {String(this.state.error?.message || this.state.error)}
          </Text>
          <TouchableOpacity
            style={[styles.primaryCta, { marginTop: 18 }]}
            onPress={() => this.setState({ error: null })}
          >
            <Text style={styles.primaryCtaText}>Reintentar</Text>
          </TouchableOpacity>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

class PlayerErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }
  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMsg: error?.message || 'Fallo al montar el reproductor interno',
    };
  }
  componentDidCatch(error) {
    if (this.props.onErrorCaptured) {
      this.props.onErrorCaptured(error?.message || 'Error en reproductor');
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.playerFallbackWrap}>
          <Ionicons name="warning-outline" size={42} color="#f43f5e" />
          <Text style={styles.playerFallbackTitle}>El reproductor interno no pudo abrir este enlace</Text>
          {this.state.errorMsg ? (
            <Text style={styles.cardMeta} numberOfLines={2}>
              {this.state.errorMsg}
            </Text>
          ) : null}
          <View style={styles.rowWrap}>
            <TouchableOpacity
              style={styles.secondaryCta}
              onPress={() => this.setState({ hasError: false, errorMsg: '' })}
            >
              <Ionicons name="refresh" size={16} color="#fff" />
              <Text style={styles.secondaryCtaText}>Reintentar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryCta} onPress={this.props.onExternalOpen}>
              <Ionicons name="open-outline" size={16} color="#fff" />
              <Text style={styles.primaryCtaText}>Abrir en app externa</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryCta} onPress={this.props.onClose}>
              <Text style={styles.secondaryCtaText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

function mergeByUrlOrId(savedList, defaultsList) {
  const saved = Array.isArray(savedList) ? savedList : [];
  const merged = [...saved];
  const seenIds = new Set(saved.map((x) => String(x?.id || '').toLowerCase()));
  const seenUrls = new Set(saved.map((x) => String(x?.url || '').toLowerCase().trim()));
  for (const def of defaultsList) {
    const idKey = String(def?.id || '').toLowerCase();
    const urlKey = String(def?.url || '').toLowerCase().trim();
    if (!seenIds.has(idKey) && !seenUrls.has(urlKey)) {
      merged.push(def);
      seenIds.add(idKey);
      seenUrls.add(urlKey);
    }
  }
  return merged;
}

function classifyLiveChannel(item) {
  const blob = `${item?.title || ''} ${item?.genre || ''} ${item?.sourceName || ''}`.toUpperCase();
  const playlistId = String(item?.sourceAddonId || '');

  let country = 'Latino';
  if (playlistId === 'iptv-pr' || /\bPR\b|PUERTO RICO|PRTV|WAPA|TELEMUNDO PR|WIPR|TELEONCE/.test(blob)) country = 'PR';
  else if (playlistId === 'iptv-us' || /\bUSA\b|\bUS\b|ABC |CBS |NBC |FOX |CNN|ESPN US|HBO/.test(blob)) country = 'US';
  else if (/\bSPA\b|ESPAÑA|SPAIN|ANTENA 3|TELECINCO|LA 1|MOVISTAR|TVE/.test(blob)) country = 'ES';
  else if (/\bMEX\b|MEXICO|MÉXICO|TELEVISA|AZTECA|CANAL 5/.test(blob)) country = 'MX';
  else if (/\bCOL\b|COLOMBIA|CARACOL|RCN/.test(blob)) country = 'CO';
  else if (/\bARG\b|ARGENTINA|TELEFE|TN |TYC/.test(blob)) country = 'AR';
  else if (/\bCHL\b|CHILE|CHV|MEGA|TVN/.test(blob)) country = 'CL';

  let category = 'Entretenimiento';
  if (playlistId === 'tecnotv-deportes' || /SPORT|DEPORT|ESPN|FOX SPORT|GOL|BEIN|UFC|NBA|NFL|FUTBOL|FÚTBOL|DAZN|DIRECTV SPORT/.test(blob)) category = 'Deportes';
  else if (playlistId === 'tecnotv-peliculas' || /MOVIE|PELI|CINE|HBO|TNT|CINEMAX|AMC|SONY|WARNER/.test(blob)) category = 'Peliculas';
  else if (/NEWS|NOTICI|24H|CNN|BBC|TELEMUNDO 47|FORO TV|AL ROJO VIVO/.test(blob)) category = 'Noticias';
  else if (/KIDS|INFANT|CARTOON|NICK|DISNEY|ANIME|TOON/.test(blob)) category = 'Infantil';
  else if (/MUSIC|MÚSICA|MTV|VH1|HTV|RADIO/.test(blob)) category = 'Musica';

  const priority = country === 'PR' ? 0 : ['Latino', 'MX', 'CO', 'AR', 'CL', 'ES'].includes(country) ? 1 : 2;
  return { country, category, priority };
}

function TvFocusable({ children, style, focusedStyle, onPress, onLongPress, hasTVPreferredFocus = false, disabled = false, activeOpacity = 0.88 }) {
  const [focused, setFocused] = useState(false);
  return (
    <TouchableOpacity
      activeOpacity={activeOpacity}
      disabled={disabled}
      hasTVPreferredFocus={hasTVPreferredFocus}
      onPress={onPress}
      onLongPress={onLongPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[style, focused && styles.tvFocusedBase, focused && focusedStyle]}
    >
      {children}
    </TouchableOpacity>
  );
}

function normalizeAddonManifestUrl(rawUrl) {
  let url = String(rawUrl || '').trim();
  if (!url) return '';
  if (url.toLowerCase().startsWith('stremio://')) url = 'https://' + url.slice('stremio://'.length);
  url = url.replace(/\/+$/, '');
  if (!/\/manifest\.json(\?|$)/i.test(url) && !url.includes('?')) url = `${url}/manifest.json`;
  return url;
}

function getItemKind(item) {
  const st = String(item?.stremType || '').toLowerCase();
  const tp = String(item?.type || '').toLowerCase();
  if (st === 'tv' || st === 'channel' || st === 'live' || tp === 'tv en vivo') return 'tv';
  if (st === 'series' || st === 'anime' || st === 'show' || tp === 'serie') return 'series';
  return 'movie';
}

function parseYearNumber(item) {
  const match = String(item?.year || '').match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : 0;
}

function normalizeGenreLabel(item) {
  const raw = String(item?.genre || '').trim();
  if (!raw) return item?.sourceName || 'General';
  return raw
    .replace(/\bsci-?fi\b/i, 'Sci-Fi')
    .replace(/\baction\b/i, 'Accion')
    .replace(/\baccion\b/i, 'Accion')
    .replace(/\bcomedy\b/i, 'Comedia')
    .replace(/\bcomedia\b/i, 'Comedia')
    .replace(/\bhorror\b/i, 'Terror')
    .replace(/\bterror\b/i, 'Terror')
    .replace(/\banimation\b/i, 'Animacion')
    .replace(/\banimacion\b/i, 'Animacion')
    .replace(/\bthriller\b/i, 'Suspenso')
    .replace(/\bdrama\b/i, 'Drama')
    .replace(/\badventure\b/i, 'Aventura');
}

function buildCategorySections(items, lowEndMode = false, currentYear = 2027) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const sortedByYear = [...items].sort((a, b) => parseYearNumber(b) - parseYearNumber(a));
  const recentCutoff = currentYear - 1;
  const estrenos = sortedByYear.filter((item) => parseYearNumber(item) >= recentCutoff);
  const estrenoSource = estrenos.length > 0 ? estrenos : sortedByYear;
  const estrenoItems = lowEndMode ? estrenoSource.slice(0, 250) : estrenoSource;

  const byGenre = new Map();
  for (const item of sortedByYear) {
    const genre = normalizeGenreLabel(item);
    if (!byGenre.has(genre)) byGenre.set(genre, []);
    const bucket = byGenre.get(genre);
    if (!lowEndMode || bucket.length < 400) bucket.push(item);
  }

  const genreSections = Array.from(byGenre.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, lowEndMode ? 20 : 60)
    .map(([title, data]) => ({ key: `cat-${title}`, title, data, isPremier: false }));

  return [{ key: 'estrenos', title: 'Estrenos', data: estrenoItems, isPremier: true }, ...genreSections];
}

function buildFallbackEpisodes(seasonNum = 1, count = 12) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `s${seasonNum}-e${idx + 1}`,
    season: seasonNum,
    episode: idx + 1,
    title: `Episode ${idx + 1}`,
    released: '',
    overview: 'Selecciona este episodio para buscar enlaces disponibles.',
    thumbnail: '',
  }));
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

async function fetchSeriesMetaVideos(rawId, fallbackPoster = '', sourceAddonUrl = '') {
  if (!rawId) return { seasons: [1], episodesBySeason: { 1: buildFallbackEpisodes(1) } };
  const candidateUrls = [];
  if (sourceAddonUrl) {
    const base = getBaseUrl(sourceAddonUrl);
    if (base) candidateUrls.push(`${base}/meta/series/${encodeURIComponent(rawId)}.json`);
  }
  if (rawId.startsWith('tt')) candidateUrls.push(`https://v3-cinemeta.strem.io/meta/series/${encodeURIComponent(rawId)}.json`);
  if (candidateUrls.length === 0) return { seasons: [1], episodesBySeason: { 1: buildFallbackEpisodes(1) } };

  let videos = [];
  for (const url of candidateUrls) {
    try {
      const res = await fetchJsonDetailed(url, 5000);
      const list = Array.isArray(res?.data?.meta?.videos) ? res.data.meta.videos : [];
      if (list.length > 0) { videos = list; break; }
    } catch {}
  }
  if (videos.length === 0) return { seasons: [1], episodesBySeason: { 1: buildFallbackEpisodes(1) } };

  const map = new Map();
  for (const v of videos) {
    const sNum = Number(v?.season ?? 1);
    const eNum = Number(v?.episode ?? 1);
    if (!Number.isFinite(sNum) || !Number.isFinite(eNum) || eNum <= 0) continue;
    if (!map.has(sNum)) map.set(sNum, []);
    map.get(sNum).push({
      id: v?.id || `${rawId}:${sNum}:${eNum}`,
      season: sNum,
      episode: eNum,
      title: v?.name || v?.title || `Episode ${eNum}`,
      released: String(v?.released || '').slice(0, 10),
      overview: v?.overview || v?.description || '',
      thumbnail: v?.thumbnail || fallbackPoster || '',
    });
  }
  const seasons = Array.from(map.keys()).sort((a, b) => a - b);
  const episodesBySeason = {};
  for (const s of seasons) episodesBySeason[s] = map.get(s).sort((a, b) => a.episode - b.episode);
  return { seasons: seasons.length > 0 ? seasons : [1], episodesBySeason: seasons.length > 0 ? episodesBySeason : { 1: buildFallbackEpisodes(1) } };
}

async function fetchMovieMetaDetails(rawId, fallbackItem) {
  const empty = { runtime: fallbackItem?.duration || '2h 00m', genres: [normalizeGenreLabel(fallbackItem)], cast: [], description: fallbackItem?.description || '', backdrop: fallbackItem?.backdrop || '' };
  if (!rawId || !rawId.startsWith('tt')) return empty;
  try {
    const url = `https://v3-cinemeta.strem.io/meta/movie/${encodeURIComponent(rawId)}.json`;
    const res = await fetchJsonDetailed(url, 5000);
    const meta = res?.data?.meta;
    if (!meta) return empty;
    const rawCast = Array.isArray(meta.cast) ? meta.cast : [];
    const cast = rawCast.slice(0, 8).map((person, idx) => {
      const name = typeof person === 'string' ? person : person?.name || `Actor ${idx + 1}`;
      return { id: `cast-${idx}`, name, initials: getInitials(name), color: AVATAR_COLORS[idx % AVATAR_COLORS.length] };
    });
    const genres = Array.isArray(meta.genres) && meta.genres.length > 0 ? meta.genres.slice(0, 4).map((g) => normalizeGenreLabel({ genre: g })) : empty.genres;
    return { runtime: meta.runtime || empty.runtime, genres, cast, description: meta.description || empty.description, backdrop: normalizePosterUrl(meta.background || meta.backdrop, rawId, true) || empty.backdrop };
  } catch { return empty; }
}

async function runInBatches(items, batchSize, worker) {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = items.slice(i, i + batchSize);
    const chunkRes = await Promise.allSettled(chunk.map((entry) => worker(entry)));
    for (const r of chunkRes) {
      if (r.status === 'fulfilled' && r.value != null) results.push(r.value);
    }
  }
  return results;
}

function parseM3uFallback(text, playlist, maxChannels = 2500) {
  const lines = String(text || '').split(/\r?\n/);
  const channels = [];
  let pendingMeta = null;
  for (let i = 0; i < lines.length && channels.length < maxChannels; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF')) {
      const logoMatch = line.match(/tvg-logo="([^"]+)"/i);
      const groupMatch = line.match(/group-title="([^"]+)"/i);
      const commaIdx = line.lastIndexOf(',');
      pendingMeta = { title: (commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : '') || `Canal ${channels.length + 1}`, logo: logoMatch ? logoMatch[1] : '', group: groupMatch ? groupMatch[1] : playlist.name };
      continue;
    }
    if (/^https?:\/\//i.test(line)) {
      const meta = pendingMeta || { title: `Canal ${channels.length + 1}`, logo: '', group: playlist.name };
      const baseChannel = {
        id: `m3u-${playlist.id}-${channels.length}`,
        rawId: `m3u-${channels.length}`,
        stremType: 'tv',
        sourceAddonId: playlist.id,
        sourceName: playlist.name,
        title: meta.title,
        year: 'LIVE',
        type: 'TV en Vivo',
        rating: 'LIVE',
        duration: 'Directo',
        genre: meta.group || 'IPTV',
        color: '#082f49',
        accent: '#38bdf8',
        poster: meta.logo || '',
        backdrop: meta.logo || '',
        description: `Canal IPTV de ${playlist.name}.`,
        streams: [{ id: `m3u-s-${playlist.id}-${channels.length}`, addonId: playlist.id, label: `${playlist.name} • Directo`, size: 'HLS/M3U', speed: playlist.name, url: line, isDirectHttp: true, isBridge: false, isP2P: false }],
      };
      channels.push({ ...baseChannel, ...classifyLiveChannel(baseChannel) });
      pendingMeta = null;
    }
  }
  return channels;
}

async function loadPlaylistSafe(playlist, lowEndMode) {
  const cap = lowEndMode ? 600 : 2500;
  try {
    const list = await fetchM3uChannels(playlist);
    if (Array.isArray(list) && list.length > 0) {
      const capped = list.slice(0, cap).map((ch) => ({ ...ch, sourceAddonId: ch.sourceAddonId || playlist.id, ...classifyLiveChannel({ ...ch, sourceAddonId: ch.sourceAddonId || playlist.id }) }));
      return { items: capped, status: `${capped.length} canales` };
    }
  } catch {}
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), lowEndMode ? 5500 : 7500);
    const res = await fetch(playlist.url, { signal: controller.signal, headers: { Accept: '*/*' } });
    clearTimeout(timer);
    if (!res.ok) return { items: [], status: `HTTP ${res.status}` };
    const text = await res.text();
    const parsed = parseM3uFallback(text, playlist, cap);
    return { items: parsed, status: parsed.length > 0 ? `${parsed.length} canales` : 'Vacía' };
  } catch { return { items: [], status: 'Sin conexión' }; }
}

const PosterCard = React.memo(function PosterCard({ item, onPress, onToggleLib, inLib, compact = false, isTvMode = false, lowEndMode = false, showEstrenoBadge = false }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(item.poster) && !imgFailed;
  return (
    <TvFocusable
      style={[compact ? styles.railCard : isTvMode ? styles.tvGridCard : styles.gridCard, { borderColor: showEstrenoBadge ? '#38bdf866' : (item.accent || '#e11d48') + '44' }, lowEndMode && { elevation: 0, shadowOpacity: 0 }]}
      focusedStyle={{ borderColor: '#38bdf8' }}
      onPress={() => onPress?.(item)}
    >
      <View style={[styles.posterBox, isTvMode && styles.tvPosterBox, lowEndMode && styles.lowEndPosterBox, { backgroundColor: item.color || '#111827' }]}>
        {showImage ? (
          <CoilPosterImage uri={item.poster} style={styles.fillImg} resizeMode="cover" onError={() => setImgFailed(true)} />
        ) : (
          <View style={styles.posterPlaceholder}>
            <Ionicons name="tv-outline" size={24} color="#e2e8f0" />
            <Text style={styles.placeholderTitle} numberOfLines={2}>{item.title}</Text>
          </View>
        )}
        <View style={styles.ratingPill}>
          <Ionicons name={showEstrenoBadge ? 'sparkles' : item.type === 'TV en Vivo' ? 'radio' : 'star'} size={11} color={showEstrenoBadge || item.type === 'TV en Vivo' ? '#38bdf8' : '#facc15'} />
          <Text style={[styles.ratingText, (showEstrenoBadge || item.type === 'TV en Vivo') && { color: '#7dd3fc' }]}>{showEstrenoBadge ? 'ESTRENO' : item.rating}</Text>
        </View>
        {onToggleLib && (
          <TouchableOpacity style={styles.favBtn} onPress={() => onToggleLib(item.id)}>
            <Ionicons name={inLib ? 'heart' : 'heart-outline'} size={15} color={inLib ? '#f43f5e' : '#fff'} />
          </TouchableOpacity>
        )}
        {!lowEndMode && (
          <View style={styles.sourcePill}>
            <Text style={styles.sourcePillText} numberOfLines={1}>{item.type === 'TV en Vivo' && item.category ? `${item.country || 'TV'} • ${item.category}` : item.sourceName || item.type}</Text>
          </View>
        )}
      </View>
      <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.cardMeta} numberOfLines={1}>{item.year} • {normalizeGenreLabel(item)}</Text>
    </TvFocusable>
  );
});

const CategoryHubSection = React.memo(function CategoryHubSection({ items, selectedCategory, onSelectCategory, isTvMode, lowEndMode, libraryIds, onPressItem, onToggleLib, renderGridItem, gridKey, numCols, emptyLabel }) {
  const sections = useMemo(() => buildCategorySections(items, lowEndMode), [items, lowEndMode]);
  const activeSection = useMemo(() => sections.find((s) => s.key === selectedCategory) || null, [sections, selectedCategory]);
  if (items.length === 0) return <View style={styles.emptyHub}><Text style={styles.emptyText}>{emptyLabel}</Text></View>;

  return (
    <View style={styles.body}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catFilterBar} contentContainerStyle={styles.catFilterContent}>
        <TvFocusable style={[styles.chip, !selectedCategory && styles.chipActive]} onPress={() => onSelectCategory(null)}>
          <Text style={[styles.chipText, !selectedCategory && styles.chipTextActive]}>Todas ({sections.length})</Text>
        </TvFocusable>
        {sections.map((sec) => {
          const active = selectedCategory === sec.key;
          return (
            <TvFocusable key={sec.key} style={[styles.chip, sec.isPremier && styles.premierChip, active && styles.chipActive]} onPress={() => onSelectCategory(sec.key)}>
              <Text style={[styles.chipText, sec.isPremier && styles.premierChipText, active && styles.chipTextActive]}>{sec.title} ({sec.data.length})</Text>
            </TvFocusable>
          );
        })}
      </ScrollView>

      {activeSection ? (
        <FlatList key={`${gridKey}-${activeSection.key}`} data={activeSection.data} numColumns={numCols} keyExtractor={(item) => item.id} contentContainerStyle={styles.bodyContent} columnWrapperStyle={styles.listRow} removeClippedSubviews={!isTvMode} initialNumToRender={numCols * 4} maxToRenderPerBatch={numCols * 6} windowSize={7} renderItem={renderGridItem} />
      ) : (
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} removeClippedSubviews={!isTvMode}>
          {sections.map((sec) => (
            <View key={sec.key} style={styles.railSection}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleWrap}>
                  {sec.isPremier && <Ionicons name="sparkles" size={16} color="#38bdf8" />}
                  <Text style={[styles.railTitle, sec.isPremier && styles.premierTitle]}>{sec.title} ({sec.data.length})</Text>
                </View>
                <TvFocusable onPress={() => onSelectCategory(sec.key)}><Text style={styles.seeAllText}>Ver todo</Text></TvFocusable>
              </View>
              <FlatList
                horizontal
                data={sec.data}
                keyExtractor={(item) => `${sec.key}-${item.id}`}
                showsHorizontalScrollIndicator={false}
                removeClippedSubviews={!isTvMode}
                initialNumToRender={8}
                maxToRenderPerBatch={12}
                windowSize={5}
                renderItem={({ item }) => <PosterCard item={item} compact isTvMode={isTvMode} lowEndMode={lowEndMode} showEstrenoBadge={sec.isPremier} inLib={libraryIds.includes(item.id)} onPress={onPressItem} onToggleLib={onToggleLib} />}
              />
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
});

function KenjiTvApp() {
  const [deviceMode, setDeviceMode] = useState(null);
  const [lowEndMode, setLowEndMode] = useState(false);
  const isTvMode = deviceMode === 'tv';

  const [activeTab, setActiveTab] = useState('inicio');
  const [selectedMovieCategory, setSelectedMovieCategory] = useState(null);
  const [selectedSeriesCategory, setSelectedSeriesCategory] = useState(null);
  const [addons, setAddons] = useState(INITIAL_ADDONS);
  const [addonStatusMap, setAddonStatusMap] = useState({});
  const [m3uPlaylists, setM3uPlaylists] = useState(DEFAULT_M3U_PLAYLISTS);
  const [m3uStatusMap, setM3uStatusMap] = useState({});
  const [bridgeUrl, setBridgeUrl] = useState('');
  const [m3uChannels, setM3uChannels] = useState([]);
  const [libraryIds, setLibraryIds] = useState(['local-1']);
  const [history, setHistory] = useState([]);
  const [remoteCatalog, setRemoteCatalog] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  const [selectedType, setSelectedType] = useState('Todos');
  const [liveCountryFilter, setLiveCountryFilter] = useState('Todos');
  const [liveCategoryFilter, setLiveCategoryFilter] = useState('Todos');
  const [favoriteLiveOnly, setFavoriteLiveOnly] = useState(false);
  const [streamFilter, setStreamFilter] = useState('Todos');
  const [deadStreamIds, setDeadStreamIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [manualMagnet, setManualMagnet] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);
  const [seriesSeasons, setSeriesSeasons] = useState([1]);
  const [episodesBySeason, setEpisodesBySeason] = useState({ 1: buildFallbackEpisodes(1) });
  const [movieMeta, setMovieMeta] = useState(null);
  const [expandedPlot, setExpandedPlot] = useState(false);
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);
  const [resolvedStreams, setResolvedStreams] = useState([]);
  const [resolvedSubtitles, setResolvedSubtitles] = useState([]);
  const [streamStatusNote, setStreamStatusNote] = useState('');
  const [isLoadingStreams, setIsLoadingStreams] = useState(false);
  const [playerStream, setPlayerStream] = useState(null);
  const [playerQueue, setPlayerQueue] = useState([]);
  const [playerItemSnapshot, setPlayerItemSnapshot] = useState(null);
  const [backupText, setBackupText] = useState('');
  const [isProbingHealth, setIsProbingHealth] = useState(false);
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

  const toastTimerRef = useRef(null);
  const modalTokenRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const hydrate = async () => {
      try {
        const [a, l, h, r, m, b, s, dm, le] = await Promise.all([
          readWithLegacyFallback(STORAGE_KEYS.addonsV22, STORAGE_KEYS.addonsV20, null),
          readWithLegacyFallback(STORAGE_KEYS.libraryV22, STORAGE_KEYS.libraryV20, null),
          readWithLegacyFallback(STORAGE_KEYS.historyV22, STORAGE_KEYS.historyV20, null),
          readWithLegacyFallback(STORAGE_KEYS.remoteCatalogV22, STORAGE_KEYS.remoteCatalogV20, null),
          readWithLegacyFallback(STORAGE_KEYS.m3uV22, STORAGE_KEYS.m3uV20, null),
          AsyncStorage.getItem(STORAGE_KEYS.bridgeUrl),
          AsyncStorage.getItem(STORAGE_KEYS.lastSync),
          AsyncStorage.getItem(STORAGE_KEYS.deviceMode),
          AsyncStorage.getItem(STORAGE_KEYS.lowEndMode),
        ]);
        if (!mountedRef.current) return;
        setAddons(a ? mergeByUrlOrId(a, INITIAL_ADDONS) : INITIAL_ADDONS);
        if (Array.isArray(l)) setLibraryIds(l);
        if (Array.isArray(h)) setHistory(h);
        if (Array.isArray(r)) setRemoteCatalog(r);
        setM3uPlaylists(m ? mergeByUrlOrId(m, DEFAULT_M3U_PLAYLISTS) : DEFAULT_M3U_PLAYLISTS);
        if (b) setBridgeUrl(b);
        if (s) setLastSyncAt(Number(s) || 0);
        if (dm === 'phone' || dm === 'tv') setDeviceMode(dm);
        if (le === 'true') setLowEndMode(true);
      } catch {} finally { if (mountedRef.current) setIsLoaded(true); }
    };
    hydrate();
  }, []);

  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.addonsV22, JSON.stringify(addons)).catch(() => {}); }, [addons, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.m3uV22, JSON.stringify(m3uPlaylists)).catch(() => {}); }, [m3uPlaylists, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.bridgeUrl, bridgeUrl).catch(() => {}); }, [bridgeUrl, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.libraryV22, JSON.stringify(libraryIds)).catch(() => {}); }, [libraryIds, isLoaded]);
  useEffect(() => { if (isLoaded) AsyncStorage.setItem(STORAGE_KEYS.historyV22, JSON.stringify(history)).catch(() => {}); }, [history, isLoaded]);
  useEffect(() => {
    if (!isLoaded) return;
    const cap = lowEndMode ? 2500 : 8000;
    AsyncStorage.setItem(STORAGE_KEYS.remoteCatalogV22, JSON.stringify(remoteCatalog.slice(0, cap))).catch(() => {});
  }, [remoteCatalog, isLoaded, lowEndMode]);

  useEffect(() => {
    if (!isLoaded || !deviceMode) return;
    let mounted = true;
    const syncOrientation = async () => {
      try {
        if (!mounted || !ScreenOrientation?.lockAsync) return;
        if (playerStream || isTvMode) await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        else await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      } catch {}
    };
    syncOrientation();
    return () => { mounted = false; };
  }, [playerStream, isTvMode, isLoaded, deviceMode]);

  const showToast = useCallback((msg) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const selectDeviceMode = async (mode) => {
    setDeviceMode(mode);
    try { await AsyncStorage.setItem(STORAGE_KEYS.deviceMode, mode); } catch {}
    showToast(mode === 'tv' ? 'Modo Android TV guardado' : 'Modo Celular guardado');
  };

  const toggleLowEndMode = async (val) => {
    setLowEndMode(val);
    try { await AsyncStorage.setItem(STORAGE_KEYS.lowEndMode, String(val)); } catch {}
    showToast(val ? 'Modo ahorro (gama baja) activado' : 'Modo estándar activado');
  };

  const activeAddonsCount = useMemo(() => addons.filter((a) => a.enabled).length, [addons]);

  const fetchAddonCatalogWithStatus = useCallback(
    async (addon, queryText = '') => {
      const baseUrl = getBaseUrl(addon.url);
      if (!baseUrl) return { items: [], status: 'URL inválida' };
      const manifestRes = await fetchJsonDetailed(addon.url, lowEndMode ? 4200 : 5500);
      const manifest = manifestRes.ok ? manifestRes.data : null;
      const catalogs = (Array.isArray(manifest?.catalogs) && manifest.catalogs.length > 0 ? manifest.catalogs : addon.catalogs) || [];
      if (catalogs.length === 0) return { items: [], status: manifestRes.ok ? 'Sin catálogo' : manifestRes.status || 'Error' };

      const maxCatalogs = lowEndMode ? 14 : 36;
      const maxPerPage = lowEndMode ? 120 : 300;
      const validCatalogs = catalogs.filter((c) => c?.type && c?.id).slice(0, maxCatalogs);
      let okCount = 0;

      const pageResults = await Promise.allSettled(
        validCatalogs.map(async (cat) => {
          const endpoint = buildCatalogEndpoint(addon.url, cat, queryText);
          if (!endpoint) return { cat, metas: [] };
          const catRes = await fetchJsonDetailed(endpoint, lowEndMode ? 4500 : 6000);
          if (!catRes.ok) return { cat, metas: [] };
          const metas = (Array.isArray(catRes.data?.metas) && catRes.data.metas) || (Array.isArray(catRes.data?.items) && catRes.data.items) || [];
          return { cat, metas };
        })
      );

      const results = [];
      const seen = new Set();

      for (const res of pageResults) {
        if (res.status !== 'fulfilled') continue;
        const { cat, metas } = res.value;
        if (metas.length > 0) okCount += 1;
        for (let i = 0; i < Math.min(metas.length, maxPerPage); i += 1) {
          const m = metas[i];
          const rawId = String(m?.id || m?.imdb_id || `${cat.id}-${i}`);
          const uniqueId = `${addon.id}:${cat.type}:${rawId}`;
          if (seen.has(uniqueId)) continue;
          seen.add(uniqueId);
          const rawType = String(m?.type || cat.type || '').toLowerCase();
          const isSeries = rawType === 'series' || rawType === 'anime' || rawType === 'show';
          const isLive = rawType === 'tv' || rawType === 'channel' || rawType === 'live';
          const itemBase = {
            id: uniqueId,
            rawId,
            stremType: isLive ? 'tv' : isSeries ? 'series' : 'movie',
            sourceAddonId: addon.id,
            sourceAddonUrl: addon.url,
            sourceName: manifest?.name || addon.name,
            title: m?.name || m?.title || 'Sin titulo',
            year: String(m?.releaseInfo || m?.year || '').slice(0, 4) || (isLive ? 'LIVE' : '2026'),
            type: isLive ? 'TV en Vivo' : isSeries ? 'Serie' : 'Pelicula',
            rating: String(m?.imdbRating || m?.rating || (isLive ? 'LIVE' : '8.0')),
            duration: isLive ? 'Directo' : isSeries ? 'Serie' : 'Pelicula',
            genre: Array.isArray(m?.genres) && m.genres[0] ? m.genres[0] : addon.name,
            color: isLive ? '#082f49' : isSeries ? '#1e1b4b' : '#0f172a',
            accent: isLive || isSeries ? '#38bdf8' : '#e11d48',
            poster: normalizePosterUrl(m?.poster || m?.image, rawId, false),
            backdrop: normalizePosterUrl(m?.background || m?.backdrop, rawId, true),
            description: m?.description || `Catalogo de ${addon.name}.`,
            streams: [],
          };
          results.push(isLive ? { ...itemBase, ...classifyLiveChannel(itemBase) } : itemBase);
        }
      }

      const status = results.length > 0 ? `${results.length} títulos` : okCount > 0 ? '0 títulos' : manifestRes.status || 'Error';
      return { items: results, status };
    },
    [lowEndMode]
  );

  const syncCatalogAddons = useCallback(
    async (force = false, silent = false) => {
      const now = Date.now();
      if (!force && lastSyncAt && now - lastSyncAt < SYNC_TTL_MS && (remoteCatalog.length > 0 || m3uChannels.length > 0)) return;
      setIsSyncing(true);
      const enabledAddons = addons.filter((a) => a.enabled);
      const enabledM3u = m3uPlaylists.filter((m) => m.enabled);

      const perAddon = await runInBatches(enabledAddons, lowEndMode ? 4 : 6, (addon) => fetchAddonCatalogWithStatus(addon));
      if (!mountedRef.current) return;
      const nextAddonStatus = {};
      enabledAddons.forEach((addon, idx) => { nextAddonStatus[addon.id] = perAddon[idx]?.status || 'OK'; });
      setAddonStatusMap(nextAddonStatus);
      const merged = perAddon.flatMap((x) => x?.items || []);
      if (merged.length > 0 || force) setRemoteCatalog(merged);

      const perM3u = await runInBatches(enabledM3u, lowEndMode ? 3 : 5, (pl) => loadPlaylistSafe(pl, lowEndMode));
      if (!mountedRef.current) return;
      const nextM3uStatus = {};
      enabledM3u.forEach((pl, idx) => { nextM3uStatus[pl.id] = perM3u[idx]?.status || 'OK'; });
      setM3uStatusMap(nextM3uStatus);
      const mergedM3u = perM3u.flatMap((x) => x?.items || []);
      if (mergedM3u.length > 0 || force) setM3uChannels(mergedM3u);

      setLastSyncAt(now);
      AsyncStorage.setItem(STORAGE_KEYS.lastSync, String(now)).catch(() => {});
      setIsSyncing(false);
      if (!silent) showToast(`${merged.length} titulos • ${mergedM3u.length} TV`);
    },
    [addons, m3uPlaylists, lastSyncAt, remoteCatalog.length, m3uChannels.length, lowEndMode, fetchAddonCatalogWithStatus, showToast]
  );

  useEffect(() => { if (isLoaded) syncCatalogAddons(false, true); }, [isLoaded, syncCatalogAddons]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (activeTab !== 'buscar' || q.length < 2) { setSearchResults([]); return; }
    const timer = setTimeout(async () => {
      setIsSearchingRemote(true);
      const catalogAddons = addons.filter((a) => a.enabled);
      const res = await runInBatches(catalogAddons, lowEndMode ? 3 : 5, (a) => fetchAddonCatalogWithStatus(a, q));
      if (!mountedRef.current) return;
      setSearchResults(res.flatMap((r) => r?.items || []));
      setIsSearchingRemote(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [activeTab, searchQuery, addons, fetchAddonCatalogWithStatus, lowEndMode]);

  const loadStreamsForItem = useCallback(
    async (item, sNum = 1, eNum = 1, token = modalTokenRef.current) => {
      if (!item) return;
      const kind = getItemKind(item);
      setIsLoadingStreams(true);
      setStreamStatusNote('');
      setResolvedSubtitles([]);
      const baseStreams = Array.isArray(item.streams) ? [...item.streams] : [];
      const streamAddons = addons.filter((a) => a.enabled && (addonSupportsStreams(a) || a.url === item.sourceAddonUrl));
      const subtitleAddons = lowEndMode ? [] : addons.filter((a) => a.enabled && addonSupportsSubtitles(a));
      const fetched = [];

      if (item.rawId) {
        await runInBatches(streamAddons, lowEndMode ? 3 : 5, async (addon) => {
          if (token !== modalTokenRef.current) return;
          const url = buildStreamEndpoint(addon.url, kind, item.rawId, sNum, eNum);
          if (!url) return;
          const res = await fetchJsonDetailed(url, lowEndMode ? 4000 : 5500);
          const list = Array.isArray(res?.data?.streams) ? res.data.streams : [];
          list.slice(0, lowEndMode ? 8 : 16).forEach((s, i) => {
            const rawUrl = typeof s?.url === 'string' ? s.url.trim() : '';
            const externalUrl = typeof s?.externalUrl === 'string' ? s.externalUrl.trim() : '';
            const ytUrl = s?.ytId ? `https://www.youtube.com/watch?v=${s.ytId}` : '';
            const isDirectHttp = /^https?:\/\//i.test(rawUrl);
            const magnetUrl = buildMagnetFromStream(s);
            const infoHash = extractInfoHash(s);
            const bridgeStreamUrl = !isDirectHttp ? buildBridgeStreamUrl(bridgeUrl, infoHash, s?.fileIdx) : null;
            const isBridge = Boolean(!isDirectHttp && bridgeStreamUrl);
            const playableOrExternal = isDirectHttp ? rawUrl : bridgeStreamUrl || magnetUrl || externalUrl || ytUrl;
            if (!playableOrExternal) return;

            fetched.push({
              id: `rem-${addon.id}-${i}`,
              addonId: addon.id,
              label: String(s.title || s.name || `${addon.name} Stream`).slice(0, 140),
              size: s.behaviorHints?.videoSize ? `${(s.behaviorHints.videoSize / 1e9).toFixed(1)} GB` : isDirectHttp ? 'HTTP/HLS' : isBridge ? 'Bridge HTTP' : ytUrl ? 'YouTube' : externalUrl ? 'Externo' : 'P2P',
              speed: addon.name,
              url: playableOrExternal,
              magnetUrl,
              infoHash,
              fileIdx: s?.fileIdx,
              sources: Array.isArray(s?.sources) ? s.sources.slice(0, 5) : null,
              isDirectHttp,
              isBridge,
              isP2P: !isDirectHttp && !isBridge && Boolean(magnetUrl || infoHash),
            });
          });
        });

        if (token !== modalTokenRef.current || !mountedRef.current) return;

        if (kind !== 'tv' && subtitleAddons.length > 0) {
          const subsNested = await runInBatches(subtitleAddons, 3, async (addon) => {
            if (token !== modalTokenRef.current) return [];
            const subUrl = buildSubtitlesEndpoint(addon.url, kind, item.rawId, sNum, eNum);
            const res = await fetchJsonDetailed(subUrl, 4500);
            const list = Array.isArray(res?.data?.subtitles) ? res.data.subtitles : [];
            return list.slice(0, 12).map((sub, idx) => ({ id: `sub-${addon.id}-${idx}`, lang: String(sub?.lang || 'UND').toUpperCase(), label: sub?.name || sub?.id || addon.name, url: sub?.url || '' }));
          });
          if (token === modalTokenRef.current && mountedRef.current) setResolvedSubtitles(subsNested.flat().filter((s) => Boolean(s.url)));
        }
      }

      if (token !== modalTokenRef.current || !mountedRef.current) return;
      const combined = deduplicateAndSortStreams([...baseStreams, ...fetched]);
      setResolvedStreams(combined);
      setStreamFilter('Todos');
      if (combined.length === 0) {
        setStreamStatusNote(streamAddons.length === 0 ? 'No hay addons activos en Ajustes.' : `Se consultaron ${streamAddons.length} addon(s) sin resultados para ${item.rawId}.`);
      }
      setIsLoadingStreams(false);
    },
    [addons, bridgeUrl, lowEndMode]
  );

  const openItemModal = useCallback(
    async (item) => {
      if (!item) return;
      const token = ++modalTokenRef.current;
      setSelectedItem(item);
      setPlayerStream(null);
      setPlayerQueue([]);
      setPlayerItemSnapshot(null);
      setExpandedPlot(false);
      setMovieMeta(null);
      setResolvedStreams([]);
      setStreamFilter('Todos');
      const kind = getItemKind(item);
      setSeason(1);
      setEpisode(1);

      if (kind === 'series') {
        setIsLoadingMeta(true);
        const meta = await fetchSeriesMetaVideos(item.rawId, item.backdrop || item.poster, item.sourceAddonUrl);
        if (token !== modalTokenRef.current || !mountedRef.current) return;
        setSeriesSeasons(meta.seasons);
        setEpisodesBySeason(meta.episodesBySeason);
        const defaultSeason = meta.seasons.includes(1) ? 1 : meta.seasons[0] || 1;
        const firstEp = meta.episodesBySeason[defaultSeason]?.[0]?.episode || 1;
        setSeason(defaultSeason);
        setEpisode(firstEp);
        setIsLoadingMeta(false);
        loadStreamsForItem(item, defaultSeason, firstEp, token);
      } else if (kind === 'movie') {
        setIsLoadingMeta(true);
        const meta = await fetchMovieMetaDetails(item.rawId, item);
        if (token !== modalTokenRef.current || !mountedRef.current) return;
        setMovieMeta(meta);
        setIsLoadingMeta(false);
        loadStreamsForItem(item, 1, 1, token);
      } else {
        setResolvedStreams(Array.isArray(item.streams) ? item.streams : []);
        loadStreamsForItem(item, 1, 1, token);
      }
    },
    [loadStreamsForItem]
  );

  const openStreamUrl = useCallback(async (stream) => {
    const targetUrl = stream?.magnetUrl || stream?.url || buildMagnetFromStream(stream);
    if (!targetUrl) { showToast('Stream sin enlace directo'); return; }
    try { await Linking.openURL(targetUrl); } catch { showToast('No se pudo abrir en app externa'); }
  }, [showToast]);

  const startPlayback = useCallback(
    (item, stream, queueOverride = null) => {
      if (!stream || (!stream.url && !stream.magnetUrl)) {
        showToast('Este enlace no tiene URL reproducible');
        return;
      }
      if (!canTryInternalPlayer(stream, bridgeUrl)) {
        showToast('Abriendo magnet en app externa...');
        openStreamUrl(stream);
        return;
      }
      const safeItem = item || selectedItem || { id: 'player', title: 'Reproductor', stremType: 'movie', type: 'Pelicula' };
      const nextQueue =
        Array.isArray(queueOverride) && queueOverride.length > 0
          ? queueOverride
          : Array.isArray(resolvedStreams) && resolvedStreams.length > 0
            ? resolvedStreams
            : [stream];

      setPlayerQueue(nextQueue);
      setPlayerItemSnapshot({ id: safeItem.id, title: safeItem.title, poster: safeItem.poster || '', color: safeItem.color || '#05060b', stremType: safeItem.stremType || 'movie', type: safeItem.type || 'Pelicula' });
      setPlayerStream(stream);
      setSelectedItem(null);
      if (safeItem.id) {
        setHistory((prev) => {
          const existing = prev.find((h) => h.id === safeItem.id);
          return [
            {
              id: safeItem.id,
              title: safeItem.title,
              poster: safeItem.poster || existing?.poster || '',
              color: safeItem.color || existing?.color || '#1e293b',
              streamLabel: stream?.label || existing?.streamLabel || 'Stream',
              progress: existing?.progress || 0.1,
              positionSec: existing?.positionSec || 0,
            },
            ...prev.filter((h) => h.id !== safeItem.id),
          ].slice(0, lowEndMode ? 4 : 10);
        });
      }
    },
    [selectedItem, resolvedStreams, bridgeUrl, lowEndMode, showToast, openStreamUrl]
  );

  const currentSeasonEpisodes = useMemo(() => episodesBySeason[season] || buildFallbackEpisodes(season), [episodesBySeason, season]);

  const combinedCatalog = useMemo(() => {
    const map = new Map();
    const seenM3uUrls = new Set();
    remoteCatalog.forEach((item) => { if (item?.id && !map.has(item.id)) map.set(item.id, item); });
    m3uChannels.forEach((ch) => {
      if (!ch?.id || map.has(ch.id)) return;
      const streamUrl = String(ch?.streams?.[0]?.url || '').trim().toLowerCase();
      if (streamUrl && seenM3uUrls.has(streamUrl)) return;
      if (streamUrl) seenM3uUrls.add(streamUrl);
      map.set(ch.id, ch);
    });
    INITIAL_CATALOG.forEach((item) => { if (!map.has(item.id)) map.set(item.id, item); });
    return Array.from(map.values());
  }, [remoteCatalog, m3uChannels]);

  const featured = combinedCatalog[0];
  useEffect(() => { setHeroFailed(false); }, [featured?.id]);

  const moviesList = useMemo(() => combinedCatalog.filter((i) => getItemKind(i) === 'movie'), [combinedCatalog]);
  const seriesList = useMemo(() => combinedCatalog.filter((i) => getItemKind(i) === 'series'), [combinedCatalog]);
  const liveList = useMemo(
    () => combinedCatalog.filter((i) => getItemKind(i) === 'tv').map((ch) => ({ ...ch, ...(ch.country && ch.category ? {} : classifyLiveChannel(ch)) })).sort((a, b) => (a.priority ?? 2) - (b.priority ?? 2)),
    [combinedCatalog]
  );

  const similarMovies = useMemo(() => {
    if (!selectedItem || getItemKind(selectedItem) !== 'movie') return [];
    const targetGenre = normalizeGenreLabel(selectedItem);
    const sameGenre = moviesList.filter((m) => m.id !== selectedItem.id && normalizeGenreLabel(m) === targetGenre);
    return (sameGenre.length > 0 ? sameGenre : moviesList.filter((m) => m.id !== selectedItem.id)).slice(0, lowEndMode ? 6 : 20);
  }, [selectedItem, moviesList, lowEndMode]);

  const filteredLiveList = useMemo(() => {
    const base = liveList.filter(
      (c) =>
        (liveCountryFilter === 'Todos' || c.country === liveCountryFilter) &&
        (liveCategoryFilter === 'Todos' || c.category === liveCategoryFilter) &&
        (!favoriteLiveOnly || libraryIds.includes(c.id))
    );
    return [...base].sort((a, b) => Number(libraryIds.includes(b.id)) - Number(libraryIds.includes(a.id)));
  }, [liveList, liveCountryFilter, liveCategoryFilter, favoriteLiveOnly, libraryIds]);

  const filteredStreams = useMemo(() => {
    if (streamFilter === 'Todos') return resolvedStreams;
    return resolvedStreams.filter((s) => {
      const blob = `${s.label || ''} ${s.size || ''}`.toLowerCase();
      if (streamFilter === 'HTTP') return Boolean(s.isDirectHttp);
      if (streamFilter === 'Bridge') return Boolean(s.isBridge);
      if (streamFilter === 'HD/4K') return /4k|2160|1080|hdr/.test(blob);
      if (streamFilter === 'P2P') return Boolean(s.isP2P);
      return true;
    });
  }, [resolvedStreams, streamFilter]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = q.length >= 2 && searchResults.length > 0 ? searchResults : combinedCatalog;
    return base.filter((item) => (selectedType === 'Todos' || item.type === selectedType) && (!q || item.title.toLowerCase().includes(q) || item.genre.toLowerCase().includes(q) || (item.sourceName || '').toLowerCase().includes(q)));
  }, [combinedCatalog, searchResults, searchQuery, selectedType]);

  const libraryItems = useMemo(() => combinedCatalog.filter((i) => libraryIds.includes(i.id)), [combinedCatalog, libraryIds]);

  const selectedKind = selectedItem ? getItemKind(selectedItem) : 'movie';
  const playerKind = playerItemSnapshot ? getItemKind(playerItemSnapshot) : 'movie';
  const activeMovieGenres = movieMeta?.genres || [normalizeGenreLabel(selectedItem || {})];
  const activeCast = (movieMeta?.cast || []).slice(0, lowEndMode ? 4 : 8);

  const nextEpisodeInfo = useMemo(() => {
    if (playerKind !== 'series') return null;
    const list = episodesBySeason[season] || [];
    const idx = list.findIndex((ep) => ep.episode === episode);
    if (idx >= 0 && idx + 1 < list.length) {
      return { season, episode: list[idx + 1].episode };
    }
    const sIdx = seriesSeasons.indexOf(season);
    if (sIdx >= 0 && sIdx + 1 < seriesSeasons.length) {
      const nextS = seriesSeasons[sIdx + 1];
      const firstEp = episodesBySeason[nextS]?.[0]?.episode || 1;
      return { season: nextS, episode: firstEp };
    }
    return null;
  }, [playerKind, episodesBySeason, season, episode, seriesSeasons]);

  const toggleAddon = (id) => setAddons((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  const removeAddon = (id) => { setAddons((prev) => prev.filter((a) => a.id !== id)); showToast('Addon eliminado'); };
  const toggleM3u = (id) => setM3uPlaylists((prev) => prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)));
  const removeM3u = (id) => { setM3uPlaylists((prev) => prev.filter((m) => m.id !== id)); showToast('Lista M3U eliminada'); };

  const handleAddM3u = async () => {
    const trimmed = m3uUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) { showToast('URL M3U invalida'); return; }
    const newPl = { id: `m3u-${Date.now()}`, name: m3uName.trim() || 'Lista M3U', url: trimmed, enabled: true };
    setM3uPlaylists((prev) => [newPl, ...prev]);
    setM3uUrl(''); setM3uName('');
    showToast('Cargando M3U...');
    const res = await loadPlaylistSafe(newPl, lowEndMode);
    setM3uStatusMap((prev) => ({ ...prev, [newPl.id]: res.status }));
    if (res.items.length > 0) { setM3uChannels((prev) => [...res.items, ...prev]); showToast(`${res.items.length} canales cargados`); }
    else showToast(`M3U: ${res.status}`);
  };

  const resetAddons = () => { setAddons(INITIAL_ADDONS); setM3uPlaylists(DEFAULT_M3U_PLAYLISTS); showToast('Addons y M3U restaurados'); };
  const clearCache = async () => {
    setRemoteCatalog([]); setM3uChannels([]); setHistory([]); setDeadStreamIds([]); setLastSyncAt(0);
    await Promise.all([AsyncStorage.removeItem(STORAGE_KEYS.remoteCatalogV22), AsyncStorage.removeItem(STORAGE_KEYS.historyV22), AsyncStorage.removeItem(STORAGE_KEYS.lastSync)]).catch(() => {});
    showToast('Cache limpiada');
  };

  const handleExportBackup = useCallback(async () => {
    const payload = buildBackupPayload({ addons, m3uPlaylists, bridgeUrl, libraryIds, history, deviceMode, lowEndMode });
    setBackupText(payload);
    const copied = await copyTextSafe(payload);
    showToast(copied ? 'JSON generado y copiado' : 'JSON generado (cópialo del cuadro)');
  }, [addons, m3uPlaylists, bridgeUrl, libraryIds, history, deviceMode, lowEndMode, showToast]);

  const handleCopyDiagnostics = useCallback(async () => {
    const summary = [
      'KenjiTV 1.23.0',
      `Modo: ${isTvMode ? 'TV' : 'Celular'} | Ahorro: ${lowEndMode ? 'ON' : 'OFF'}`,
      `Addons activos: ${activeAddonsCount}/${addons.length} | M3U: ${m3uPlaylists.filter((m) => m.enabled).length}/${m3uPlaylists.length}`,
      `Catálogo: ${moviesList.length} pelis, ${seriesList.length} series, ${liveList.length} TV`,
      `Streams caídos sesión: ${deadStreamIds.length}`,
    ].join('\n');
    setBackupText(summary);
    const copied = await copyTextSafe(summary);
    showToast(copied ? 'Diagnóstico copiado' : 'Diagnóstico listo en el cuadro');
  }, [isTvMode, lowEndMode, activeAddonsCount, addons.length, m3uPlaylists, moviesList.length, seriesList.length, liveList.length, deadStreamIds.length, showToast]);

  const handleImportBackup = useCallback(() => {
    try {
      const imported = parseBackupPayload(backupText);
      if (imported.addons) setAddons(imported.addons);
      if (imported.m3uPlaylists) setM3uPlaylists(imported.m3uPlaylists);
      if (typeof imported.bridgeUrl === 'string') setBridgeUrl(imported.bridgeUrl);
      if (imported.libraryIds) setLibraryIds(imported.libraryIds);
      if (imported.history) setHistory(imported.history);
      if (imported.deviceMode) setDeviceMode(imported.deviceMode);
      setLowEndMode(imported.lowEndMode);
      showToast('Respaldo JSON restaurado');
    } catch {
      showToast('JSON inválido: revisa el texto pegado');
    }
  }, [backupText, showToast]);

  const handleProbeHealth = useCallback(async () => {
    if (isProbingHealth) return;
    setIsProbingHealth(true);
    showToast('Probando salud de addons y M3U...');
    const nextAddonStatus = { ...addonStatusMap };
    const nextM3uStatus = { ...m3uStatusMap };
    await runInBatches(addons, 4, async (addon) => {
      const res = await probeEndpointHealth(addon.url, 4500);
      nextAddonStatus[addon.id] = res.label;
    });
    await runInBatches(m3uPlaylists, 4, async (pl) => {
      const res = await probeEndpointHealth(pl.url, 4500);
      nextM3uStatus[pl.id] = res.label;
    });
    if (!mountedRef.current) return;
    setAddonStatusMap(nextAddonStatus);
    setM3uStatusMap(nextM3uStatus);
    setIsProbingHealth(false);
    showToast('Diagnóstico de salud completado');
  }, [isProbingHealth, addons, m3uPlaylists, addonStatusMap, m3uStatusMap, showToast]);

  const toggleLibrary = useCallback((id) => {
    setLibraryIds((prev) => {
      const exists = prev.includes(id);
      showToast(exists ? 'Quitado de Lista' : 'Guardado en Lista');
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  }, [showToast]);

  const recordHistory = (item, stream, progressOrMeta = 0.25) => {
    if (!item?.id) return;
    const metaObj = typeof progressOrMeta === 'object' && progressOrMeta !== null ? progressOrMeta : null;
    const nextProgress = metaObj ? Number(metaObj.progress) || 0.25 : Number(progressOrMeta) || 0.25;
    const positionSec = metaObj ? Number(metaObj.positionSec) || 0 : 0;
    setHistory((prev) => {
      const rest = prev.filter((h) => h.id !== item.id);
      if (nextProgress >= 0.93) return rest.slice(0, lowEndMode ? 4 : 10);
      const existing = prev.find((h) => h.id === item.id);
      return [
        {
          id: item.id,
          title: item.title,
          poster: item.poster || existing?.poster || '',
          color: item.color || existing?.color || '#1e293b',
          streamLabel: stream?.label || existing?.streamLabel || 'Stream',
          progress: nextProgress,
          positionSec: positionSec || existing?.positionSec || 0,
        },
        ...rest,
      ].slice(0, lowEndMode ? 4 : 10);
    });
  };

  const handleInstallAddon = async () => {
    setUrlError(''); setUrlSuccess('');
    const normalized = normalizeAddonManifestUrl(addonUrl);
    if (!/^https?:\/\//i.test(normalized)) { setUrlError('Usa una URL valida con http://, https:// o stremio://'); return; }
    if (addons.some((a) => a.url.toLowerCase() === normalized.toLowerCase())) { setUrlError('Ese addon ya esta instalado.'); return; }
    setIsInstalling(true);
    const res = await fetchJsonDetailed(normalized, 6500);
    setIsInstalling(false);
    if (!res?.ok || !res?.data || typeof res.data !== 'object') {
      setUrlError('No se pudo leer un manifest JSON válido desde esa URL.');
      return;
    }
    const manifest = res.data;
    const hostName = normalized.replace(/^https?:\/\//i, '').split('/')[0];
    const resources = Array.isArray(manifest?.resources) ? manifest.resources : [];
    const newAddon = {
      id: manifest?.id || `addon-${Date.now()}`,
      name: addonName.trim() || manifest?.name || hostName,
      type: detectAddonType(resources, addonType),
      description: manifest?.description || 'Addon instalado manualmente.',
      url: normalized,
      enabled: true,
      version: manifest?.version || '1.0.0',
      resources,
      catalogs: Array.isArray(manifest?.catalogs) ? manifest.catalogs : [],
    };
    setAddons((prev) => [newAddon, ...prev]);
    setAddonUrl(''); setAddonName('');
    setUrlSuccess(`Instalado: ${newAddon.name}`);
  };

  const copyMagnetUrl = async (url) => {
    if (!url) return;
    const copied = await copyTextSafe(url);
    showToast(copied ? 'Enlace copiado' : 'Usa Abrir app para copiar/abrir');
  };

  const launchManualP2P = () => {
    const trimmed = manualMagnet.trim();
    if (!trimmed) { showToast('Pega un magnet o infoHash'); return; }
    const hashMatch = trimmed.match(/btih:([a-f0-9]{40})/i) || trimmed.match(/^([a-f0-9]{40})$/i);
    const infoHash = hashMatch ? hashMatch[1].toLowerCase() : null;
    const magnetUrl = trimmed.toLowerCase().startsWith('magnet:') ? trimmed : infoHash ? `magnet:?xt=urn:btih:${infoHash}` : trimmed;
    setResolvedSubtitles([]);
    startPlayback(
      { id: 'manual-p2p', title: 'Reproductor P2P', stremType: 'tv', type: 'TV en Vivo' },
      { id: 'manual-p2p', label: 'Enlace P2P manual', url: magnetUrl, magnetUrl, infoHash, isP2P: true },
      [{ id: 'manual-p2p', label: 'Enlace P2P manual', url: magnetUrl, magnetUrl, infoHash, isP2P: true }]
    );
  };

  const renderGridItem = useCallback(
    ({ item }) => <PosterCard item={item} isTvMode={isTvMode} lowEndMode={lowEndMode} inLib={libraryIds.includes(item.id)} onPress={openItemModal} onToggleLib={toggleLibrary} />,
    [isTvMode, lowEndMode, libraryIds, openItemModal, toggleLibrary]
  );

  if (isLoaded && !deviceMode) {
    return (
      <SafeAreaView style={styles.onboardingWrap}>
        <StatusBar barStyle="light-content" backgroundColor="#05060b" />
        <KenjiLogo />
        <Text style={styles.onboardingTitle}>¿Dónde usarás KenjiTV?</Text>
        <Text style={styles.onboardingSub}>Guardaremos tu preferencia para este dispositivo. Podrás cambiarla en Ajustes.</Text>
        <View style={styles.onboardingRow}>
          <TvFocusable style={styles.modeCard} onPress={() => selectDeviceMode('phone')}>
            <Ionicons name="phone-portrait-outline" size={38} color="#f43f5e" />
            <Text style={styles.modeTitle}>Celular</Text>
            <Text style={styles.modeDesc}>Interfaz táctil, pestañas inferiores y giro automático.</Text>
          </TvFocusable>
          <TvFocusable style={[styles.modeCard, styles.modeCardTv]} hasTVPreferredFocus onPress={() => selectDeviceMode('tv')}>
            <Ionicons name="tv-outline" size={38} color="#38bdf8" />
            <Text style={styles.modeTitle}>Android TV</Text>
            <Text style={styles.modeDesc}>Vista horizontal, control remoto / D-pad y tarjetas amplias.</Text>
          </TvFocusable>
        </View>
      </SafeAreaView>
    );
  }

  const tabs = [
    { id: 'inicio', label: 'Inicio', icon: 'home' },
    { id: 'buscar', label: 'Buscar', icon: 'search' },
    { id: 'peliculas', label: 'Pelis', icon: 'film' },
    { id: 'series', label: 'Series', icon: 'tv' },
    { id: 'tv', label: 'TV', icon: 'radio' },
    { id: 'p2p', label: 'P2P', icon: 'magnet' },
    { id: 'ajustes', label: 'Ajustes', icon: 'settings' },
  ];

  const numCols = isTvMode ? 4 : 2;
  const gridKey = `${isTvMode ? 'tv' : 'ph'}-${lowEndMode ? 'low' : 'std'}-${numCols}`;
  const activeMovieGenres = movieMeta?.genres || [normalizeGenreLabel(selectedItem || {})];
  const activeCast = (movieMeta?.cast || []).slice(0, lowEndMode ? 4 : 8);

  const closePlayer = () => {
    setPlayerStream(null);
    setPlayerItemSnapshot(null);
    setPlayerQueue([]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#05060b" />

      <View style={styles.header}>
        <KenjiLogo small />
        {isTvMode && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tvNavScroll}>
            {tabs.map((tab, idx) => {
              const active = activeTab === tab.id;
              return (
                <TvFocusable key={tab.id} hasTVPreferredFocus={idx === 0} style={[styles.tvNavPill, active && styles.tvNavPillActive]} onPress={() => setActiveTab(tab.id)}>
                  <Ionicons name={active ? tab.icon : `${tab.icon}-outline`} size={15} color={active ? '#fff' : '#94a3b8'} />
                  <Text style={[styles.tvNavText, active && styles.tvNavTextActive]}>{tab.label}</Text>
                </TvFocusable>
              );
            })}
          </ScrollView>
        )}
        <View style={styles.headerActions}>
          <TvFocusable style={styles.syncBtn} onPress={() => syncCatalogAddons(true, false)} disabled={isSyncing}>
            {isSyncing ? <ActivityIndicator size="small" color="#38bdf8" /> : <Ionicons name="sync" size={14} color="#38bdf8" />}
            <Text style={styles.syncText}>Sync</Text>
          </TvFocusable>
          <View style={styles.badge}><View style={styles.dot} /><Text style={styles.badgeText}>{activeAddonsCount}</Text></View>
        </View>
      </View>

      {activeTab === 'inicio' && (
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} removeClippedSubviews={!isTvMode}>
          {featured && (
            <TvFocusable style={[styles.hero, isTvMode && styles.tvHero]} onPress={() => openItemModal(featured)}>
              {featured.backdrop && !heroFailed && !lowEndMode ? <CoilPosterImage uri={featured.backdrop} style={styles.fillImg} resizeMode="cover" onError={() => setHeroFailed(true)} /> : null}
              <View style={styles.heroScrim} />
              <View style={styles.heroContent}>
                <View style={styles.heroPill}><Text style={styles.heroPillText}>DESTACADO • {featured.sourceName}</Text></View>
                <Text style={styles.heroTitle}>{featured.title}</Text>
                <Text style={styles.heroMeta}>{featured.year} • {featured.genre} • ★ {featured.rating}</Text>
                <View style={styles.heroBtnRow}>
                  <View style={styles.primaryCta}><Ionicons name="play" size={15} color="#fff" /><Text style={styles.primaryCtaText}>Ver streams</Text></View>
                  <TvFocusable style={styles.secondaryCta} onPress={() => toggleLibrary(featured.id)}>
                    <Ionicons name={libraryIds.includes(featured.id) ? 'heart' : 'heart-outline'} size={15} color="#fff" />
                    <Text style={styles.secondaryCtaText}>Lista</Text>
                  </TvFocusable>
                </View>
              </View>
            </TvFocusable>
          )}
          {history.length > 0 && (
            <View style={styles.railSection}>
              <Text style={styles.railTitle}>Continuar viendo</Text>
              <FlatList horizontal data={history} keyExtractor={(h) => h.id} showsHorizontalScrollIndicator={false} removeClippedSubviews={!isTvMode} renderItem={({ item: h }) => (
                <TvFocusable style={styles.historyCard} onPress={() => { const found = combinedCatalog.find((c) => c.id === h.id); if (found) openItemModal(found); }}>
                  <View style={[styles.historyThumb, { backgroundColor: h.color || '#1e293b' }]}>{h.poster && !lowEndMode ? <CoilPosterImage uri={h.poster} style={styles.fillImg} resizeMode="cover" /> : null}</View>
                  <View style={styles.historyBarBg}>
                    <View style={[styles.historyBarFill, { width: `${Math.round((Number(h.progress) || 0.1) * 100)}%` }]} />
                  </View>
                  <Text style={styles.cardTitle} numberOfLines={1}>{h.title}</Text>
                </TvFocusable>
              )} />
            </View>
          )}
          <View style={styles.railSection}>
            <Text style={styles.railTitle}>Estrenos ({buildCategorySections(moviesList, lowEndMode)[0]?.data?.length || 0})</Text>
            <FlatList horizontal data={buildCategorySections(moviesList, lowEndMode)[0]?.data || []} keyExtractor={(item) => `home-estrenos-${item.id}`} showsHorizontalScrollIndicator={false} removeClippedSubviews={!isTvMode} renderItem={({ item }) => <PosterCard item={item} compact isTvMode={isTvMode} lowEndMode={lowEndMode} showEstrenoBadge inLib={libraryIds.includes(item.id)} onPress={openItemModal} onToggleLib={toggleLibrary} />} />
          </View>
          <View style={styles.railSection}>
            <Text style={styles.railTitle}>Series ({seriesList.length})</Text>
            <FlatList horizontal data={seriesList.slice(0, lowEndMode ? 15 : 40)} keyExtractor={(item) => item.id} showsHorizontalScrollIndicator={false} removeClippedSubviews={!isTvMode} renderItem={({ item }) => <PosterCard item={item} compact isTvMode={isTvMode} lowEndMode={lowEndMode} inLib={libraryIds.includes(item.id)} onPress={openItemModal} onToggleLib={toggleLibrary} />} />
          </View>
        </ScrollView>
      )}

      {activeTab === 'buscar' && (
        <View style={styles.body}>
          <View style={[styles.panel, { margin: 14, marginBottom: 6 }]}>
            <View style={styles.searchBar}>
              <Ionicons name="search" size={18} color="#94a3b8" />
              <TextInput style={styles.searchInput} placeholder="Titulo, genero, addon o canal..." placeholderTextColor="#64748b" value={searchQuery} onChangeText={setSearchQuery} autoCorrect={false} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ minHeight: 36 }}>
              {CATALOG_TYPES.map((type) => (
                <TvFocusable key={type} style={[styles.chip, selectedType === type && styles.chipActive]} onPress={() => setSelectedType(type)}>
                  <Text style={[styles.chipText, selectedType === type && styles.chipTextActive]}>{type}</Text>
                </TvFocusable>
              ))}
            </ScrollView>
          </View>
          {isSearchingRemote ? <ActivityIndicator color="#38bdf8" style={{ marginVertical: 16 }} /> : <FlatList key={`${gridKey}-search`} data={filteredCatalog} numColumns={numCols} keyExtractor={(item) => item.id} contentContainerStyle={styles.bodyContent} columnWrapperStyle={styles.listRow} removeClippedSubviews={!isTvMode} renderItem={renderGridItem} />}
        </View>
      )}

      {activeTab === 'peliculas' && <CategoryHubSection items={moviesList} selectedCategory={selectedMovieCategory} onSelectCategory={setSelectedMovieCategory} isTvMode={isTvMode} lowEndMode={lowEndMode} libraryIds={libraryIds} onPressItem={openItemModal} onToggleLib={toggleLibrary} renderGridItem={renderGridItem} gridKey={`${gridKey}-movies`} numCols={numCols} emptyLabel="No hay películas cargadas todavía. Pulsa Sync en Ajustes." />}
      {activeTab === 'series' && <CategoryHubSection items={seriesList} selectedCategory={selectedSeriesCategory} onSelectCategory={setSelectedSeriesCategory} isTvMode={isTvMode} lowEndMode={lowEndMode} libraryIds={libraryIds} onPressItem={openItemModal} onToggleLib={toggleLibrary} renderGridItem={renderGridItem} gridKey={`${gridKey}-series`} numCols={numCols} emptyLabel="No hay series cargadas todavía. Pulsa Sync en Ajustes." />}

      {activeTab === 'tv' && (
        <View style={styles.body}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catFilterBar} contentContainerStyle={styles.catFilterContent}>
            <TvFocusable style={[styles.chip, favoriteLiveOnly && styles.chipActive]} onPress={() => setFavoriteLiveOnly((v) => !v)}>
              <Text style={[styles.chipText, favoriteLiveOnly && styles.chipTextActive]}>Favoritos</Text>
            </TvFocusable>
            {LIVE_COUNTRY_FILTERS.map((f) => <TvFocusable key={f.id} style={[styles.chip, liveCountryFilter === f.id && styles.chipActive]} onPress={() => setLiveCountryFilter(f.id)}><Text style={[styles.chipText, liveCountryFilter === f.id && styles.chipTextActive]}>{f.label}</Text></TvFocusable>)}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catFilterBar} contentContainerStyle={styles.catFilterContent}>
            {LIVE_GENRE_FILTERS.map((g) => <TvFocusable key={g.id} style={[styles.chip, styles.premierChip, liveCategoryFilter === g.id && styles.chipActive]} onPress={() => setLiveCategoryFilter(g.id)}><Text style={[styles.chipText, styles.premierChipText, liveCategoryFilter === g.id && styles.chipTextActive]}>{g.label}</Text></TvFocusable>)}
          </ScrollView>
          <FlatList key={`${gridKey}-tv-${liveCountryFilter}-${liveCategoryFilter}-${favoriteLiveOnly ? 'fav' : 'all'}`} data={filteredLiveList} numColumns={numCols} keyExtractor={(item) => item.id} contentContainerStyle={styles.bodyContent} columnWrapperStyle={styles.listRow} removeClippedSubviews={!isTvMode} renderItem={renderGridItem} />
        </View>
      )}

      {activeTab === 'p2p' && (
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Reproductor P2P / Magnet</Text>
            <TextInput style={styles.input} placeholder="magnet:?xt=urn:btih:... o infoHash" placeholderTextColor="#64748b" value={manualMagnet} onChangeText={setManualMagnet} autoCapitalize="none" autoCorrect={false} />
            <View style={styles.rowWrap}>
              <TvFocusable style={styles.primaryCta} onPress={launchManualP2P}><Ionicons name="play" size={15} color="#fff" /><Text style={styles.primaryCtaText}>Abrir en reproductor</Text></TvFocusable>
              <TvFocusable style={styles.secondaryCta} onPress={() => copyMagnetUrl(manualMagnet.trim())}><Ionicons name="copy-outline" size={15} color="#fff" /><Text style={styles.secondaryCtaText}>Copiar</Text></TvFocusable>
            </View>
          </View>
        </ScrollView>
      )}

      {activeTab === 'ajustes' && (
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Modo de dispositivo y rendimiento</Text>
            <Text style={styles.panelSub}>Actual: {isTvMode ? 'Android TV' : 'Celular'}</Text>
            <View style={styles.rowWrap}>
              <TvFocusable style={[styles.chip, !isTvMode && styles.chipActive]} onPress={() => selectDeviceMode('phone')}><Text style={[styles.chipText, !isTvMode && styles.chipTextActive]}>Celular</Text></TvFocusable>
              <TvFocusable style={[styles.chip, isTvMode && styles.chipActive]} onPress={() => selectDeviceMode('tv')}><Text style={[styles.chipText, isTvMode && styles.chipTextActive]}>Android TV</Text></TvFocusable>
            </View>
            <View style={[styles.addonCard, { marginTop: 12 }]}>
              <View style={{ flex: 1, paddingRight: 10 }}><Text style={styles.addonName}>Modo ahorro (Gama baja)</Text><Text style={styles.addonUrl}>Limita RAM, lotes de red y fondos pesados</Text></View>
              <Switch value={lowEndMode} onValueChange={toggleLowEndMode} trackColor={{ false: '#1e293b', true: '#0284c7' }} thumbColor="#fff" />
            </View>
          </View>
          <View style={styles.panel}>
            <KenjiLogo />
            <Text style={styles.panelSub}>KenjiTV 1.23.0 • {moviesList.length} pelis • {seriesList.length} series • {liveList.length} TV</Text>
            <View style={styles.rowWrap}>
              <TvFocusable style={styles.actionChip} onPress={() => syncCatalogAddons(true, false)}><Ionicons name="sync" size={14} color="#38bdf8" /><Text style={styles.actionChipText}>Sync todo</Text></TvFocusable>
              <TvFocusable style={styles.actionChip} onPress={resetAddons}><Ionicons name="refresh" size={14} color="#e2e8f0" /><Text style={styles.actionChipText}>Restaurar</Text></TvFocusable>
              <TvFocusable style={styles.actionChip} onPress={clearCache}><Ionicons name="trash-bin-outline" size={14} color="#fda4af" /><Text style={[styles.actionChipText, { color: '#fda4af' }]}>Limpiar cache</Text></TvFocusable>
            </View>
          </View>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Respaldo JSON y salud</Text>
            <View style={styles.rowWrap}>
              <TvFocusable style={styles.actionChip} onPress={handleExportBackup}><Ionicons name="download-outline" size={14} color="#4ade80" /><Text style={styles.actionChipText}>Exportar JSON</Text></TvFocusable>
              <TvFocusable style={styles.actionChip} onPress={handleImportBackup}><Ionicons name="cloud-upload-outline" size={14} color="#38bdf8" /><Text style={styles.actionChipText}>Importar JSON</Text></TvFocusable>
              <TvFocusable style={styles.actionChip} onPress={handleCopyDiagnostics}><Ionicons name="clipboard-outline" size={14} color="#a78bfa" /><Text style={styles.actionChipText}>Copiar diagnóstico</Text></TvFocusable>
              <TvFocusable style={styles.actionChip} onPress={handleProbeHealth} disabled={isProbingHealth}>
                {isProbingHealth ? <ActivityIndicator size="small" color="#fbbf24" /> : <Ionicons name="pulse-outline" size={14} color="#fbbf24" />}
                <Text style={styles.actionChipText}>Probar salud</Text>
              </TvFocusable>
            </View>
            <TextInput
              style={[styles.input, { marginTop: 10, minHeight: 92, textAlignVertical: 'top' }]}
              placeholder="Pega aquí un JSON de respaldo para restaurar o pulsa Exportar JSON..."
              placeholderTextColor="#64748b"
              value={backupText}
              onChangeText={setBackupText}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Bridge HTTP P2P (opcional)</Text>
            <TextInput style={styles.input} placeholder="https://tu-bridge.ejemplo.com" placeholderTextColor="#64748b" value={bridgeUrl} onChangeText={setBridgeUrl} autoCapitalize="none" autoCorrect={false} />
          </View>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Estado de Addons ({addons.length})</Text>
            {addons.map((addon) => (
              <View key={addon.id} style={styles.addonCard}>
                <View style={{ flex: 1, paddingRight: 10 }}><Text style={styles.addonName}>{addon.name} • {addonStatusMap[addon.id] || 'Listo'}</Text><Text style={styles.addonUrl} numberOfLines={1}>{addon.url}</Text></View>
                <Switch value={addon.enabled} onValueChange={() => toggleAddon(addon.id)} trackColor={{ false: '#1e293b', true: '#e11d48' }} thumbColor="#fff" />
                <TouchableOpacity onPress={() => removeAddon(addon.id)} style={{ marginLeft: 8 }}><Ionicons name="trash-outline" size={18} color="#94a3b8" /></TouchableOpacity>
              </View>
            ))}
          </View>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Instalar Addon</Text>
            <TextInput style={styles.input} placeholder="https://... o stremio://.../manifest.json" placeholderTextColor="#64748b" value={addonUrl} onChangeText={setAddonUrl} autoCapitalize="none" autoCorrect={false} />
            <TextInput style={[styles.input, { marginTop: 8 }]} placeholder="Nombre opcional" placeholderTextColor="#64748b" value={addonName} onChangeText={setAddonName} />
            <View style={styles.rowWrap}>{ADDON_TYPES.map((t) => <TvFocusable key={t} style={[styles.chip, addonType === t && styles.chipActive]} onPress={() => setAddonType(t)}><Text style={[styles.chipText, addonType === t && styles.chipTextActive]}>{t}</Text></TvFocusable>)}</View>
            {urlError ? <Text style={styles.errorText}>{urlError}</Text> : null}
            {urlSuccess ? <Text style={styles.okText}>{urlSuccess}</Text> : null}
            <TvFocusable style={styles.submitBtn} onPress={handleInstallAddon} disabled={isInstalling}><Text style={styles.submitBtnText}>{isInstalling ? 'Verificando...' : 'Instalar Addon'}</Text></TvFocusable>
          </View>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Listas M3U ({m3uPlaylists.length})</Text>
            {m3uPlaylists.map((pl) => (
              <View key={pl.id} style={styles.addonCard}>
                <View style={{ flex: 1, paddingRight: 10 }}><Text style={styles.addonName} numberOfLines={1}>{pl.name} • {m3uStatusMap[pl.id] || 'Listo'}</Text><Text style={styles.addonUrl} numberOfLines={1}>{pl.url}</Text></View>
                <Switch value={pl.enabled} onValueChange={() => toggleM3u(pl.id)} />
                <TouchableOpacity onPress={() => removeM3u(pl.id)} style={{ marginLeft: 8 }}><Ionicons name="trash-outline" size={18} color="#94a3b8" /></TouchableOpacity>
              </View>
            ))}
            <TextInput style={styles.input} placeholder="https://ejemplo.com/lista.m3u" placeholderTextColor="#64748b" value={m3uUrl} onChangeText={setM3uUrl} autoCapitalize="none" />
            <TextInput style={[styles.input, { marginTop: 8 }]} placeholder="Nombre" placeholderTextColor="#64748b" value={m3uName} onChangeText={setM3uName} />
            <TvFocusable style={[styles.submitBtn, { backgroundColor: '#0284c7' }]} onPress={handleAddM3u}><Text style={styles.submitBtnText}>Anadir lista M3U</Text></TvFocusable>
          </View>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Lista ({libraryItems.length})</Text>
            {libraryItems.map((item) => (
              <TvFocusable key={item.id} style={styles.libRow} onPress={() => openItemModal(item)}>
                <Text style={[styles.cardTitle, { flex: 1 }]}>{item.title}</Text>
                <TouchableOpacity onPress={() => toggleLibrary(item.id)}><Ionicons name="heart" size={18} color="#f43f5e" /></TouchableOpacity>
              </TvFocusable>
            ))}
          </View>
        </ScrollView>
      )}

      {toast ? <View style={styles.toast}><Text style={styles.toastText}>{toast}</Text></View> : null}

      {!isTvMode && (
        <View style={styles.tabBar}>
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity key={tab.id} style={styles.tabItem} onPress={() => setActiveTab(tab.id)}>
                <Ionicons name={active ? tab.icon : `${tab.icon}-outline`} size={18} color={active ? '#f43f5e' : '#64748b'} />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <Modal visible={!!selectedItem && !playerStream} animationType={lowEndMode ? 'none' : 'slide'} transparent onRequestClose={() => { modalTokenRef.current += 1; setSelectedItem(null); }}>
        <View style={styles.modalBg}>
          <View style={styles.sheet}>
            {selectedItem && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 14 }}>
                {!lowEndMode && (movieMeta?.backdrop || selectedItem.backdrop) ? (
                  <View style={styles.sheetBackdropWrap}><CoilPosterImage uri={movieMeta?.backdrop || selectedItem.backdrop} style={styles.fillImg} resizeMode="cover" /><View style={styles.sheetBackdropScrim} /></View>
                ) : null}
                <View style={styles.detailTopRow}>
                  {selectedItem.poster ? <View style={styles.detailMiniPoster}><CoilPosterImage uri={selectedItem.poster} style={styles.fillImg} resizeMode="cover" /></View> : null}
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.sheetTitle} numberOfLines={2}>{selectedItem.title}</Text>
                    <Text style={styles.cardMeta}>{selectedItem.year} • {selectedKind === 'series' ? `${seriesSeasons.length} Seasons` : movieMeta?.runtime || selectedItem.duration} • ★ {selectedItem.rating}</Text>
                    <Text style={styles.detailGenresLine} numberOfLines={1}>{activeMovieGenres.join(' • ')}</Text>
                  </View>
                  <TvFocusable onPress={() => { modalTokenRef.current += 1; setSelectedItem(null); }}><Ionicons name="close" size={24} color="#94a3b8" /></TvFocusable>
                </View>

                <View style={styles.heroBtnRow}>
                  <TvFocusable
                    hasTVPreferredFocus={isTvMode}
                    style={[styles.primaryCta, { flex: 1, justifyContent: 'center', paddingVertical: 12 }]}
                    onPress={() => {
                      const firstPlayable = filteredStreams.find((st) => st?.url || st?.magnetUrl) || resolvedStreams.find((st) => st?.url || st?.magnetUrl);
                      if (firstPlayable) startPlayback(selectedItem, firstPlayable, resolvedStreams);
                      else loadStreamsForItem(selectedItem, season, episode, modalTokenRef.current);
                    }}
                  >
                    <Ionicons name="play" size={16} color="#fff" />
                    <Text style={styles.primaryCtaText}>{selectedKind === 'series' ? `Play Episodes (S${season}:E${episode})` : selectedKind === 'movie' ? 'Play Movie' : 'Ver en Vivo'}</Text>
                  </TvFocusable>
                  <TvFocusable style={[styles.secondaryCta, { paddingVertical: 12 }]} onPress={() => toggleLibrary(selectedItem.id)}>
                    <Ionicons name={libraryIds.includes(selectedItem.id) ? 'heart' : 'heart-outline'} size={16} color="#fff" />
                    <Text style={styles.secondaryCtaText}>Library</Text>
                  </TvFocusable>
                </View>

                {selectedKind === 'movie' && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={styles.detailPlot} numberOfLines={expandedPlot ? undefined : 3}>{movieMeta?.description || selectedItem.description}</Text>
                    {(movieMeta?.description || selectedItem.description || '').length > 120 ? <TvFocusable onPress={() => setExpandedPlot((prev) => !prev)}><Text style={styles.readMoreText}>{expandedPlot ? 'Show less' : 'Read more'}</Text></TvFocusable> : null}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                      {activeMovieGenres.map((g) => <View key={`genre-${g}`} style={styles.genrePill}><Text style={styles.genrePillText}>{g}</Text></View>)}
                    </ScrollView>
                    {activeCast.length > 0 && (
                      <View style={{ marginTop: 14 }}>
                        <Text style={styles.detailSectionTitle}>Cast</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                          {activeCast.map((actor) => <View key={actor.id} style={styles.castCard}><View style={[styles.castAvatar, { backgroundColor: actor.color }]}><Text style={styles.castInitials}>{actor.initials}</Text></View><Text style={styles.castName} numberOfLines={2}>{actor.name}</Text></View>)}
                        </ScrollView>
                      </View>
                    )}
                    {similarMovies.length > 0 && (
                      <View style={{ marginTop: 14 }}>
                        <Text style={styles.detailSectionTitle}>Similar Content</Text>
                        <FlatList horizontal data={similarMovies} keyExtractor={(sim) => `sim-${sim.id}`} showsHorizontalScrollIndicator={false} removeClippedSubviews={!isTvMode} renderItem={({ item: sim }) => <PosterCard item={sim} compact isTvMode={isTvMode} lowEndMode={lowEndMode} inLib={libraryIds.includes(sim.id)} onPress={openItemModal} onToggleLib={toggleLibrary} />} />
                      </View>
                    )}
                  </View>
                )}

                {selectedKind === 'series' && (
                  <View style={{ marginTop: 12, marginBottom: 8 }}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                      {seriesSeasons.map((sNum) => {
                        const active = sNum === season;
                        return <TvFocusable key={`season-${sNum}`} style={[styles.seasonChip, active && styles.seasonChipActive]} onPress={() => { setSeason(sNum); const firstEp = episodesBySeason[sNum]?.[0]?.episode || 1; setEpisode(firstEp); loadStreamsForItem(selectedItem, sNum, firstEp, modalTokenRef.current); }}><Text style={[styles.seasonChipText, active && styles.seasonChipTextActive]}>Season {sNum}</Text></TvFocusable>;
                      })}
                    </ScrollView>
                    {isLoadingMeta ? <ActivityIndicator color="#38bdf8" style={{ marginVertical: 10 }} /> : (
                      <FlatList horizontal data={currentSeasonEpisodes} keyExtractor={(ep) => String(ep.id)} showsHorizontalScrollIndicator={false} removeClippedSubviews={!isTvMode} renderItem={({ item: ep }) => {
                        const selected = ep.episode === episode;
                        return (
                          <TvFocusable style={[styles.epCard, selected && styles.epCardActive]} onPress={() => { setEpisode(ep.episode); loadStreamsForItem(selectedItem, season, ep.episode, modalTokenRef.current); }}>
                            <View style={styles.epThumb}>{ep.thumbnail && !lowEndMode ? <CoilPosterImage uri={ep.thumbnail} style={styles.fillImg} resizeMode="cover" /> : <View style={styles.posterPlaceholder}><Ionicons name="film-outline" size={20} color="#94a3b8" /></View>}</View>
                            <View style={styles.epMetaRow}><Text style={styles.epCode}>EP {ep.episode}</Text><Text style={styles.epDate}>{ep.released || ''}</Text></View>
                            <Text style={styles.streamTitle} numberOfLines={1}>{ep.title}</Text>
                            <Text style={styles.cardMeta} numberOfLines={2}>{ep.overview}</Text>
                          </TvFocusable>
                        );
                      }} />
                    )}
                  </View>
                )}

                {isLoadingStreams ? <ActivityIndicator color="#f43f5e" style={{ marginVertical: 12 }} /> : resolvedStreams.length === 0 ? <Text style={styles.emptyText}>{streamStatusNote || 'Sin streams.'}</Text> : (
                  <View style={{ marginTop: 12 }}>
                    <Text style={styles.detailSectionTitle}>Streams disponibles ({filteredStreams.length}/{resolvedStreams.length})</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                      {STREAM_FILTERS.map((f) => (
                        <TvFocusable key={f} style={[styles.chip, streamFilter === f && styles.chipActive]} onPress={() => setStreamFilter(f)}>
                          <Text style={[styles.chipText, streamFilter === f && styles.chipTextActive]}>{f}</Text>
                        </TvFocusable>
                      ))}
                    </ScrollView>
                    {filteredStreams.map((s) => (
                      <View key={s.id} style={styles.streamRow}>
                        <TvFocusable style={{ flex: 1 }} onPress={() => startPlayback(selectedItem, s, resolvedStreams)}><Text style={styles.streamTitle} numberOfLines={2}>{s.label}</Text><Text style={styles.cardMeta}>{s.size} • {s.speed}</Text></TvFocusable>
                        <TvFocusable onPress={() => openStreamUrl(s)} style={styles.extIcon}><Ionicons name="open-outline" size={18} color="#38bdf8" /></TvFocusable>
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={!!playerStream} animationType="none" transparent={false} supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']} onRequestClose={closePlayer}>
        {playerStream ? (
          <PlayerErrorBoundary
            key={playerStream?.id || playerStream?.url}
            onExternalOpen={() => openStreamUrl(playerStream)}
            onClose={closePlayer}
          >
            <KenjiVideoPlayer
              stream={playerStream}
              streamQueue={playerQueue}
              deadStreamIds={deadStreamIds}
              title={playerItemSnapshot?.title || 'Reproductor'}
              addonBadge={playerStream?.speed ? String(playerStream.speed).toUpperCase() : ''}
              episodeLabel={playerKind === 'series' ? `S${season}:E${episode}` : ''}
              hasNextEpisode={Boolean(nextEpisodeInfo)}
              bridgeUrl={bridgeUrl}
              subtitles={resolvedSubtitles}
              initialPositionSec={history.find((h) => h.id === playerItemSnapshot?.id)?.positionSec || 0}
              autoFailoverEnabled={!lowEndMode}
              onMarkStreamDead={(key) => setDeadStreamIds((prev) => (prev.includes(key) ? prev : [...prev, key]))}
              onNextEpisode={() => {
                if (!nextEpisodeInfo || !playerItemSnapshot) return;
                setSeason(nextEpisodeInfo.season);
                setEpisode(nextEpisodeInfo.episode);
                setDeadStreamIds([]);
                const nextItem = combinedCatalog.find((c) => c.id === playerItemSnapshot.id) || playerItemSnapshot;
                closePlayer();
                openItemModal(nextItem);
              }}
              onSwitchStream={(nextStream) => setPlayerStream(nextStream)}
              onClose={closePlayer}
              onExternalOpen={openStreamUrl}
              onCopyMagnet={copyMagnetUrl}
              onProgress={(val) => recordHistory(playerItemSnapshot, playerStream, val)}
            />
          </PlayerErrorBoundary>
        ) : null}
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <RootErrorBoundary>
      <KenjiTvApp />
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#05060b', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 8 : 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, backgroundColor: '#090c16' },
  tvNavScroll: { flex: 1, marginHorizontal: 12 },
  tvNavPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#111827', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginRight: 8, gap: 5, borderWidth: 1.5, borderColor: 'transparent' },
  tvNavPillActive: { backgroundColor: '#e11d48' },
  tvNavText: { color: '#94a3b8', fontSize: 12, fontWeight: '700' },
  tvNavTextActive: { color: '#fff' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  syncBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#082f49', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, marginRight: 8, borderWidth: 1.5, borderColor: 'transparent' },
  syncText: { color: '#7dd3fc', fontSize: 12, fontWeight: '700', marginLeft: 4 },
  badge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#111827', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#22c55e', marginRight: 5 },
  badgeText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  body: { flex: 1 },
  bodyContent: { padding: 14, paddingBottom: 32 },
  listRow: { justifyContent: 'space-between' },
  catFilterBar: { maxHeight: 46, marginTop: 6 },
  catFilterContent: { paddingHorizontal: 14, alignItems: 'center' },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  premierChip: { borderWidth: 1, borderColor: '#0284c7' },
  premierChipText: { color: '#7dd3fc' },
  premierTitle: { color: '#7dd3fc' },
  seeAllText: { color: '#38bdf8', fontSize: 12, fontWeight: '700' },
  emptyHub: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0e1424', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 10 },
  searchInput: { flex: 1, color: '#f8fafc', marginLeft: 8, fontSize: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: '#0e1424', marginRight: 8, borderWidth: 1.5, borderColor: 'transparent' },
  chipActive: { backgroundColor: '#e11d48' },
  chipText: { color: '#94a3b8', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#fff' },
  seasonChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: '#1e293b', marginRight: 8, borderWidth: 1.5, borderColor: 'transparent' },
  seasonChipActive: { backgroundColor: '#f8fafc' },
  seasonChipText: { color: '#cbd5e1', fontSize: 13, fontWeight: '700' },
  seasonChipTextActive: { color: '#05060b' },
  epCard: { width: 215, backgroundColor: '#05060b', borderRadius: 12, padding: 8, marginRight: 10, borderWidth: 1.5, borderColor: '#1e293b' },
  epCardActive: { borderColor: '#e11d48' },
  epThumb: { height: 104, borderRadius: 8, overflow: 'hidden', backgroundColor: '#111827', marginBottom: 6 },
  epMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  epCode: { color: '#f43f5e', fontSize: 11, fontWeight: '800' },
  epDate: { color: '#94a3b8', fontSize: 10 },
  hero: { height: 220, borderRadius: 18, overflow: 'hidden', backgroundColor: '#111827', marginBottom: 18, justifyContent: 'flex-end', borderWidth: 1.5, borderColor: 'transparent' },
  tvHero: { height: 270 },
  fillImg: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  heroScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(5,6,11,0.72)' },
  heroContent: { padding: 16 },
  heroPill: { alignSelf: 'flex-start', backgroundColor: '#e11d48', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginBottom: 6 },
  heroPillText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  heroMeta: { color: '#cbd5e1', fontSize: 12, marginBottom: 10 },
  heroBtnRow: { flexDirection: 'row' },
  primaryCta: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e11d48', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, marginRight: 8, borderWidth: 1.5, borderColor: 'transparent' },
  primaryCtaText: { color: '#fff', fontWeight: '700', fontSize: 13, marginLeft: 6 },
  secondaryCta: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: 'transparent' },
  secondaryCtaText: { color: '#fff', fontWeight: '700', fontSize: 13, marginLeft: 5 },
  railSection: { marginBottom: 18 },
  railTitle: { color: '#f8fafc', fontSize: 17, fontWeight: '700' },
  railCard: { width: 134, backgroundColor: '#0c111e', borderRadius: 14, padding: 6, marginRight: 10, borderWidth: 1.5 },
  gridCard: { width: '48.5%', backgroundColor: '#0c111e', borderRadius: 14, padding: 6, marginBottom: 14, borderWidth: 1.5 },
  tvGridCard: { width: '23.8%', backgroundColor: '#0c111e', borderRadius: 14, padding: 6, marginBottom: 14, borderWidth: 1.5 },
  posterBox: { height: 182, borderRadius: 10, overflow: 'hidden', marginBottom: 7 },
  tvPosterBox: { height: 210 },
  lowEndPosterBox: { height: 158 },
  posterPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  placeholderTitle: { color: '#f8fafc', fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  ratingPill: { position: 'absolute', top: 6, left: 6, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.75)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  ratingText: { color: '#facc15', fontSize: 11, fontWeight: '700', marginLeft: 3 },
  favBtn: { position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.75)', padding: 5, borderRadius: 8 },
  sourcePill: { position: 'absolute', bottom: 6, left: 6, right: 6, backgroundColor: 'rgba(5,6,11,0.82)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  sourcePillText: { color: '#bae6fd', fontSize: 10, fontWeight: '700' },
  cardTitle: { color: '#f1f5f9', fontSize: 13, fontWeight: '700' },
  cardMeta: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  historyCard: { width: 150, backgroundColor: '#0c111e', borderRadius: 12, padding: 6, marginRight: 10, borderWidth: 1.5, borderColor: 'transparent' },
  historyThumb: { height: 84, borderRadius: 8, overflow: 'hidden', marginBottom: 6 },
  historyBarBg: { height: 3, backgroundColor: '#1e293b', borderRadius: 2, overflow: 'hidden', marginBottom: 4 },
  historyBarFill: { height: 3, backgroundColor: '#e11d48' },
  panel: { backgroundColor: '#0c111e', borderRadius: 14, padding: 16, marginBottom: 14 },
  panelTitle: { color: '#f8fafc', fontSize: 16, fontWeight: '700', marginBottom: 10 },
  panelSub: { color: '#94a3b8', fontSize: 12, marginTop: 8 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  actionChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#111827', borderWidth: 1.5, borderColor: '#334155', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8, marginBottom: 6 },
  actionChipText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700', marginLeft: 6 },
  addonCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#05060b', borderRadius: 12, padding: 12, marginBottom: 8 },
  addonName: { color: '#f8fafc', fontSize: 13, fontWeight: '700' },
  addonUrl: { color: '#64748b', fontSize: 11 },
  libRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderRadius: 8, borderWidth: 1.5, borderColor: 'transparent' },
  input: { backgroundColor: '#05060b', color: '#f8fafc', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  errorText: { color: '#fda4af', fontSize: 12, marginTop: 8 },
  okText: { color: '#4ade80', fontSize: 12, marginTop: 8 },
  submitBtn: { backgroundColor: '#e11d48', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 12, borderWidth: 1.5, borderColor: 'transparent' },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  toast: { position: 'absolute', bottom: 70, alignSelf: 'center', backgroundColor: '#111827', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  toastText: { color: '#f8fafc', fontSize: 12, fontWeight: '700' },
  tabBar: { flexDirection: 'row', backgroundColor: '#090c16', paddingVertical: 8 },
  tabItem: { flex: 1, alignItems: 'center' },
  tabLabel: { color: '#64748b', fontSize: 10, marginTop: 2 },
  tabLabelActive: { color: '#f43f5e', fontWeight: '700' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', backgroundColor: '#0c111e', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, overflow: 'hidden' },
  sheetBackdropWrap: { height: 125, borderRadius: 14, overflow: 'hidden', marginBottom: 12, backgroundColor: '#05060b' },
  sheetBackdropScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(5,6,11,0.55)' },
  detailTopRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  detailMiniPoster: { width: 64, height: 92, borderRadius: 10, overflow: 'hidden', marginRight: 12, backgroundColor: '#111827', borderWidth: 1, borderColor: '#e11d4866' },
  detailGenresLine: { color: '#7dd3fc', fontSize: 11, fontWeight: '600', marginTop: 4 },
  detailPlot: { color: '#cbd5e1', fontSize: 13, lineHeight: 19 },
  readMoreText: { color: '#38bdf8', fontSize: 12, fontWeight: '700', marginTop: 4 },
  genrePill: { backgroundColor: '#111827', borderWidth: 1, borderColor: '#1e293b', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginRight: 8 },
  genrePillText: { color: '#e2e8f0', fontSize: 11, fontWeight: '700' },
  detailSectionTitle: { color: '#f8fafc', fontSize: 14, fontWeight: '800', marginBottom: 8 },
  castCard: { width: 78, alignItems: 'center', marginRight: 12 },
  castAvatar: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  castInitials: { color: '#fff', fontSize: 16, fontWeight: '800' },
  castName: { color: '#cbd5e1', fontSize: 11, textAlign: 'center', fontWeight: '600' },
  sheetTitle: { color: '#fff', fontSize: 18, fontWeight: '800', flex: 1, marginRight: 8 },
  emptyText: { color: '#94a3b8', fontSize: 13, textAlign: 'center', marginVertical: 12 },
  streamRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#05060b', borderRadius: 10, padding: 12, marginBottom: 8 },
  streamTitle: { color: '#f8fafc', fontSize: 13, fontWeight: '700' },
  extIcon: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1.5, borderColor: 'transparent' },
  playerFallbackWrap: { flex: 1, backgroundColor: '#05060b', alignItems: 'center', justifyContent: 'center', padding: 24 },
  playerFallbackTitle: { color: '#f8fafc', fontSize: 16, fontWeight: '700', marginTop: 12, textAlign: 'center' },
  onboardingWrap: { flex: 1, backgroundColor: '#05060b', alignItems: 'center', justifyContent: 'center', padding: 24 },
  onboardingTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 18, textAlign: 'center' },
  onboardingSub: { color: '#94a3b8', fontSize: 13, marginTop: 8, marginBottom: 24, textAlign: 'center', maxWidth: 460 },
  onboardingRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
  modeCard: { width: 220, backgroundColor: '#0c111e', borderRadius: 18, padding: 20, borderWidth: 2, borderColor: '#334155', alignItems: 'center' },
  modeCardTv: { borderColor: '#0284c7' },
  modeTitle: { color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 12 },
  modeDesc: { color: '#94a3b8', fontSize: 12, textAlign: 'center', marginTop: 6 },
  tvFocusedBase: { borderColor: '#38bdf8', borderWidth: 2.5, backgroundColor: '#132038', transform: [{ scale: 1.03 }], zIndex: 10 },
});
