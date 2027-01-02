import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  StatusBar,
  TextInput,
  Alert,
  Linking,
  ActivityIndicator,
} from 'react-native';
import KenjiLogo from './KenjiLogo';
import LiveTvSection from './LiveTvSection';
import TvFocusable from './TvFocusable';
import PlatformSelectorModal from './PlatformSelectorModal';
import { getSavedPlatform, savePlatform } from './platformStorage';
import {
  DEFAULT_ADDONS,
  loadSavedAddons,
  saveAddonsList,
  dedupeAndMergeAddons,
  normalizeAddonUrl,
  inferAddonName,
  fetchAddonManifest,
} from './addonsConfig';

const THEME = {
  bg: '#05060b',
  surface: '#0d101b',
  card: '#121626',
  border: '#20273d',
  crimson: '#e11d48',
  cyan: '#38bdf8',
  text: '#f8fafc',
  muted: '#94a3b8',
};

const INITIAL_CATALOG = [
  {
    id: 'mov-1',
    type: 'movie',
    title: 'Horizon Protocol',
    year: '2026',
    rating: '8.7',
    duration: '2h 08m',
    genre: 'Ciencia Ficción',
    country: 'Estados Unidos',
    synopsis:
      'Un equipo de rescate orbital intercepta una señal desde una estación abandonada antes de que colapse su órbita.',
    cast: ['Mateo Vega', 'Clara Lind', 'Devon Brooks'],
    similar: ['mov-2', 'ser-1'],
    streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  },
  {
    id: 'mov-2',
    type: 'movie',
    title: 'Costa de Acero',
    year: '2025',
    rating: '8.2',
    duration: '1h 54m',
    genre: 'Acción',
    country: 'Puerto Rico',
    synopsis:
      'Tras un apagón en el litoral, un ex piloto debe cruzar la isla para entregar suministros médicos críticos.',
    cast: ['Rafael Colón', 'Valeria Ortiz', 'Luis Nieves'],
    similar: ['mov-1', 'ser-2'],
    streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  },
  {
    id: 'ser-1',
    type: 'series',
    title: 'Red Fantasma',
    year: '2026',
    rating: '9.0',
    genre: 'Thriller',
    country: 'Estados Unidos',
    synopsis:
      'Analistas de ciberseguridad rastrean una transmisión clandestina que conecta satélites privados.',
    cast: ['Elena Park', 'Noah Vance', 'Samir Haddad'],
    similar: ['ser-2', 'mov-1'],
    seasons: [
      {
        season: 1,
        episodes: [
          { id: 's1e1', title: 'E1 · Señal Cero', duration: '46m', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
          { id: 's1e2', title: 'E2 · Eco en la Red', duration: '49m', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
          { id: 's1e3', title: 'E3 · Punto Ciego', duration: '52m', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
        ],
      },
      {
        season: 2,
        episodes: [
          { id: 's2e1', title: 'E1 · Reinicio', duration: '51m', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
          { id: 's2e2', title: 'E2 · Frecuencia Roja', duration: '48m', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
        ],
      },
    ],
  },
  {
    id: 'ser-2',
    type: 'series',
    title: 'Crónicas del Caribe',
    year: '2025',
    rating: '8.6',
    genre: 'Drama',
    country: 'Latino / Español',
    synopsis:
      'Historias entrelazadas entre puertos, radios comunitarias y observatorios a lo largo del Caribe.',
    cast: ['Camila Ruiz', 'Héctor Delgado', 'Sofía Méndez'],
    similar: ['ser-1', 'mov-2'],
    seasons: [
      {
        season: 1,
        episodes: [
          { id: 'c1e1', title: 'E1 · Marea Alta', duration: '44m', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
          { id: 'c1e2', title: 'E2 · Faro Encendido', duration: '47m', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
        ],
      },
    ],
  },
];

export default function App() {
  const [platform, setPlatform] = useState(null);
  const [showPlatformModal, setShowPlatformModal] = useState(false);
  const [activeTab, setActiveTab] = useState('live');
  const [lowEndMode, setLowEndMode] = useState(true);
  const [query, setQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('Todos');
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [playerModal, setPlayerModal] = useState(null);
  const [addonUrl, setAddonUrl] = useState('');
  const [addons, setAddons] = useState(DEFAULT_ADDONS);
  const [addonStatus, setAddonStatus] = useState({});
  const [checkingAddons, setCheckingAddons] = useState(false);
  const [addonModalVisible, setAddonModalVisible] = useState(false);

  useEffect(() => {
    (async () => {
      const savedPlatform = await getSavedPlatform();
      if (savedPlatform) {
        setPlatform(savedPlatform);
      } else {
        setShowPlatformModal(true);
      }
      const savedAddons = await loadSavedAddons();
      setAddons(savedAddons);
    })();
  }, []);

  const handleSelectPlatform = async (selected) => {
    setPlatform(selected);
    setShowPlatformModal(false);
    await savePlatform(selected);
  };

  const isTvMode = platform === 'tv';
  const activeAddonsCount = useMemo(
    () => addons.filter((a) => a.enabled !== false).length,
    [addons]
  );

  const genres = useMemo(() => {
    const set = new Set(['Todos']);
    INITIAL_CATALOG.forEach((item) => set.add(item.genre));
    return Array.from(set);
  }, []);

  const filteredCatalog = useMemo(() => {
    const targetType = activeTab === 'series' ? 'series' : 'movie';
    const q = query.trim().toLowerCase();
    return INITIAL_CATALOG.filter((item) => {
      if (item.type !== targetType) return false;
      if (selectedGenre !== 'Todos' && item.genre !== selectedGenre) return false;
      if (q && !item.title.toLowerCase().includes(q) && !item.genre.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [activeTab, query, selectedGenre]);

  const openDetail = useCallback((item) => {
    setSelectedItem(item);
    setSelectedSeason(item.seasons?.[0]?.season || 1);
  }, []);

  const playStream = useCallback((url, title, subtitle = 'Stream') => {
    if (!url) {
      Alert.alert('Sin enlace', 'Este elemento no tiene una URL de reproducción disponible.');
      return;
    }
    setPlayerModal({ title, subtitle, url });
  }, []);

  const handleAddAddon = async () => {
    const clean = normalizeAddonUrl(addonUrl);
    if (!clean.startsWith('http')) {
      Alert.alert('URL inválida', 'Ingresa un enlace válido de manifest.json.');
      return;
    }
    const merged = dedupeAndMergeAddons([
      ...addons,
      { id: `addon-${Date.now()}`, name: inferAddonName(clean), url: clean, enabled: true },
    ]);
    const saved = await saveAddonsList(merged);
    setAddons(saved);
    setAddonUrl('');
    Alert.alert('Addon listo', 'Se añadió o actualizó sin duplicados.');
  };

  const handleToggleAddon = async (url) => {
    const updated = addons.map((a) =>
      a.url === url ? { ...a, enabled: a.enabled === false ? true : false } : a
    );
    const saved = await saveAddonsList(updated);
    setAddons(saved);
  };

  const handleResetDefaultAddons = async () => {
    const saved = await saveAddonsList(DEFAULT_ADDONS);
    setAddons(saved);
    Alert.alert('Restaurado', 'Se cargaron los 12 addons base sin duplicados.');
  };

  const handleVerifyAddons = async () => {
    setCheckingAddons(true);
    const nextStatus = {};
    await Promise.allSettled(
      addons.map(async (addon) => {
        const res = await fetchAddonManifest(addon.url);
        nextStatus[addon.url] = res;
      })
    );
    setAddonStatus(nextStatus);
    setCheckingAddons(false);
  };

  const similarItems = useMemo(() => {
    if (!selectedItem?.similar) return [];
    return INITIAL_CATALOG.filter((entry) => selectedItem.similar.includes(entry.id));
  }, [selectedItem]);

  const currentSeasonObj = useMemo(() => {
    if (!selectedItem?.seasons) return null;
    return (
      selectedItem.seasons.find((s) => s.season === selectedSeason) ||
      selectedItem.seasons[0]
    );
  }, [selectedItem, selectedSeason]);

  const numColumns = isTvMode ? 3 : 2;

  const renderCatalogCard = ({ item }) => (
    <TvFocusable
      isTvMode={isTvMode}
      style={[styles.card, isTvMode && styles.cardTv]}
      focusedStyle={styles.cardFocused}
      onPress={() => openDetail(item)}
    >
      <View style={styles.posterBox}>
        <Text style={styles.posterTag}>{item.type === 'series' ? 'SERIE' : 'PELI'}</Text>
        <Text style={styles.posterRating}>★ {item.rating}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.cardMeta} numberOfLines={1}>
        {item.year} • {item.genre}
      </Text>
    </TvFocusable>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />

      <PlatformSelectorModal
        visible={showPlatformModal}
        onSelectPlatform={handleSelectPlatform}
      />

      <View style={styles.header}>
        <View style={styles.brandRow}>
          <KenjiLogo size={lowEndMode ? 36 : 44} />
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.brandTitle}>KenjiTV</Text>
            <Text style={styles.brandSub}>
              {isTvMode ? 'Android TV' : 'Celular'} • {lowEndMode ? 'Low End' : 'HD'}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TvFocusable
            isTvMode={isTvMode}
            style={styles.pillBtn}
            focusedStyle={styles.pillFocused}
            onPress={() => setShowPlatformModal(true)}
          >
            <Text style={styles.pillText}>{isTvMode ? 'TV' : 'MÓVIL'}</Text>
          </TvFocusable>

          <TvFocusable
            isTvMode={isTvMode}
            style={[styles.pillBtn, lowEndMode && styles.pillBtnCyan]}
            focusedStyle={styles.pillFocused}
            onPress={() => setLowEndMode((prev) => !prev)}
          >
            <Text style={[styles.pillText, lowEndMode && styles.pillTextDark]}>
              {lowEndMode ? 'LOW END' : 'STD'}
            </Text>
          </TvFocusable>

          <TvFocusable
            isTvMode={isTvMode}
            style={styles.pillBtn}
            focusedStyle={styles.pillFocused}
            onPress={() => setAddonModalVisible(true)}
          >
            <Text style={styles.pillText}>Addons ({activeAddonsCount})</Text>
          </TvFocusable>
        </View>
      </View>

      <View style={styles.tabs}>
        {[
          { key: 'live', label: 'TV en Vivo' },
          { key: 'movies', label: 'Películas' },
          { key: 'series', label: 'Series' },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TvFocusable
              key={tab.key}
              isTvMode={isTvMode}
              hasTVPreferredFocus={tab.key === 'live'}
              style={[styles.tab, active && styles.tabActive]}
              focusedStyle={styles.tabFocused}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TvFocusable>
          );
        })}
      </View>

      {activeTab === 'live' ? (
        <LiveTvSection
          lowEndMode={lowEndMode}
          isTvMode={isTvMode}
          onPlayChannel={(channel) =>
            playStream(channel.url, channel.name, `${channel.country} • ${channel.category}`)
          }
        />
      ) : (
        <View style={styles.catalogWrap}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={
              activeTab === 'series' ? 'Buscar serie...' : 'Buscar película...'
            }
            placeholderTextColor={THEME.muted}
            style={styles.searchInput}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.genreRow}
          >
            {genres.map((g) => {
              const active = selectedGenre === g;
              return (
                <TvFocusable
                  key={g}
                  isTvMode={isTvMode}
                  style={[styles.genreChip, active && styles.genreChipActive]}
                  focusedStyle={styles.pillFocused}
                  onPress={() => setSelectedGenre(g)}
                >
                  <Text style={[styles.genreText, active && styles.genreTextDark]}>
                    {g}
                  </Text>
                </TvFocusable>
              );
            })}
          </ScrollView>

          <FlatList
            key={`cat-grid-${numColumns}`}
            data={filteredCatalog}
            keyExtractor={(item) => item.id}
            numColumns={numColumns}
            columnWrapperStyle={{ justifyContent: 'space-between', gap: 10 }}
            renderItem={renderCatalogCard}
            initialNumToRender={lowEndMode ? 4 : 8}
            maxToRenderPerBatch={lowEndMode ? 4 : 8}
            windowSize={lowEndMode ? 4 : 7}
            removeClippedSubviews
            contentContainerStyle={{ paddingBottom: 24 }}
          />
        </View>
      )}

      <Modal
        visible={Boolean(selectedItem)}
        animationType={lowEndMode ? 'none' : 'slide'}
        transparent
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalTop}>
                <Text style={styles.modalTitle}>{selectedItem?.title}</Text>
                <TvFocusable
                  isTvMode={isTvMode}
                  style={styles.closeWrap}
                  focusedStyle={styles.pillFocused}
                  onPress={() => setSelectedItem(null)}
                >
                  <Text style={styles.closeBtn}>Cerrar</Text>
                </TvFocusable>
              </View>

              <Text style={styles.modalMeta}>
                {selectedItem?.year} • {selectedItem?.genre} • {selectedItem?.country}
              </Text>
              <Text style={styles.synopsis}>{selectedItem?.synopsis}</Text>

              {selectedItem?.type === 'movie' ? (
                <TvFocusable
                  isTvMode={isTvMode}
                  hasTVPreferredFocus
                  style={styles.primaryBtn}
                  focusedStyle={styles.btnFocused}
                  onPress={() => {
                    const item = selectedItem;
                    setSelectedItem(null);
                    playStream(item.streamUrl, item.title, item.genre);
                  }}
                >
                  <Text style={styles.primaryBtnText}>Reproducir Película</Text>
                </TvFocusable>
              ) : (
                <View style={{ marginTop: 12 }}>
                  <Text style={styles.sectionLabel}>Temporadas</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {(selectedItem?.seasons || []).map((s) => {
                      const active = s.season === selectedSeason;
                      return (
                        <TvFocusable
                          key={s.season}
                          isTvMode={isTvMode}
                          style={[styles.seasonChip, active && styles.seasonChipActive]}
                          focusedStyle={styles.pillFocused}
                          onPress={() => setSelectedSeason(s.season)}
                        >
                          <Text style={[styles.seasonText, active && styles.pillTextDark]}>
                            Temporada {s.season}
                          </Text>
                        </TvFocusable>
                      );
                    })}
                  </ScrollView>

                  <Text style={[styles.sectionLabel, { marginTop: 12 }]}>Episodios</Text>
                  {(currentSeasonObj?.episodes || []).map((ep) => (
                    <TvFocusable
                      key={ep.id}
                      isTvMode={isTvMode}
                      style={styles.episodeRow}
                      focusedStyle={styles.cardFocused}
                      onPress={() => {
                        const title = `${selectedItem.title} - ${ep.title}`;
                        setSelectedItem(null);
                        playStream(ep.url, title, `T${selectedSeason} • ${ep.duration}`);
                      }}
                    >
                      <Text style={styles.episodeTitle}>{ep.title}</Text>
                      <Text style={styles.episodeDur}>{ep.duration}</Text>
                    </TvFocusable>
                  ))}
                </View>
              )}

              <Text style={[styles.sectionLabel, { marginTop: 16 }]}>Reparto</Text>
              <Text style={styles.bodyText}>
                {(selectedItem?.cast || []).join(', ')}
              </Text>

              {similarItems.length > 0 && (
                <>
                  <Text style={[styles.sectionLabel, { marginTop: 14 }]}>
                    Contenido Similar
                  </Text>
                  {similarItems.map((sim) => (
                    <TvFocusable
                      key={sim.id}
                      isTvMode={isTvMode}
                      style={styles.similarRow}
                      focusedStyle={styles.cardFocused}
                      onPress={() => openDetail(sim)}
                    >
                      <Text style={styles.episodeTitle}>{sim.title}</Text>
                      <Text style={styles.episodeDur}>★ {sim.rating}</Text>
                    </TvFocusable>
                  ))}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(playerModal)}
        animationType={lowEndMode ? 'none' : 'fade'}
        transparent
        onRequestClose={() => setPlayerModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{playerModal?.title}</Text>
            <Text style={styles.modalMeta}>{playerModal?.subtitle}</Text>
            <Text style={styles.urlBox} numberOfLines={2}>
              {playerModal?.url}
            </Text>

            <TvFocusable
              isTvMode={isTvMode}
              hasTVPreferredFocus
              style={styles.primaryBtn}
              focusedStyle={styles.btnFocused}
              onPress={() => {
                if (playerModal?.url) Linking.openURL(playerModal.url);
              }}
            >
              <Text style={styles.primaryBtnText}>Abrir en Reproductor Externo</Text>
            </TvFocusable>

            <TvFocusable
              isTvMode={isTvMode}
              style={styles.secondaryBtn}
              focusedStyle={styles.pillFocused}
              onPress={() => setPlayerModal(null)}
            >
              <Text style={styles.pillText}>Cerrar</Text>
            </TvFocusable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={addonModalVisible}
        animationType={lowEndMode ? 'none' : 'slide'}
        transparent
        onRequestClose={() => setAddonModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalTop}>
              <Text style={styles.modalTitle}>Addons ({addons.length})</Text>
              <TvFocusable
                isTvMode={isTvMode}
                style={styles.closeWrap}
                focusedStyle={styles.pillFocused}
                onPress={() => setAddonModalVisible(false)}
              >
                <Text style={styles.closeBtn}>Cerrar</Text>
              </TvFocusable>
            </View>

            <TextInput
              value={addonUrl}
              onChangeText={setAddonUrl}
              placeholder="https://.../manifest.json"
              placeholderTextColor={THEME.muted}
              style={styles.searchInput}
            />

            <View style={styles.addonActions}>
              <TvFocusable
                isTvMode={isTvMode}
                style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]}
                focusedStyle={styles.btnFocused}
                onPress={handleAddAddon}
              >
                <Text style={styles.primaryBtnText}>Añadir</Text>
              </TvFocusable>

              <TvFocusable
                isTvMode={isTvMode}
                style={[styles.secondaryBtn, { flex: 1, marginTop: 0 }]}
                focusedStyle={styles.pillFocused}
                onPress={handleVerifyAddons}
              >
                <Text style={styles.pillText}>
                  {checkingAddons ? 'Probando...' : 'Probar URLs'}
                </Text>
              </TvFocusable>

              <TvFocusable
                isTvMode={isTvMode}
                style={[styles.secondaryBtn, { marginTop: 0, paddingHorizontal: 12 }]}
                focusedStyle={styles.pillFocused}
                onPress={handleResetDefaultAddons}
              >
                <Text style={styles.pillText}>Reset</Text>
              </TvFocusable>
            </View>

            {checkingAddons && (
              <ActivityIndicator color={THEME.cyan} style={{ marginTop: 10 }} />
            )}

            <ScrollView style={{ marginTop: 12, maxHeight: 340 }}>
              {addons.map((addon) => {
                const status = addonStatus[addon.url];
                const enabled = addon.enabled !== false;
                return (
                  <TvFocusable
                    key={addon.url}
                    isTvMode={isTvMode}
                    style={[styles.addonRow, !enabled && styles.addonRowDisabled]}
                    focusedStyle={styles.cardFocused}
                    onPress={() => handleToggleAddon(addon.url)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.addonName}>{addon.name}</Text>
                      <Text style={styles.addonUrl} numberOfLines={1}>
                        {addon.url}
                      </Text>
                      {status && (
                        <Text
                          style={[
                            styles.addonStatus,
                            { color: status.ok ? '#34d399' : '#fb7185' },
                          ]}
                        >
                          {status.ok
                            ? `Activo${status.version ? ` v${status.version}` : ''} • ${status.catalogCount} cat.`
                            : `Error: ${status.error}`}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.addonBadge,
                        { backgroundColor: enabled ? THEME.cyan : THEME.border, color: enabled ? THEME.bg : THEME.muted },
                      ]}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </Text>
                  </TvFocusable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: THEME.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  brandTitle: { color: THEME.text, fontSize: 18, fontWeight: '800' },
  brandSub: { color: THEME.cyan, fontSize: 11, fontWeight: '600' },
  headerActions: { flexDirection: 'row', gap: 8 },
  pillBtn: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  pillBtnCyan: { backgroundColor: THEME.cyan, borderColor: THEME.cyan },
  pillFocused: { borderColor: '#f8fafc', borderWidth: 2.5 },
  pillText: { color: THEME.text, fontSize: 11, fontWeight: '700' },
  pillTextDark: { color: THEME.bg, fontSize: 11, fontWeight: '800' },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    backgroundColor: THEME.surface,
  },
  tab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  tabActive: { backgroundColor: THEME.crimson, borderColor: THEME.crimson },
  tabFocused: { borderColor: THEME.cyan, borderWidth: 3, backgroundColor: '#1e293b' },
  tabText: { color: THEME.muted, fontWeight: '700', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  catalogWrap: { flex: 1, paddingHorizontal: 12, paddingTop: 10 },
  searchInput: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  genreRow: { flexGrow: 0, marginBottom: 10 },
  genreChip: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  genreChipActive: { backgroundColor: THEME.cyan, borderColor: THEME.cyan },
  genreText: { color: THEME.text, fontSize: 12, fontWeight: '600' },
  genreTextDark: { color: THEME.bg, fontSize: 12, fontWeight: '800' },
  card: {
    flex: 1,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 8,
    marginBottom: 12,
  },
  cardTv: { padding: 12 },
  cardFocused: {
    borderColor: THEME.cyan,
    borderWidth: 3,
    backgroundColor: '#1a2238',
  },
  posterBox: {
    height: 115,
    borderRadius: 8,
    backgroundColor: THEME.surface,
    justifyContent: 'space-between',
    padding: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  posterTag: { color: THEME.cyan, fontSize: 10, fontWeight: '800' },
  posterRating: { color: '#fbbf24', fontSize: 12, fontWeight: '700' },
  cardTitle: { color: THEME.text, fontSize: 14, fontWeight: '700' },
  cardMeta: { color: THEME.muted, fontSize: 11, marginTop: 2 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    maxHeight: '88%',
    backgroundColor: THEME.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
  },
  modalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { color: THEME.text, fontSize: 19, fontWeight: '800', flex: 1 },
  closeWrap: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  closeBtn: { color: THEME.cyan, fontWeight: '700', marginLeft: 4 },
  modalMeta: { color: THEME.muted, fontSize: 12, marginTop: 4 },
  synopsis: { color: THEME.text, fontSize: 13, lineHeight: 19, marginTop: 10 },
  sectionLabel: { color: THEME.cyan, fontSize: 13, fontWeight: '800', marginBottom: 6 },
  bodyText: { color: THEME.muted, fontSize: 13 },
  primaryBtn: {
    backgroundColor: THEME.crimson,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  btnFocused: { borderColor: THEME.cyan, borderWidth: 3 },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  secondaryBtn: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  seasonChip: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  seasonChipActive: { backgroundColor: THEME.cyan, borderColor: THEME.cyan },
  seasonText: { color: THEME.text, fontSize: 12, fontWeight: '700' },
  episodeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    padding: 10,
    marginBottom: 6,
  },
  episodeTitle: { color: THEME.text, fontSize: 13, fontWeight: '600' },
  episodeDur: { color: THEME.muted, fontSize: 12 },
  similarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: THEME.card,
    borderRadius: 8,
    padding: 9,
    marginBottom: 6,
  },
  urlBox: {
    backgroundColor: THEME.card,
    color: THEME.cyan,
    fontSize: 12,
    padding: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  addonActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  addonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  addonRowDisabled: { opacity: 0.55 },
  addonName: { color: THEME.text, fontSize: 13, fontWeight: '700' },
  addonUrl: { color: THEME.muted, fontSize: 11, marginTop: 2 },
  addonStatus: { fontSize: 11, fontWeight: '600', marginTop: 3 },
  addonBadge: {
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 10,
  },
});
