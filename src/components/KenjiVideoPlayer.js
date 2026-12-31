import React, { useState, useEffect } from 'react';
import { SafeAreaView, View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WebView } from 'react-native-webview';
import KenjiLogo from '../../KenjiLogo';
import {
  isDirectPlayableUrl,
  extractInfoHash,
  buildMagnetFromStream,
  buildBridgeStreamUrl,
} from '../services/stremio';

export default function KenjiVideoPlayer({
  stream,
  title,
  bridgeUrl,
  subtitles = [],
  onClose,
  onExternalOpen,
  onCopyMagnet,
  onProgress,
}) {
  const directUrl = isDirectPlayableUrl(stream?.url) ? stream.url.trim() : null;
  const infoHash = extractInfoHash(stream);
  const fallbackExternalUrl = stream?.magnetUrl || stream?.url || buildMagnetFromStream(stream);
  const cleanBridge = String(bridgeUrl || '').trim();
  const bridgeTarget =
    /^https?:\/\//i.test(cleanBridge) && infoHash
      ? buildBridgeStreamUrl(cleanBridge, infoHash, stream?.fileIdx)
      : null;

  const [playerState, setPlayerState] = useState(directUrl ? 'Cargando stream...' : 'Enlace P2P');
  const [p2pMode, setP2pMode] = useState(bridgeTarget ? 'webview' : 'info');
  const [selectedSub, setSelectedSub] = useState(null);
  const [showSubsModal, setShowSubsModal] = useState(false);

  const playableUri = directUrl || bridgeTarget || '';
  const player = useVideoPlayer(playableUri, (p) => {
    p.loop = false;
    if (playableUri) p.play();
  });

  useEffect(() => {
    if (!playableUri || !player) return;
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
  }, [playableUri, player]);

  if (!directUrl && !bridgeTarget) {
    const p2pHtml = `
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
              Sin Bridge HTTP en Ajustes, usa Abrir app o Copiar para reproducir este torrent.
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
          {p2pMode === 'webview' ? (
            <WebView source={{ html: p2pHtml }} style={{ flex: 1, backgroundColor: '#05060b' }} />
          ) : (
            <View style={styles.playerMid}>
              <Ionicons name="magnet-outline" size={44} color="#38bdf8" style={{ marginBottom: 12 }} />
              <Text style={styles.playerSub}>{stream?.label || 'Stream P2P / Magnet'}</Text>
              {fallbackExternalUrl ? (
                <Text style={styles.hashText} numberOfLines={2}>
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
              style={[styles.extBtn, { marginHorizontal: 8 }]}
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
        <TouchableOpacity onPress={() => setShowSubsModal((v) => !v)} style={styles.subBtn}>
          <Ionicons name="closed-captioning-outline" size={18} color="#38bdf8" />
          <Text style={styles.subBtnText}>{subtitles.length}</Text>
        </TouchableOpacity>
      </View>

      <VideoView
        player={player}
        style={{ flex: 1, width: '100%', backgroundColor: '#000' }}
        nativeControls
        allowsFullscreen
        contentFit="contain"
      />

      {showSubsModal && (
        <View style={styles.subsSheet}>
          <Text style={styles.subsTitle}>Subtítulos disponibles</Text>
          <ScrollView style={{ maxHeight: 150 }}>
            <TouchableOpacity
              style={styles.subRow}
              onPress={() => {
                setSelectedSub(null);
                setShowSubsModal(false);
              }}
            >
              <Text style={styles.subRowText}>Desactivados</Text>
            </TouchableOpacity>
            {subtitles.map((sub) => (
              <TouchableOpacity
                key={sub.id}
                style={styles.subRow}
                onPress={() => {
                  setSelectedSub(sub);
                  setShowSubsModal(false);
                }}
              >
                <Text style={styles.subRowText}>
                  {sub.lang} • {sub.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.playerFoot}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {playerState}
              {selectedSub ? ` • Sub: ${selectedSub.lang}` : ''}
            </Text>
            <Text style={styles.cardMeta} numberOfLines={1}>
              {stream?.label}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.secondaryCta, { backgroundColor: '#0284c7', marginRight: 8 }]}
            onPress={() => onExternalOpen({ ...stream, url: playableUri })}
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

const styles = StyleSheet.create({
  player: { flex: 1, backgroundColor: '#000', justifyContent: 'space-between' },
  playerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  playerTitle: { color: '#fff', fontSize: 16, fontWeight: '700', flex: 1, marginHorizontal: 12 },
  subBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#082f49', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  subBtnText: { color: '#7dd3fc', fontSize: 12, fontWeight: '700', marginLeft: 4 },
  subsSheet: { backgroundColor: '#0c111e', borderTopWidth: 1, borderTopColor: '#1e293b', padding: 14 },
  subsTitle: { color: '#f8fafc', fontSize: 13, fontWeight: '700', marginBottom: 8 },
  subRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  subRowText: { color: '#cbd5e1', fontSize: 12 },
  playerMid: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  playerSub: { color: '#e2e8f0', fontSize: 13, textAlign: 'center' },
  hashText: { color: '#64748b', fontSize: 11, marginTop: 10, paddingHorizontal: 16, textAlign: 'center' },
  extBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0284c7', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  primaryCtaText: { color: '#fff', fontWeight: '700', fontSize: 13, marginLeft: 6 },
  secondaryCta: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  secondaryCtaText: { color: '#fff', fontWeight: '700', fontSize: 13, marginLeft: 5 },
  playerFoot: { padding: 16, backgroundColor: '#090c16', borderTopWidth: 1, borderTopColor: '#192138' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: '#f1f5f9', fontSize: 13, fontWeight: '700' },
  cardMeta: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
});
