import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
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
  buildBridgeStreamUrl,
} from '../services/stremio';

const ASPECT_MODES = ['contain', 'cover', 'fill'];
const SPEED_MODES = [0.75, 1, 1.25, 1.5, 2];
const SAFE_FALLBACK_MEDIA =
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

function getRiskyCodecLabel(stream, uri) {
  const blob = `${stream?.label || ''} ${uri || ''}`.toLowerCase();
  if (/\bdts\b|truehd|atmos/.test(blob)) return 'Audio DTS/TrueHD (posible fallo en Android)';
  if (/\bav1\b|av01/.test(blob)) return 'Video AV1 (puede no decodificar por hardware)';
  if (/dolby.?vision|\bdovi\b|\bdv\b/.test(blob) && /\.mkv(\?|$)/.test(blob)) {
    return 'MKV Dolby Vision (alto riesgo de cierre)';
  }
  return '';
}

function getStreamKey(s) {
  return String(s?.id || s?.url || s?.magnetUrl || '');
}

function ExpoVideoStage({
  uri,
  paused,
  speed,
  muted,
  volumePct,
  contentFit,
  startAtSec = 0,
  seekRequest,
  onMeta,
  onError,
}) {
  const safeUri = uri || SAFE_FALLBACK_MEDIA;
  const didSeekInitialRef = useRef(false);
  const lastSeekSeqRef = useRef(0);

  const player = useVideoPlayer(safeUri, (p) => {
    try {
      p.loop = false;
      p.timeUpdateEventInterval = 1;
      p.muted = muted || volumePct === 0;
      p.volume = Math.min(1, volumePct / 100);
      p.playbackRate = speed;
      if (uri && !paused) p.play();
    } catch (e) {
      onError?.(e?.message || 'Error inicializando expo-video');
    }
  });

  useEffect(() => {
    didSeekInitialRef.current = false;
  }, [uri]);

  useEffect(() => {
    if (!player || !uri) return;
    let active = true;
    const statusSub = player.addListener?.('statusChange', (ev) => {
      if (!active) return;
      if (ev.status === 'readyToPlay') {
        if (!didSeekInitialRef.current && startAtSec > 5) {
          didSeekInitialRef.current = true;
          try {
            if (typeof player.seekTo === 'function') player.seekTo(startAtSec);
            else player.currentTime = startAtSec;
          } catch {}
        }
        onMeta?.({ state: 'Reproduciendo', duration: player.duration || 0 });
        if (!paused) {
          try { player.play(); } catch {}
        }
      } else if (ev.status === 'loading') {
        onMeta?.({ state: 'Cargando...' });
      } else if (ev.status === 'error') {
        onError?.(ev.error?.message || 'Error de stream en expo-video');
      }
    });
    const timeSub = player.addListener?.('timeUpdate', (ev) => {
      if (!active) return;
      onMeta?.({ currentTime: ev.currentTime || 0, duration: player.duration || 0 });
    });
    return () => {
      active = false;
      try { statusSub?.remove?.(); } catch {}
      try { timeSub?.remove?.(); } catch {}
    };
  }, [player, uri, paused, startAtSec, onMeta, onError]);

  useEffect(() => {
    if (!player || !uri) return;
    try {
      player.muted = muted || volumePct === 0;
      player.volume = Math.min(1, volumePct / 100);
      player.playbackRate = speed;
      if (paused) player.pause();
      else player.play();
    } catch {}
  }, [player, uri, paused, speed, muted, volumePct]);

  useEffect(() => {
    if (!player || !seekRequest || seekRequest.seq === lastSeekSeqRef.current) return;
    lastSeekSeqRef.current = seekRequest.seq;
    try {
      if (typeof player.seekTo === 'function') player.seekTo(seekRequest.sec);
      else player.currentTime = seekRequest.sec;
    } catch {}
  }, [player, seekRequest]);

  return (
    <VideoView
      player={player}
      style={styles.fill}
      nativeControls={false}
      allowsFullscreen
      contentFit={contentFit}
    />
  );
}

export default function KenjiVideoPlayer({
  stream,
  streamQueue = [],
  deadStreamIds = [],
  title,
  episodeLabel = '',
  addonBadge = '',
  hasNextEpisode = false,
  bridgeUrl,
  subtitles = [],
  initialPositionSec = 0,
  autoFailoverEnabled = true,
  onMarkStreamDead,
  onNextEpisode,
  onClose,
  onExternalOpen,
  onCopyMagnet,
  onProgress,
  onSwitchStream,
}) {
  const directUrl = isDirectPlayableUrl(stream?.url) ? stream.url.trim() : null;
  const infoHash = extractInfoHash(stream);
  const fallbackExternalUrl = stream?.magnetUrl || stream?.url || '';
  const cleanBridge = String(bridgeUrl || '').trim();
  const bridgeTarget =
    /^https?:\/\//i.test(cleanBridge) && infoHash
      ? buildBridgeStreamUrl(cleanBridge, infoHash, stream?.fileIdx)
      : null;

  const playableUri = directUrl || bridgeTarget || '';
  const riskLabel = useMemo(() => getRiskyCodecLabel(stream, playableUri), [stream, playableUri]);
  const media3Ref = useRef(null);
  const mountedRef = useRef(true);
  const lastSavedSecRef = useRef(0);
  const failoverTimerRef = useRef(null);
  const timeRef = useRef({ currentTime: Number(initialPositionSec) || 0, duration: 0 });

  const [hudVisible, setHudVisible] = useState(true);
  const [locked, setLocked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [seekRequest, setSeekRequest] = useState(null);
  const [nativeError, setNativeError] = useState('');
  const [playerState, setPlayerState] = useState(directUrl ? 'Cargando...' : 'Enlace P2P');
  const [failoverCountdown, setFailoverCountdown] = useState(0);

  const [currentTime, setCurrentTime] = useState(Number(initialPositionSec) || 0);
  const [duration, setDuration] = useState(0);
  const [volumePct, setVolumePct] = useState(100);
  const [muted, setMuted] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [aspectIdx, setAspectIdx] = useState(0);
  const [activeDrawer, setActiveDrawer] = useState(null);
  const [selectedSub, setSelectedSub] = useState(null);

  const deadSet = useMemo(() => new Set(deadStreamIds || []), [deadStreamIds]);

  const currentQueueIdx = useMemo(() => {
    if (!Array.isArray(streamQueue) || streamQueue.length === 0) return -1;
    const key = getStreamKey(stream);
    const found = streamQueue.findIndex((s) => getStreamKey(s) === key);
    return found >= 0 ? found : 0;
  }, [streamQueue, stream]);

  const nextStream = useMemo(() => {
    if (!Array.isArray(streamQueue) || streamQueue.length <= 1 || currentQueueIdx < 0) return null;
    for (let offset = 1; offset < streamQueue.length; offset += 1) {
      const candidate = streamQueue[(currentQueueIdx + offset) % streamQueue.length];
      if (!deadSet.has(getStreamKey(candidate))) return candidate;
    }
    return null;
  }, [streamQueue, currentQueueIdx, deadSet]);

  const clearFailoverTimer = useCallback(() => {
    if (failoverTimerRef.current) {
      clearInterval(failoverTimerRef.current);
      failoverTimerRef.current = null;
    }
    setFailoverCountdown(0);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearFailoverTimer();
    };
  }, [clearFailoverTimer]);

  useEffect(() => {
    clearFailoverTimer();
    setNativeError('');
    setPaused(false);
    setSelectedSub(null);
    const initSec = Number(initialPositionSec) || 0;
    timeRef.current = { currentTime: initSec, duration: 0 };
    setCurrentTime(initSec);
    setDuration(0);
    lastSavedSecRef.current = 0;
    setPlayerState(playableUri ? 'Cargando...' : 'Enlace P2P');
  }, [playableUri, stream?.id, retryNonce, initialPositionSec, clearFailoverTimer]);

  const emitProgressIfNeeded = useCallback(
    (curSec, durSec) => {
      if (!onProgress || curSec < 5) return;
      if (Math.abs(curSec - lastSavedSecRef.current) >= 15) {
        lastSavedSecRef.current = curSec;
        const ratio = durSec > 0 ? Math.max(0.05, Math.min(0.99, curSec / durSec)) : 0.25;
        onProgress({
          progress: ratio,
          positionSec: Math.floor(curSec),
          durationSec: Math.floor(durSec || 0),
        });
      }
    },
    [onProgress]
  );

  const handleExpoMeta = useCallback(
    (meta) => {
      if (!mountedRef.current) return;
      if (meta.state) setPlayerState(meta.state);
      const nextCur = typeof meta.currentTime === 'number' ? meta.currentTime : timeRef.current.currentTime;
      const nextDur =
        typeof meta.duration === 'number' && meta.duration > 0 ? meta.duration : timeRef.current.duration;
      timeRef.current = { currentTime: nextCur, duration: nextDur };
      if (typeof meta.currentTime === 'number') setCurrentTime(meta.currentTime);
      if (typeof meta.duration === 'number' && meta.duration > 0) setDuration(meta.duration);
      emitProgressIfNeeded(nextCur, nextDur);
    },
    [emitProgressIfNeeded]
  );

  const handleNativeError = useCallback(
    (msg) => {
      if (!mountedRef.current) return;
      const key = getStreamKey(stream);
      if (key) onMarkStreamDead?.(key);
      setNativeError(String(msg || 'No se pudo decodificar este stream'));
      setPlayerState('Error de stream');
      setPaused(true);

      if (autoFailoverEnabled && nextStream) {
        clearFailoverTimer();
        let left = 3;
        setFailoverCountdown(left);
        failoverTimerRef.current = setInterval(() => {
          left -= 1;
          if (!mountedRef.current) {
            clearFailoverTimer();
            return;
          }
          if (left <= 0) {
            clearFailoverTimer();
            onSwitchStream?.(nextStream);
          } else {
            setFailoverCountdown(left);
          }
        }, 1000);
      }
    },
    [stream, onMarkStreamDead, autoFailoverEnabled, nextStream, clearFailoverTimer, onSwitchStream]
  );

  const togglePlay = () => {
    if (!nativeError) setPaused((p) => !p);
  };
  const seekBy = (deltaSec) => {
    const dur = timeRef.current.duration;
    const cur = timeRef.current.currentTime;
    const next = Math.max(0, dur > 0 ? Math.min(dur, cur + deltaSec) : cur + deltaSec);
    timeRef.current.currentTime = next;
    setCurrentTime(next);
    setSeekRequest((prev) => ({ seq: (prev?.seq || 0) + 1, sec: next }));
    if (HAS_NATIVE_MEDIA3) {
      try {
        seekMedia3(media3Ref, next * 1000);
      } catch {}
    }
  };
  const cycleSpeed = () => setSpeedIdx((prev) => (prev + 1) % SPEED_MODES.length);
  const cycleAspect = () => setAspectIdx((prev) => (prev + 1) % ASPECT_MODES.length);
  const adjustVolume = (deltaPct) => {
    const nextPct = Math.max(0, Math.min(150, volumePct + deltaPct));
    setVolumePct(nextPct);
    if (HAS_NATIVE_MEDIA3) {
      try {
        setMedia3Volume(media3Ref, nextPct / 100, muted || nextPct === 0);
      } catch {}
    }
  };
  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (HAS_NATIVE_MEDIA3) {
      try {
        setMedia3Volume(media3Ref, volumePct / 100, nextMuted);
      } catch {}
    }
  };

  const progressRatio = useMemo(
    () => (!duration || duration <= 0 ? 0 : Math.max(0, Math.min(1, currentTime / duration))),
    [currentTime, duration]
  );
  const remainingText = useMemo(
    () => (!duration || duration <= 0 ? '-00:00' : `-${formatClock(Math.max(0, duration - currentTime))}`),
    [duration, currentTime]
  );
  const barWidth = Math.max(80, Dimensions.get('window').width - 150);

  if (!playableUri) {
    return (
      <SafeAreaView style={styles.player}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 10 }}>
            <Text style={styles.titleText} numberOfLines={1}>{title}</Text>
            {episodeLabel ? <Text style={styles.subTitleText} numberOfLines={1}>{episodeLabel}</Text> : null}
          </View>
          <KenjiLogo small />
        </View>
        <View style={styles.stage}>
          <WebView
            source={{
              html: `<!doctype html><html><body style="margin:0;background:#05060b;color:#e2e8f0;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100%;text-align:center;padding:16px"><div><div style="font-size:15px;font-weight:700">Motor P2P / Magnet</div><div style="font-size:12px;color:#94a3b8;margin-top:6px">Usa Abrir app, Copiar o cambia de fuente.</div></div></body></html>`,
            }}
            style={styles.fill}
          />
        </View>
        <View style={styles.bottomBar}>
          {nextStream && (
            <TouchableOpacity style={styles.pillBtn} onPress={() => onSwitchStream?.(nextStream)}>
              <Ionicons name="play-skip-forward" size={16} color="#fff" />
              <Text style={styles.pillBtnText}>Siguiente fuente</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.pillBtn, styles.accentBtn]} onPress={() => onExternalOpen?.({ ...stream, url: fallbackExternalUrl })}>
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
      <View style={styles.stage}>
        {nativeError ? (
          <View style={styles.centerBox}>
            <Ionicons name="warning-outline" size={44} color="#f43f5e" />
            <Text style={styles.p2pLabel}>{nativeError}</Text>
            {riskLabel ? <Text style={styles.warnBadge}>{riskLabel}</Text> : null}
            {failoverCountdown > 0 && nextStream ? (
              <Text style={styles.failoverText}>
                Saltando a siguiente fuente en {failoverCountdown}s...
              </Text>
            ) : null}
            <View style={styles.errorActions}>
              {failoverCountdown > 0 && (
                <TouchableOpacity style={styles.pillBtn} onPress={clearFailoverTimer}>
                  <Ionicons name="close-circle-outline" size={16} color="#fff" />
                  <Text style={styles.pillBtnText}>Cancelar auto-salto</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.pillBtn} onPress={() => setRetryNonce((n) => n + 1)}>
                <Ionicons name="refresh" size={16} color="#fff" />
                <Text style={styles.pillBtnText}>Reintentar</Text>
              </TouchableOpacity>
              {nextStream && (
                <TouchableOpacity
                  style={[styles.pillBtn, styles.accentBtn]}
                  onPress={() => {
                    clearFailoverTimer();
                    onSwitchStream?.(nextStream);
                  }}
                >
                  <Ionicons name="play-skip-forward" size={16} color="#fff" />
                  <Text style={styles.pillBtnText}>Siguiente fuente</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.pillBtn} onPress={() => onExternalOpen?.({ ...stream, url: playableUri })}>
                <Ionicons name="open-outline" size={16} color="#fff" />
                <Text style={styles.pillBtnText}>VLC / MX</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pillBtn} onPress={onClose}>
                <Text style={styles.pillBtnText}>Volver</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : HAS_NATIVE_MEDIA3 && Media3PlayerView ? (
          <Media3PlayerView
            key={`${playableUri}-${retryNonce}`}
            ref={media3Ref}
            style={styles.fill}
            sourceUrl={playableUri}
            paused={paused}
            speed={SPEED_MODES[speedIdx]}
            muted={muted || volumePct === 0}
            resizeMode={ASPECT_MODES[aspectIdx]}
            onMedia3State={(ev) => {
              const nativeEv = ev?.nativeEvent || {};
              if (nativeEv.error) {
                handleNativeError(nativeEv.error);
                return;
              }
              if (nativeEv.state) setPlayerState(nativeEv.state);
              const nextCur =
                typeof nativeEv.positionMs === 'number'
                  ? nativeEv.positionMs / 1000
                  : timeRef.current.currentTime;
              const nextDur =
                typeof nativeEv.durationMs === 'number' && nativeEv.durationMs > 0
                  ? nativeEv.durationMs / 1000
                  : timeRef.current.duration;
              timeRef.current = { currentTime: nextCur, duration: nextDur };
              if (typeof nativeEv.positionMs === 'number') setCurrentTime(nextCur);
              if (typeof nativeEv.durationMs === 'number' && nativeEv.durationMs > 0) setDuration(nextDur);
              emitProgressIfNeeded(nextCur, nextDur);
            }}
          />
        ) : (
          <ExpoVideoStage
            key={`${playableUri}-${retryNonce}`}
            uri={playableUri}
            paused={paused}
            speed={SPEED_MODES[speedIdx]}
            muted={muted}
            volumePct={volumePct}
            contentFit={ASPECT_MODES[aspectIdx]}
            startAtSec={Number(initialPositionSec) || 0}
            seekRequest={seekRequest}
            onMeta={handleExpoMeta}
            onError={handleNativeError}
          />
        )}

        <TouchableOpacity
          activeOpacity={1}
          style={styles.tapBackdrop}
          onPress={() => {
            setActiveDrawer(null);
            setHudVisible((v) => !v);
          }}
        />

        {hudVisible && (
          <TouchableOpacity activeOpacity={1} style={styles.lockFloat} onPress={() => setLocked((l) => !l)}>
            <Ionicons name={locked ? 'lock-closed' : 'lock-open-outline'} size={18} color="#fff" />
          </TouchableOpacity>
        )}

        {hudVisible && !locked && !nativeError && (
          <>
            <View style={styles.topOverlay}>
              <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
                <Ionicons name="chevron-back" size={26} color="#fff" />
              </TouchableOpacity>
              <View style={styles.titleBlock}>
                <View style={styles.titleRow}>
                  <Text style={styles.titleText} numberOfLines={1}>{title}</Text>
                  {addonBadge ? (
                    <View style={styles.addonPill}>
                      <Text style={styles.addonPillText}>{addonBadge}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.subTitleText} numberOfLines={1}>
                  {[
                    episodeLabel,
                    currentQueueIdx >= 0 ? `Fuente ${currentQueueIdx + 1}/${streamQueue.length}` : '',
                    selectedSub ? `SUB: ${selectedSub.lang}` : '',
                    riskLabel || playerState,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              </View>
              <View style={styles.topActions}>
                {hasNextEpisode && (
                  <TouchableOpacity style={styles.circleBtn} onPress={() => onNextEpisode?.()}>
                    <Ionicons name="play-skip-forward-circle-outline" size={20} color="#4ade80" />
                  </TouchableOpacity>
                )}
                {nextStream && (
                  <TouchableOpacity style={styles.circleBtn} onPress={() => onSwitchStream?.(nextStream)}>
                    <Ionicons name="swap-horizontal" size={18} color="#38bdf8" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.circleBtn} onPress={() => onExternalOpen?.({ ...stream, url: playableUri })}>
                  <Ionicons name="link-outline" size={18} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.circleBtn} onPress={() => setLocked(true)}>
                  <Ionicons name="lock-closed-outline" size={18} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            {activeDrawer === 'subs' && (
              <View style={styles.drawer}>
                <View style={styles.drawerHead}>
                  <Text style={styles.drawerTitle}>Subtítulos ({subtitles.length})</Text>
                  <TouchableOpacity onPress={() => setActiveDrawer(null)}>
                    <Ionicons name="close" size={20} color="#cbd5e1" />
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ maxHeight: 170 }}>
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
                      <Text style={styles.drawerText}>{sub.lang} • {sub.label}</Text>
                    </TouchableOpacity>
                  ))}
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
                  <TouchableOpacity style={styles.iconBtn} onPress={cycleAspect}>
                    <Ionicons name="scan-outline" size={20} color="#e2e8f0" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.speedBtn} onPress={cycleSpeed}>
                    <Text style={styles.speedText}>{SPEED_MODES[speedIdx]}x</Text>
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
                </View>
              </View>
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  player: { flex: 1, backgroundColor: '#000' },
  stage: { flex: 1, width: '100%', backgroundColor: '#000', justifyContent: 'center' },
  fill: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  tapBackdrop: { ...StyleSheet.absoluteFillObject, zIndex: 2 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#090c16' },
  topOverlay: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, backgroundColor: 'rgba(0,0,0,0.68)', zIndex: 5 },
  titleBlock: { flex: 1, marginHorizontal: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  titleText: { color: '#fff', fontSize: 16, fontWeight: '700', flexShrink: 1 },
  addonPill: { marginLeft: 8, backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  addonPillText: { color: '#f8fafc', fontSize: 10, fontWeight: '800' },
  subTitleText: { color: '#cbd5e1', fontSize: 12, marginTop: 2 },
  topActions: { flexDirection: 'row', alignItems: 'center' },
  circleBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  lockFloat: { position: 'absolute', left: 16, top: '46%', width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', zIndex: 6 },
  drawer: { position: 'absolute', right: 16, bottom: 92, width: 280, backgroundColor: 'rgba(12,17,30,0.95)', borderRadius: 14, borderWidth: 1, borderColor: '#334155', padding: 12, zIndex: 8 },
  drawerHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  drawerTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  drawerRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  drawerText: { color: '#e2e8f0', fontSize: 12 },
  bottomOverlay: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 14, backgroundColor: 'rgba(0,0,0,0.74)', zIndex: 5 },
  scrubberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  timeText: { color: '#e2e8f0', fontSize: 12, fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  trackFill: { height: 4, backgroundColor: '#a855f7' },
  controlsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  leftControls: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  rightControls: { flexDirection: 'row', alignItems: 'center' },
  playCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  iconBtn: { padding: 6 },
  volTrack: { width: 72, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden', marginHorizontal: 6 },
  volFill: { height: 4, backgroundColor: '#f59e0b' },
  boostText: { color: '#fbbf24', fontSize: 12, fontWeight: '800', marginLeft: 4 },
  speedBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  speedText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  bottomBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, backgroundColor: '#090c16', gap: 8 },
  pillBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, gap: 6 },
  accentBtn: { backgroundColor: '#0284c7' },
  pillBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  centerBox: { alignItems: 'center', paddingHorizontal: 24, zIndex: 10 },
  p2pLabel: { color: '#f8fafc', fontSize: 14, fontWeight: '700', marginTop: 10, textAlign: 'center' },
  warnBadge: { color: '#fbbf24', fontSize: 12, marginTop: 6, textAlign: 'center' },
  failoverText: { color: '#38bdf8', fontSize: 12, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  errorActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 14 },
});
