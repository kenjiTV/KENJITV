import React, { useState, useMemo, useEffect } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import KenjiLogo from './KenjiLogo';

const ADDONS_KEY = '@kenjitv_addons_v1';
const LIBRARY_KEY = '@kenjitv_library_v1';

const INITIAL_ADDONS = [
  {
    id: 'torrentio',
    name: 'KenjiStream 4K',
    type: 'Streams',
    description: 'Enlaces HD y 4K ultrarrapidos desde servidores comunitarios.',
    url: 'https://kenjistream.addon/manifest.json',
    enabled: true,
    version: '2.4.0',
  },
  {
    id: 'cinemeta',
    name: 'CineCatalog ES',
    type: 'Catalogo',
    description: 'Metadatos, sinopsis y posters actualizados en espanol.',
    url: 'https://cinecatalog.addon/manifest.json',
    enabled: true,
    version: '1.8.2',
  },
  {
    id: 'opensubs',
    name: 'OpenSubtitles Pro',
    type: 'Subtitulos',
    description: 'Subtitulos sincronizados en espanol, ingles y japones.',
    url: 'https://opensubs.addon/manifest.json',
    enabled: true,
    version: '3.1.0',
  },
  {
    id: 'livetv',
    name: 'KenjiTV Live',
    type: 'TV en Vivo',
    description: 'Canales de noticias, deportes y entretenimiento en directo.',
    url: 'https://kenjilive.addon/manifest.json',
    enabled: false,
    version: '1.2.5',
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
    description:
      'En una metropolis sumergida en luces de neon, un piloto descubre una senal oculta en la red de satelites.',
    streams: [
      { id: 's1', addonId: 'torrentio', label: '4K HDR • Latino / Original', size: '6.4 GB', speed: 'Rapido' },
      { id: 's2', addonId: 'torrentio', label: '1080p Full HD • Sub Espanol', size: '2.1 GB', speed: 'Muy rapido' },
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
    description:
      'Dos jovenes programadores crean una app capaz de predecir el futuro de la ciudad durante 24 horas.',
    streams: [
      { id: 's3', addonId: 'torrentio', label: '1080p WEB-DL • Audio Dual', size: '1.1 GB', speed: 'Muy rapido' },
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
    description:
      'Una ingeniera de radio intercepta una transmision de rescate desde una estacion abandonada en el Artico.',
    streams: [
      { id: 's5', addonId: 'torrentio', label: '4K Dolby • Espanol', size: '5.8 GB', speed: 'Rapido' },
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
    description:
      'Transmision continua de tecnologia, cine, estrenos y cultura streaming.',
    streams: [
      { id: 's6', addonId: 'livetv', label: 'HLS 1080p • En Vivo', size: 'Live', speed: 'Baja latencia' },
    ],
  },
];

const ADDON_TYPES = ['Streams', 'Catalogo', 'Subtitulos', 'TV en Vivo'];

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

export default function App() {
  const [activeTab, setActiveTab] = useState('inicio');
  const [addons, setAddons] = useState(INITIAL_ADDONS);
  const [libraryIds, setLibraryIds] = useState(['1', '2']);
  const [isLoaded, setIsLoaded] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [playerStream, setPlayerStream] = useState(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [toast, setToast] = useState(null);

  const [addonUrl, setAddonUrl] = useState('');
  const [addonName, setAddonName] = useState('');
  const [addonType, setAddonType] = useState('Streams');
  const [isInstalling, setIsInstalling] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [urlSuccess, setUrlSuccess] = useState('');

  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const [savedAddons, savedLibrary] = await Promise.all([
          AsyncStorage.getItem(ADDONS_KEY),
          AsyncStorage.getItem(LIBRARY_KEY),
        ]);
        if (savedAddons) {
          const parsed = JSON.parse(savedAddons);
          if (Array.isArray(parsed)) setAddons(parsed);
        }
        if (savedLibrary) {
          const parsedLib = JSON.parse(savedLibrary);
          if (Array.isArray(parsedLib)) setLibraryIds(parsedLib);
        }
      } catch (err) {
        console.log('Error cargando AsyncStorage:', err);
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

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 2800);
  };

  const activeAddonsCount = addons.filter((a) => a.enabled).length;

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return INITIAL_CATALOG.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.genre.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const libraryItems = INITIAL_CATALOG.filter((item) => libraryIds.includes(item.id));

  const toggleAddon = (id) => {
    setAddons((prev) =>
      prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
    );
  };

  const removeAddon = (id) => {
    setAddons((prev) => prev.filter((a) => a.id !== id));
    showToast('Addon eliminado');
  };

  const toggleLibrary = (id) => {
    setLibraryIds((prev) => {
      const exists = prev.includes(id);
      showToast(exists ? 'Quitado de tu biblioteca' : 'Guardado en tu biblioteca');
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const handleInstallAddonUrl = async () => {
    setUrlError('');
    setUrlSuccess('');
    const trimmedUrl = addonUrl.trim();

    if (!trimmedUrl) {
      setUrlError('Introduce una URL de manifest.json valida.');
      return;
    }
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setUrlError('La URL debe empezar por http:// o https://');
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
        if (json && (json.name || json.id)) {
          manifestData = json;
        }
      }
    } catch (err) {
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
      name: addonName.trim() || (manifestData && manifestData.name) || fallbackName || 'Addon Personalizado',
      type: detectAddonType(manifestData && manifestData.resources, addonType),
      description:
        (manifestData && manifestData.description) ||
        'Addon anadido manualmente via URL (sin respuesta del manifest remoto).',
      url: trimmedUrl,
      enabled: true,
      version: (manifestData && manifestData.version) || '1.0.0',
    };

    setAddons((prev) => [newAddon, ...prev]);
    setAddonUrl('');
    setAddonName('');

    if (manifestData) {
      setUrlSuccess(`Manifest leido: "${newAddon.name}" v${newAddon.version} instalado.`);
      showToast(`"${newAddon.name}" instalado desde manifest`);
    } else {
      setUrlSuccess(`"${newAddon.name}" anadido manualmente.`);
      showToast(`"${newAddon.name}" anadido`);
    }
  };

  const getAvailableStreams = (item) => {
    const enabledIds = new Set(addons.filter((a) => a.enabled).map((a) => a.id));
    return item.streams.filter((s) => enabledIds.has(s.addonId));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#05060b" />

      <View style={styles.header}>
        <KenjiLogo small />
        <View style={styles.headerBadge}>
          <View style={styles.greenDot} />
          <Text style={styles.headerBadgeText}>{activeAddonsCount} addons</Text>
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

            {!searchQuery && (
              <TouchableOpacity
                style={styles.heroCard}
                activeOpacity={0.9}
                onPress={() => setSelectedItem(INITIAL_CATALOG[0])}
              >
                <View style={styles.heroTag}>
                  <Text style={styles.heroTagText}>DESTACADO 4K</Text>
                </View>
                <Text style={styles.heroTitle}>{INITIAL_CATALOG[0].title}</Text>
                <Text style={styles.heroMeta}>
                  {INITIAL_CATALOG[0].year} • {INITIAL_CATALOG[0].genre} • ★ {INITIAL_CATALOG[0].rating}
                </Text>
                <Text style={styles.heroDesc} numberOfLines={2}>
                  {INITIAL_CATALOG[0].description}
                </Text>
                <View style={styles.heroActions}>
                  <View style={styles.playBtn}>
                    <Ionicons name="play" size={16} color="#fff" />
                    <Text style={styles.playBtnText}>Ver streams</Text>
                  </View>
                </View>
              </TouchableOpacity>
            )}

            <Text style={styles.sectionTitle}>
              {searchQuery ? 'Resultados de busqueda' : 'Catalogo'}
            </Text>

            <View style={styles.grid}>
              {filteredCatalog.map((item) => {
                const inLib = libraryIds.includes(item.id);
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.card, { borderColor: item.accent + '55' }]}
                    activeOpacity={0.85}
                    onPress={() => setSelectedItem(item)}
                  >
                    <View style={[styles.cardPoster, { backgroundColor: item.color }]}>
                      <Ionicons name="film-outline" size={32} color="#ffffff55" />
                      <View style={styles.cardRating}>
                        <Ionicons name="star" size={11} color="#facc15" />
                        <Text style={styles.cardRatingText}>{item.rating}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.cardFavBtn}
                        onPress={() => toggleLibrary(item.id)}
                      >
                        <Ionicons
                          name={inLib ? 'bookmark' : 'bookmark-outline'}
                          size={16}
                          color={inLib ? '#ef4444' : '#e2e8f0'}
                        />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.cardMeta}>
                      {item.year} • {item.genre}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {activeTab === 'addons' && (
          <View>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Mis Addons ({addons.length})</Text>
              <TouchableOpacity
                style={styles.smallOutlineBtn}
                onPress={() => setActiveTab('ajustes')}
              >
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
                  <TouchableOpacity
                    style={styles.trashBtn}
                    onPress={() => removeAddon(addon.id)}
                  >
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
                  <View style={[styles.listThumb, { backgroundColor: item.color }]}>
                    <Ionicons name="play" size={20} color="#fff" />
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
              <View style={styles.aboutRow}>
                <KenjiLogo />
              </View>
              <Text style={styles.addonDesc}>
                Version 1.3.0 • Archivo limpio • {activeAddonsCount} addons activos
              </Text>
            </View>

            <View style={styles.settingsCard}>
              <View style={styles.cardHeadingRow}>
                <Ionicons name="link" size={18} color="#ef4444" />
                <Text style={styles.cardHeading}>Anadir Addon via URL</Text>
              </View>
              <Text style={styles.addonDesc}>
                Pega el enlace al archivo manifest.json para leer nombre, version y descripcion.
              </Text>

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
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {type}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Ejemplos rapidos</Text>
              <View style={styles.chipsRow}>
                <TouchableOpacity
                  style={styles.exampleChip}
                  onPress={() => {
                    setAddonUrl('https://v3-cinemeta.strem.io/manifest.json');
                    setAddonName('');
                    setAddonType('Catalogo');
                  }}
                >
                  <Text style={styles.exampleChipText}>+ Cinemeta (Real)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.exampleChip}
                  onPress={() => {
                    setAddonUrl('https://streams4k.kenjitv.app/manifest.json');
                    setAddonName('Streams 4K');
                    setAddonType('Streams');
                  }}
                >
                  <Text style={styles.exampleChipText}>+ Streams 4K</Text>
                </TouchableOpacity>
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

              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setActiveTab('addons')}
              >
                <Text style={styles.linkBtnText}>
                  Ver todos los addons ({activeAddonsCount} activos)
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
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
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
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            {selectedItem && (
              <>
                <View style={styles.rowBetween}>
                  <Text style={styles.modalTitle}>{selectedItem.title}</Text>
                  <TouchableOpacity onPress={() => setSelectedItem(null)}>
                    <Ionicons name="close" size={24} color="#94a3b8" />
                  </TouchableOpacity>
                </View>
                <Text style={styles.heroMeta}>
                  {selectedItem.year} • {selectedItem.type} • {selectedItem.duration} • ★ {selectedItem.rating}
                </Text>
                <Text style={styles.modalDesc}>{selectedItem.description}</Text>

                <Text style={styles.inputLabel}>Streams disponibles segun tus addons</Text>
                {getAvailableStreams(selectedItem).length === 0 ? (
                  <View style={styles.emptyStreams}>
                    <Text style={styles.emptyText}>
                      No hay streams activos. Activa el addon correspondiente en la pestana Addons.
                    </Text>
                  </View>
                ) : (
                  getAvailableStreams(selectedItem).map((s) => (
                    <TouchableOpacity
                      key={s.id}
                      style={styles.streamRow}
                      onPress={() => {
                        setPlayerStream(s);
                        setIsPlaying(true);
                      }}
                    >
                      <View>
                        <Text style={styles.streamLabel}>{s.label}</Text>
                        <Text style={styles.streamMeta}>
                          {s.size} • {s.speed}
                        </Text>
                      </View>
                      <Ionicons name="play-circle" size={28} color="#ef4444" />
                    </TouchableOpacity>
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
          </View>

          <View style={styles.playerFooter}>
            <View style={styles.progressBar}>
              <View style={styles.progressFill} />
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.cardMeta}>00:14:32</Text>
              <Text style={styles.cardMeta}>02:14:00</Text>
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#131829',
    backgroundColor: '#070912',
  },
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
  scrollContent: { padding: 16, paddingBottom: 32 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0d111d',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 16,
  },
  searchInput: { flex: 1, color: '#f8fafc', marginLeft: 8, fontSize: 14 },
  heroCard: {
    backgroundColor: '#0f1324',
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ef444455',
  },
  heroTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#ef4444',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 10,
  },
  heroTagText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 4 },
  heroMeta: { color: '#94a3b8', fontSize: 12, marginBottom: 8 },
  heroDesc: { color: '#cbd5e1', fontSize: 13, lineHeight: 19, marginBottom: 14 },
  heroActions: { flexDirection: 'row' },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ef4444',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  playBtnText: { color: '#fff', fontWeight: '700', marginLeft: 6, fontSize: 13 },
  sectionTitle: { color: '#f8fafc', fontSize: 18, fontWeight: '700', marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: {
    width: '48%',
    backgroundColor: '#0b0f1b',
    borderRadius: 12,
    padding: 8,
    marginBottom: 14,
    borderWidth: 1,
  },
  cardPoster: {
    height: 115,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  cardRating: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000000aa',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cardRatingText: { color: '#facc15', fontSize: 11, fontWeight: '700', marginLeft: 3 },
  cardFavBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#000000aa',
    padding: 5,
    borderRadius: 8,
  },
  cardTitle: { color: '#f1f5f9', fontSize: 14, fontWeight: '700' },
  cardMeta: { color: '#64748b', fontSize: 12, marginTop: 2 },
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
  typePill: {
    backgroundColor: '#1e1b4b',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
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
    width: 56,
    height: 56,
    borderRadius: 8,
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
  aboutRow: { marginBottom: 8 },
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
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap' },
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
  exampleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1e1b4b',
    marginRight: 8,
    marginBottom: 6,
  },
  exampleChipText: { color: '#93c5fd', fontSize: 12, fontWeight: '600' },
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
  linkBtn: { alignItems: 'center', marginTop: 12 },
  linkBtnText: { color: '#60a5fa', fontSize: 13, fontWeight: '600' },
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
  modalOverlay: {
    flex: 1,
    backgroundColor: '#000000aa',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#0b0f1b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#1e293b',
  },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  modalDesc: { color: '#cbd5e1', fontSize: 13, lineHeight: 19, marginBottom: 8 },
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
  playerScreen: { flex: 1, backgroundColor: '#000', justifyContent: 'space-between' },
  playerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  playerTitle: { color: '#fff', fontSize: 16, fontWeight: '700', flex: 1, marginHorizontal: 12 },
  playerCenter: { alignItems: 'center', justifyContent: 'center' },
  playerPlayCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#ef4444cc',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  playerStreamLabel: { color: '#cbd5e1', fontSize: 13 },
  playerFooter: { padding: 20 },
  progressBar: { height: 4, backgroundColor: '#334155', borderRadius: 2, marginBottom: 8 },
  progressFill: { width: '28%', height: 4, backgroundColor: '#ef4444', borderRadius: 2 },
});
