import React, { useState, useEffect } from 'react';
import {
  Image,
  Platform,
  UIManager,
  requireNativeComponent,
  dispatchViewManagerCommand,
  findNodeHandle,
} from 'react-native';

function getSafeViewManagerConfig(name) {
  if (Platform.OS !== 'android') return null;
  try {
    const cfg = UIManager?.getViewManagerConfig?.(name);
    return cfg && typeof cfg === 'object' ? cfg : null;
  } catch {
    return null;
  }
}

const coilConfig = getSafeViewManagerConfig('KenjiCoilPosterView');
const media3Config = getSafeViewManagerConfig('KenjiMedia3PlayerView');

export const HAS_NATIVE_COIL = Boolean(coilConfig);
export const HAS_NATIVE_MEDIA3 = Boolean(media3Config);

function safeRequireNativeComponent(name, enabled) {
  if (!enabled) return null;
  try {
    return requireNativeComponent(name);
  } catch {
    return null;
  }
}

const NativeCoilPoster = safeRequireNativeComponent('KenjiCoilPosterView', HAS_NATIVE_COIL);
const NativeMedia3Player = safeRequireNativeComponent('KenjiMedia3PlayerView', HAS_NATIVE_MEDIA3);

export function CoilPosterImage({ uri, style, resizeMode = 'cover', onError }) {
  const [nativeFailed, setNativeFailed] = useState(false);

  useEffect(() => {
    setNativeFailed(false);
  }, [uri]);

  if (!uri) {
    return <Image source={undefined} style={style} resizeMode={resizeMode} onError={onError} />;
  }

  if (HAS_NATIVE_COIL && NativeCoilPoster && !nativeFailed) {
    return (
      <NativeCoilPoster
        sourceUrl={uri}
        style={style}
        onError={() => {
          setNativeFailed(true);
          onError?.();
        }}
      />
    );
  }

  return <Image source={{ uri }} style={style} resizeMode={resizeMode} onError={onError} />;
}

export const Media3PlayerView = HAS_NATIVE_MEDIA3 ? NativeMedia3Player : null;

function dispatchNativeCommand(ref, config, commandName, args) {
  if (!HAS_NATIVE_MEDIA3 || !ref?.current) return;
  try {
    const tag = findNodeHandle(ref.current);
    if (!tag) return;
    const cmd = config?.Commands && commandName in config.Commands ? config.Commands[commandName] : commandName;
    dispatchViewManagerCommand(tag, cmd, args);
  } catch {}
}

export function seekMedia3(ref, positionMs) {
  dispatchNativeCommand(ref, media3Config, 'seekTo', [Math.max(0, Number(positionMs) || 0)]);
}

export function setMedia3Volume(ref, gain, muted = false) {
  const safeGain = Number.isFinite(Number(gain)) ? Math.max(0, Number(gain)) : 1;
  dispatchNativeCommand(ref, media3Config, 'setVolume', [safeGain, Boolean(muted)]);
}
