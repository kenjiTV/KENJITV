import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WebView } from 'react-native-webview';
import KenjiLogo from '../../KenjiLogo';
import {
  HAS_NATIVE_MEDIA3,
  Media3PlayerView,
  seekMedia3,
  setMedia3Volume,
} from './Media3CoilNative';
import {
  isDirectPlayableUrl,
  extractInfoHash,
  buildMagnetFromStream,
  buildBridgeStreamUrl,
} from '../services/stremio';

const ASPECT_MODES = ['contain', 'cover', 'fill'];
const SPEED_MODES = [0.75, 1, 1.25, 1.5, 2];

function formatClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

export default function KenjiVideoPlayer({
  stream,
  title,
  episodeLabel = '',
  addonBadge = '',
  bridgeUrl,
  subtitles = [],
  episodes = [],
  onSelectEpisode,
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

  const playableUri = directUrl || bridgeTarget || '';
  const media3Ref = useRef(null);

  const [hudVisible, setHudVisible] = useState(true);
  const [locked, setLocked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [playerState, setPlayerState] = useState(directUrl ? 'Cargando...' : 'Enlace P2P');
  const [p2pMode, setP2pMode] = useState(bridgeTarget ? 'webview' : 'info');

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volumePct, setVolumePct] = useState(100);
  const [muted, setMuted] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [aspectIdx, setAspectIdx] = useState(0);

  const [activeDrawer, setActiveDrawer] = useState(null);
  const [selectedSub, setSelectedSub] = useState(null);
  const [selectedAudio, setSelectedAudio] = useState('Original');

  const player = useVideoPlayer(HAS_NATIVE_MEDIA3 ? '' : playableUri, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 1;
    if (!HAS_NATIVE_MEDIA3 && playableUri) p.play();
  });

  useEffect(() => {
    if (HAS_NATIVE_MEDIA3 || !playableUri || !player) return;
    const statusSub = player.addListener('statusChange', (ev) => {
      if (ev.status === 'readyToPlay') {
        setPlayerState('Reproduciendo');
        if (player.duration > 0) setDuration(player.duration);
        if (!paused) player.play();
      } else if (ev.status === 'loading') {
        setPlayerState('Cargando...');
      } else if (ev.status === 'error') {
        setPlayerState('Error de stream');
      }
    });
    const timeSub = player.addListener('timeUpdate', (ev) => {
      setCurrentTime(ev.currentTime || 0);
      if (player.duration > 0) setDuration(player.duration);
    });
    return () => {
      statusSub?.remove?.();
      timeSub?.remove?.();
    };
  }, [playableUri, player, paused]);

  const togglePlay = () => {
    const nextPaused = !paused;
    setPaused(nextPaused);
    if (!HAS_NATIVE_MEDIA3 && player) {
      if (nextPaused) player.pause();
      else player.play();
    }
  };

  const seekBy = (deltaSec) => {
    const next = Math.max(0, Math.min(duration || 0, currentTime + deltaSec));
    setCurrentTime(next);
    if (HAS_NATIVE_MEDIA3) {
      seekMedia3(media3Ref, next * 1000);
    } else if (player) {
      player.currentTime = next;
    }
  };

  const cycleSpeed = () => {
    const nextIdx = (speedIdx + 1) % SPEED_MODES.length;
    setSpeedIdx(nextIdx);
    if (!HAS_NATIVE_MEDIA3 && player) {
      player.playbackRate = SPEED_MODES[nextIdx];
    }
  };

  const cycleAspect = () => {
    setAspectIdx((prev) => (prev + 1) % ASPECT_MODES.length);
  };

  const adjustVolume = (deltaPct) => {
    const nextPct = Math.max(0, Math.min(150, volumePct + deltaPct));
    setVolumePct(nextPct);
    const gain = nextPct / 100;
    if (HAS_NATIVE_MEDIA3) {
      setMedia3Volume(media3Ref, gain, muted || nextPct === 0);
    } else if (player) {
      player.muted = nextPct === 0 || muted;
      player.volume = Math.min(1, gain);
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (HAS_NATIVE_MEDIA3) {
      setMedia3Volume(media3Ref, volumePct / 100, nextMuted);
    } else if (player) {
      player.muted = nextMuted;
    }
  };

  const progressRatio = useMemo(() => {
    if (!duration || duration <= 0) return 0;
    return Math.max(0, Math.min(1, currentTime / duration));
  }, [currentTime, duration]);

  const remainingText = useMemo(() => {
    if (!duration || duration <= 0) return '-00:00';
    return `-${formatClock(Math.max(0, duration - currentTime))}`;
  }, [duration, currentTime]);

  const barWidth = Dimensions.get('window').width - 140;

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
              Configura un Bridge HTTP en Ajustes para intentar reproducir aqui, o usa Abrir app / Copiar.
            </div>
            <div class="hash">infoHash: ${infoHash || 'no disponible'}</div>
          </div>
        </body>
      </html>
    `;

    return (
      <SafeAreaView style={styles.player}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 10 }}>
            <View style={styles.titleRow}>
              <Text style={styles.titleText} numberOfLines={1}>
                {title}
              </Text>
              {addonBadge ? (
                <View style={styles.addonPill}>
                  <Text style={styles.addonPillText}>{addonBadge}</Text>
                </View>
              ) : null}
            </View>
            {episodeLabel ? (
              <Text style={styles.subTitleText} numberOfLines={1}>
                {episodeLabel}
              </Text>
            ) : null}
          </View>
          <KenjiLogo small />
        </View>

        <View style={styles.stage}>
          {p2pMode === 'webview' ? (
            <WebView source={{ html: p2pHtml }} style={styles.fill} />
          ) : (
            <View style={styles.centerBox}>
              <Ionicons name="magnet-outline" size={42} color="#f59e0b" />
              <Text style={styles.p2pLabel}>{stream?.label || 'Stream P2P / Magnet'}</Text>
              {fallbackExternalUrl ? (
                <Text style={styles.hashText} numberOfLines={2}>
                  {fallbackExternalUrl}
                </Text>
              ) : null}
            </View>
          )}
        </View>

        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={styles.pillBtn}
            onPress={() => setP2pMode((m) => (m === 'webview' ? 'info' : 'webview'))}
          >
            <Text style={styles.pillBtnText}>{p2pMode === 'webview' ? 'Ver enlace' : 'Motor P2P'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pillBtn, styles.accentBtn]}
            onPress={() => onExternalOpen?.({ ...stream, url: fallbackExternalUrl })}
          >
            <Ionicons name="open-outline" size={16} color="#fff" />
            <Text style={styles.pillBtnText}>Abrir app</Text>
          </TouchableOpacity>
          {fallbackExternalUrl ? (
            <TouchableOpacity style={styles.pillBtn} onPress={() => onCopyMagnet?.(fallbackExternalUrl)}>
              <Ionicons name="copy-outline" size={16} color="#fff" />
              <Text style={styles.pillBtnText}>Copiar</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.player}>
      <TouchableOpacity
        activeOpacity={1}
        style={styles.stage}
        onPress={() => {
          if (locked) {
            setHudVisible((v) => !v);
          } else {
            setActiveDrawer(null);
            setHudVisible((v) => !v);
          }
        }}
      >
        {HAS_NATIVE_MEDIA3 && Media3PlayerView ? (
          <Media3PlayerView
            ref={media3Ref}
            style={styles.fill}
            sourceUrl={playableUri}
            paused={paused}
            speed={SPEED_MODES[speedIdx]}
            onMedia3State={(ev) => {
              const nativeEv = ev?.nativeEvent || {};
              if (nativeEv.state) setPlayerState(nativeEv.state);
              if (typeof nativeEv.positionMs === 'number') {
                setCurrentTime(nativeEv.positionMs / 1000);
              }
              if (typeof nativeEv.durationMs === 'number' && nativeEv.durationMs > 0) {
                setDuration(nativeEv.durationMs / 1000);
              }
            }}
          />
        ) : (
          <VideoView
            player={player}
            style={styles.fill}
            nativeControls={false}
            allowsFullscreen
            contentFit={ASPECT_MODES[aspectIdx]}
          />
        )}

        {hudVisible && (
          <TouchableOpacity
            activeOpacity={1}
            style={styles.lockFloat}
            onPress={() => setLocked((l) => !l)}
          >
            <Ionicons name={locked ? 'lock-closed' : 'lock-open-outline'} size={18} color="#fff" />
          </TouchableOpacity>
        )}

        {hudVisible && !locked && (
          <>
            <View style={styles.topOverlay}>
              <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
                <Ionicons name="chevron-back" size={26} color="#fff" />
              </TouchableOpacity>

              <View style={styles.titleBlock}>
                <View style={styles.titleRow}>
                  <Text style={styles.titleText} numberOfLines={1}>
                    {title}
                  </Text>
                  {addonBadge ? (
                    <View style={styles.addonPill}>
                      <Text style={styles.addonPillText}>{addonBadge}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.subTitleText} numberOfLines={1}>
                  {episodeLabel || stream?.label || playerState}
                </Text>
              </View>

              <View style={styles.topActions}>
                {episodes.length > 0 && (
                  <TouchableOpacity
                    style={styles.chipBtn}
                    onPress={() => setActiveDrawer((d) => (d === 'episodes' ? null : 'episodes'))}
                  >
                    <Ionicons name="albums-outline" size={15} color="#fff" />
                    <Text style={styles.chipBtnText}>Episodes</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.circleBtn}
                  onPress={() => onExternalOpen?.({ ...stream, url: playableUri })}
                >
                  <Ionicons name="link-outline" size={18} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.circleBtn}
                  onPress={() => onCopyMagnet?.(playableUri)}
                >
                  <Ionicons name="download-outline" size={18} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.circleBtn} onPress={() => setLocked(true)}>
                  <Ionicons name="lock-closed-outline" size={18} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            {activeDrawer && (
              <View style={styles.drawer}>
                <View style={styles.drawerHead}>
                  <Text style={styles.drawerTitle}>
                    {activeDrawer === 'subs' && `Subtítulos (${subtitles.length})`}
                    {activeDrawer === 'episodes' && `Episodios (${episodes.length})`}
                    {activeDrawer === 'audio' && 'Pista de audio'}
                    {activeDrawer === 'settings' && 'Ajustes del reproductor'}
                  </Text>
                  <TouchableOpacity onPress={() => setActiveDrawer(null)}>
                    <Ionicons name="close" size={20} color="#cbd5e1" />
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ maxHeight: 170 }}>
                  {activeDrawer === 'subs' && (
                    <>
                      <TouchableOpacity
                        style={styles.drawerRow}
                        onPress={() => {
                          setSelectedSub(null);
                          setActiveDrawer(null);
                        }}
                      >
                        <Text style={styles.drawerText}>Desactivados</Text>
                      </TouchableOpacity>
                      {subtitles.map((sub) => (
                        <TouchableOpacity
                          key={sub.id}
                          style={styles.drawerRow}
                          onPress={() => {
                            setSelectedSub(sub);
                            setActiveDrawer(null);
                          }}
                        >
                          <Text style={styles.drawerText}>
                            {sub.lang} • {sub.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </>
                  )}
                  {activeDrawer === 'episodes' &&
                    episodes.map((ep) => (
                      <TouchableOpacity
                        key={ep.id || `${ep.season}-${ep.episode}`}
                        style={styles.drawerRow}
                        onPress={() => {
                          onSelectEpisode?.(ep);
                          setActiveDrawer(null);
                        }}
                      >
                        <Text style={styles.drawerText}>
                          S{ep.season}:E{ep.episode} • {ep.title || 'Episodio'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  {activeDrawer === 'audio' &&
                    ['Original', 'Latino / Español', 'English'].map((track) => (
                      <TouchableOpacity
                        key={track}
                        style={styles.drawerRow}
                        onPress={() => {
                          setSelectedAudio(track);
                          setActiveDrawer(null);
                        }}
                      >
                        <Text style={styles.drawerText}>
                          {track} {selectedAudio === track ? '✓' : ''}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  {activeDrawer === 'settings' && (
                    <View style={styles.settingsGrid}>
                      <TouchableOpacity style={styles.pillBtn} onPress={() => adjustVolume(-10)}>
                        <Text style={styles.pillBtnText}>Vol -10%</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.pillBtn} onPress={() => adjustVolume(10)}>
                        <Text style={styles.pillBtnText}>Vol +10% (max 150%)</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.pillBtn}
                        onPress={() => {
                          onProgress?.(0.85);
                          onClose?.();
                        }}
                      >
                        <Text style={styles.pillBtnText}>Marcar visto y salir</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </ScrollView>
              </View>
            )}

            <View style={styles.bottomOverlay}>
              <View style={styles.scrubberRow}>
                <Text style={styles.timeText}>{formatClock(currentTime)}</Text>
                <View style={[styles.track, { width: barWidth }]}>
                  <View style={[styles.trackFill, { width: `${Math.round(progressRatio * 100)}%` }]} />
                </View>
                <Text style={styles.timeText}>{remainingText}</Text>
              </View>

              <View style={styles.controlsRow}>
                <View style={styles.leftControls}>
                  <TouchableOpacity style={styles.playCircle} onPress={togglePlay}>
                    <Ionicons name={paused ? 'play' : 'pause'} size={22} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.iconBtn} onPress={() => seekBy(-10)}>
                    <Ionicons name="play-back-outline" size={20} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.iconBtn} onPress={() => seekBy(10)}>
                    <Ionicons name="play-forward-outline" size={20} color="#fff" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.iconBtn} onPress={toggleMute}>
                    <Ionicons
                      name={muted || volumePct === 0 ? 'volume-mute' : 'volume-medium'}
                      size={20}
                      color="#f59e0b"
                    />
                  </TouchableOpacity>
                  <View style={styles.volTrack}>
                    <View
                      style={[
                        styles.volFill,
                        { width: `${Math.min(100, Math.round((volumePct / 150) * 100))}%` },
                      ]}
                    />
                  </View>
                  <TouchableOpacity onPress={() => adjustVolume(volumePct >= 150 ? -50 : 9)}>
                    <Text style={styles.boostText}>
                      {volumePct > 100 ? `⚡ ${volumePct}%` : `${volumePct}%`}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.rightControls}>
                  {episodes.length > 0 && (
                    <TouchableOpacity
                      style={styles.iconBtn}
                      onPress={() => setActiveDrawer((d) => (d === 'episodes' ? null : 'episodes'))}
                    >
                      <Ionicons name="albums-outline" size={20} color="#e2e8f0" />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={styles.iconBtn} onPress={cycleAspect}>
                    <Ionicons name="scan-outline" size={20} color="#e2e8f0" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.speedBtn} onPress={cycleSpeed}>
                    <Text style={styles.speedText}>{SPEED_MODES[speedIdx]}x</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => setActiveDrawer((d) => (d === 'audio' ? null : 'audio'))}
                  >
                    <Ionicons name="musical-notes-outline" size={20} color="#e2e8f0" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => setActiveDrawer((d) => (d === 'subs' ? null : 'subs'))}
                  >
                    <Ionicons
                      name="closed-captioning-outline"
                      size={20}
                      color={selectedSub ? '#f59e0b' : '#e2e8f0'}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => setActiveDrawer((d) => (d === 'settings' ? null : 'settings'))}
                  >
                    <Ionicons name="options-outline" size={20} color="#e2e8f0" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </>
        )}
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  player: { flex: 1, backgroundColor: '#000' },
  stage: { flex: 1, width: '100%', backgroundColor: '#000', justifyContent: 'center' },
  fill: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#090c16',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: 'rgba(0,0,0,0.68)',
  },
  titleBlock: { flex: 1, marginHorizontal: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  titleText: { color: '#fff', fontSize: 16, fontWeight: '700', flexShrink: 1 },
  addonPill: {
    marginLeft: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  addonPillText: { color: '#f8fafc', fontSize: 10, fontWeight: '800' },
  subTitleText: { color: '#cbd5e1', fontSize: 12, marginTop: 2 },
  topActions: { flexDirection: 'row', alignItems: 'center' },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
  },
  chipBtnText: { color: '#fff', fontSize: 12, fontWeight: '700', marginLeft: 5 },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  lockFloat: {
    position: 'absolute',
    left: 16,
    top: '46%',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawer: {
    position: 'absolute',
    right: 16,
    bottom: 92,
    width: 280,
    backgroundColor: 'rgba(12,17,30,0.95)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 12,
  },
  drawerHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  drawerTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  drawerRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  drawerText: { color: '#e2e8f0', fontSize: 12 },
  settingsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bottomOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    backgroundColor: 'rgba(0,0,0,0.74)',
  },
  scrubberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  timeText: { color: '#e2e8f0', fontSize: 12, fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  trackFill: { height: 4, backgroundColor: '#a855f7' },
  controlsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  leftControls: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  rightControls: { flexDirection: 'row', alignItems: 'center' },
  playCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  iconBtn: { padding: 6 },
  volTrack: {
    width: 72,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
    marginHorizontal: 6,
  },
  volFill: { height: 4, backgroundColor: '#f59e0b' },
  boostText: { color: '#fbbf24', fontSize: 12, fontWeight: '800', marginLeft: 4 },
  speedBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  speedText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: '#090c16',
    gap: 8,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  accentBtn: { backgroundColor: '#0284c7' },
  pillBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  centerBox: { alignItems: 'center', paddingHorizontal: 24 },
  p2pLabel: { color: '#f8fafc', fontSize: 14, fontWeight: '700', marginTop: 10 },
  hashText: { color: '#94a3b8', fontSize: 11, marginTop: 8, textAlign: 'center' },
});
