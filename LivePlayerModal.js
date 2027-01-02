import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Linking,
  Share,
} from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import TvFocusable from './TvFocusable';

export default function LivePlayerModal({ channel, isTvMode, onClose }) {
  const [playerError, setPlayerError] = useState(false);
  const url = channel?.url || '';

  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
    p.play();
  });

  if (!channel) return null;

  return (
    <Modal
      visible={Boolean(channel)}
      animationType="none"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.top}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {channel.name}
              </Text>
              <Text style={styles.meta}>
                {channel.country || 'TV'} • {channel.category || 'En Vivo'}
              </Text>
            </View>
            <TvFocusable isTvMode={isTvMode} onPress={onClose}>
              <Text style={styles.close}>Cerrar</Text>
            </TvFocusable>
          </View>

          <View style={styles.playerBox}>
            {!playerError && url ? (
              <VideoView
                player={player}
                style={styles.video}
                nativeControls
                contentFit="contain"
                onError={() => setPlayerError(true)}
              />
            ) : (
              <View style={styles.fallbackBox}>
                <Text style={styles.fallbackTitle}>
                  No se pudo reproducir dentro de la app
                </Text>
                <Text style={styles.urlText} numberOfLines={3}>
                  {url}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.actions}>
            <TvFocusable
              isTvMode={isTvMode}
              style={styles.primaryBtn}
              focusedStyle={styles.focused}
              onPress={() => {
                setPlayerError(false);
                if (url) Linking.openURL(url);
              }}
            >
              <Text style={styles.primaryText}>Abrir en Reproductor Externo</Text>
            </TvFocusable>

            <TvFocusable
              isTvMode={isTvMode}
              style={styles.secondaryBtn}
              focusedStyle={styles.focused}
              onPress={() => url && Share.share({ message: url })}
            >
              <Text style={styles.secondaryText}>Compartir / Copiar URL</Text>
            </TvFocusable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    padding: 12,
  },
  card: {
    backgroundColor: '#0d101b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#20273d',
    padding: 14,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: { color: '#f8fafc', fontSize: 17, fontWeight: '800' },
  meta: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  close: { color: '#38bdf8', fontWeight: '700', marginLeft: 10 },
  playerBox: {
    width: '100%',
    height: 220,
    backgroundColor: '#05060b',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#20273d',
    justifyContent: 'center',
  },
  video: { width: '100%', height: '100%' },
  fallbackBox: { padding: 14, alignItems: 'center' },
  fallbackTitle: { color: '#fb7185', fontWeight: '700', fontSize: 13, marginBottom: 8 },
  urlText: { color: '#38bdf8', fontSize: 11, textAlign: 'center' },
  actions: { marginTop: 12, gap: 8 },
  primaryBtn: {
    backgroundColor: '#e11d48',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  secondaryBtn: {
    backgroundColor: '#121626',
    borderWidth: 1,
    borderColor: '#20273d',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryText: { color: '#f8fafc', fontWeight: '700', fontSize: 13 },
  focused: { borderColor: '#38bdf8', borderWidth: 2.5 },
});
