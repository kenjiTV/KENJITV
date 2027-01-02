import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  Image,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { LIVE_TV_PLAYLISTS, parseM3U } from './liveTvPlaylists';
import TvFocusable from './TvFocusable';

const COLORS = {
  bg: '#05060b',
  card: '#0f121d',
  border: '#1f2437',
  crimson: '#e11d48',
  cyan: '#38bdf8',
  text: '#f8fafc',
  muted: '#94a3b8',
};

const COUNTRIES = ['Todos', 'Puerto Rico', 'Estados Unidos', 'Latino / Español'];

export default function LiveTvSection({
  onPlayChannel,
  lowEndMode = false,
  isTvMode = false,
}) {
  const [selectedCountry, setSelectedCountry] = useState('Todos');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('ALL');
  const [search, setSearch] = useState('');
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadPlaylists = useCallback(async () => {
    setLoading(true);
    try {
      const targets =
        selectedPlaylistId === 'ALL'
          ? LIVE_TV_PLAYLISTS.filter(
              (p) => selectedCountry === 'Todos' || p.country === selectedCountry
            )
          : LIVE_TV_PLAYLISTS.filter((p) => p.id === selectedPlaylistId);

      const results = await Promise.allSettled(
        targets.map(async (pl) => {
          const res = await fetch(pl.url);
          if (!res.ok) return [];
          const text = await res.text();
          return parseM3U(text, pl);
        })
      );

      const merged = [];
      for (const r of results) {
        if (r.status === 'fulfilled' && Array.isArray(r.value)) {
          merged.push(...r.value);
        }
      }
      setChannels(merged);
    } finally {
      setLoading(false);
    }
  }, [selectedCountry, selectedPlaylistId]);

  useEffect(() => {
    loadPlaylists();
  }, [loadPlaylists]);

  const categories = useMemo(() => {
    const set = new Set(['Todas']);
    for (const ch of channels) {
      if (ch.category) set.add(ch.category);
    }
    return Array.from(set).slice(0, 40);
  }, [channels]);

  const filteredChannels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return channels.filter((ch) => {
      if (selectedCountry !== 'Todos' && ch.country !== selectedCountry) return false;
      if (selectedCategory !== 'Todas' && ch.category !== selectedCategory) return false;
      if (q && !ch.name.toLowerCase().includes(q) && !ch.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [channels, selectedCountry, selectedCategory, search]);

  const numColumns = isTvMode ? 3 : 1;

  const renderChannel = ({ item }) => (
    <TvFocusable
      isTvMode={isTvMode}
      style={[styles.card, isTvMode && styles.cardTv]}
      focusedStyle={styles.cardFocused}
      onPress={() => onPlayChannel && onPlayChannel(item)}
    >
      {item.logo ? (
        <Image source={{ uri: item.logo }} style={styles.logo} resizeMode="contain" />
      ) : (
        <View style={[styles.logo, styles.logoPlaceholder]}>
          <Text style={styles.logoText}>TV</Text>
        </View>
      )}
      <View style={styles.cardInfo}>
        <Text style={styles.channelName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {item.country} • {item.category}
        </Text>
      </View>
      <View style={styles.playBadge}>
        <Text style={styles.playText}>VER</Text>
      </View>
    </TvFocusable>
  );

  return (
    <View style={styles.container}>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar canal o categoría..."
        placeholderTextColor={COLORS.muted}
        style={styles.search}
      />

      <Text style={styles.label}>Países / Regiones</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {COUNTRIES.map((country) => {
          const active = selectedCountry === country;
          return (
            <TvFocusable
              key={country}
              isTvMode={isTvMode}
              style={[styles.chip, active && styles.chipActiveCyan]}
              focusedStyle={styles.chipFocused}
              onPress={() => {
                setSelectedCountry(country);
                setSelectedPlaylistId('ALL');
                setSelectedCategory('Todas');
              }}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{country}</Text>
            </TvFocusable>
          );
        })}
      </ScrollView>

      <Text style={styles.label}>Listas</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        <TvFocusable
          isTvMode={isTvMode}
          style={[styles.chip, selectedPlaylistId === 'ALL' && styles.chipActiveCrimson]}
          focusedStyle={styles.chipFocused}
          onPress={() => setSelectedPlaylistId('ALL')}
        >
          <Text style={[styles.chipText, selectedPlaylistId === 'ALL' && styles.chipTextActive]}>
            Todas las listas
          </Text>
        </TvFocusable>
        {LIVE_TV_PLAYLISTS.map((pl) => {
          const active = selectedPlaylistId === pl.id;
          return (
            <TvFocusable
              key={pl.id}
              isTvMode={isTvMode}
              style={[styles.chip, active && styles.chipActiveCrimson]}
              focusedStyle={styles.chipFocused}
              onPress={() => {
                setSelectedPlaylistId(pl.id);
                setSelectedCategory('Todas');
              }}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{pl.name}</Text>
            </TvFocusable>
          );
        })}
      </ScrollView>

      <Text style={styles.label}>Categorías</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <TvFocusable
              key={cat}
              isTvMode={isTvMode}
              style={[styles.chip, active && styles.chipActiveCyan]}
              focusedStyle={styles.chipFocused}
              onPress={() => setSelectedCategory(cat)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
            </TvFocusable>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.crimson} />
          <Text style={styles.loadingText}>Cargando canales en vivo...</Text>
        </View>
      ) : (
        <FlatList
          key={`tv-grid-${numColumns}`}
          data={filteredChannels}
          keyExtractor={(item) => item.id}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? { gap: 8 } : undefined}
          renderItem={renderChannel}
          initialNumToRender={lowEndMode ? 8 : 14}
          maxToRenderPerBatch={lowEndMode ? 6 : 12}
          windowSize={lowEndMode ? 5 : 9}
          removeClippedSubviews
          ListEmptyComponent={
            <Text style={styles.empty}>No se encontraron canales con estos filtros.</Text>
          }
          contentContainerStyle={{ paddingBottom: 24 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, paddingHorizontal: 12, paddingTop: 8 },
  search: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 10,
    color: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  label: { color: COLORS.muted, fontSize: 12, fontWeight: '600', marginBottom: 4, marginTop: 4 },
  chipRow: { flexGrow: 0, marginBottom: 8 },
  chip: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  chipActiveCrimson: { backgroundColor: COLORS.crimson, borderColor: COLORS.crimson },
  chipActiveCyan: { backgroundColor: COLORS.cyan, borderColor: COLORS.cyan },
  chipFocused: { borderColor: '#f8fafc', borderWidth: 2.5 },
  chipText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#05060b' },
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  cardTv: { paddingVertical: 14 },
  cardFocused: {
    borderColor: COLORS.cyan,
    borderWidth: 3,
    backgroundColor: '#1a2238',
  },
  logo: { width: 46, height: 46, borderRadius: 8, backgroundColor: '#05060b' },
  logoPlaceholder: { justifyContent: 'center', alignItems: 'center', borderColor: COLORS.border, borderWidth: 1 },
  logoText: { color: COLORS.cyan, fontWeight: '800', fontSize: 12 },
  cardInfo: { flex: 1, marginHorizontal: 10 },
  channelName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  meta: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  playBadge: { backgroundColor: COLORS.crimson, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  playText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: COLORS.muted, marginTop: 8 },
  empty: { color: COLORS.muted, textAlign: 'center', marginTop: 28 },
});
