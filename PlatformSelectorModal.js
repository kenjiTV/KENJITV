import React from 'react';
import { Modal, View, Text, StyleSheet } from 'react-native';
import TvFocusable from './TvFocusable';
import KenjiLogo from './KenjiLogo';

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

export default function PlatformSelectorModal({ visible, onSelectPlatform }) {
  return (
    <Modal visible={visible} animationType="fade" transparent={false}>
      <View style={styles.container}>
        <KenjiLogo size={68} />
        <Text style={styles.title}>KenjiTV</Text>
        <Text style={styles.subtitle}>
          Selecciona en qué dispositivo vas a usar la aplicación
        </Text>

        <View style={styles.cards}>
          <TvFocusable
            isTvMode
            hasTVPreferredFocus
            style={styles.optionCard}
            focusedStyle={styles.optionFocused}
            onPress={() => onSelectPlatform('mobile')}
          >
            <Text style={styles.badge}>TÁCTIL</Text>
            <Text style={styles.optionTitle}>Celular</Text>
            <Text style={styles.optionDesc}>
              Interfaz móvil, gestos y controles compactos.
            </Text>
          </TvFocusable>

          <TvFocusable
            isTvMode
            style={styles.optionCard}
            focusedStyle={styles.optionFocused}
            onPress={() => onSelectPlatform('tv')}
          >
            <Text style={[styles.badge, styles.badgeTv]}>D-PAD</Text>
            <Text style={styles.optionTitle}>Android TV</Text>
            <Text style={styles.optionDesc}>
              Foco visible, bordes resaltados y navegación con control.
            </Text>
          </TvFocusable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.bg,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  title: { color: THEME.text, fontSize: 28, fontWeight: '900', marginTop: 12 },
  subtitle: {
    color: THEME.muted,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 24,
    maxWidth: 420,
  },
  cards: { width: '100%', maxWidth: 640, gap: 14 },
  optionCard: {
    backgroundColor: THEME.card,
    borderWidth: 1.5,
    borderColor: THEME.border,
    borderRadius: 16,
    padding: 18,
  },
  optionFocused: {
    borderColor: THEME.cyan,
    borderWidth: 3,
    backgroundColor: '#17223b',
    transform: [{ scale: 1.02 }],
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: THEME.crimson,
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  badgeTv: { backgroundColor: THEME.cyan, color: THEME.bg },
  optionTitle: { color: THEME.text, fontSize: 20, fontWeight: '800' },
  optionDesc: { color: THEME.muted, fontSize: 13, marginTop: 4 },
});
