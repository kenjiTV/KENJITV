import React from 'react';
import {
  Image,
  Platform,
  UIManager,
  requireNativeComponent,
  dispatchViewManagerCommand,
} from 'react-native';

export const HAS_NATIVE_COIL =
  Platform.OS === 'android' && Boolean(UIManager.getViewManagerConfig?.('KenjiCoilPosterView'));

export const HAS_NATIVE_MEDIA3 =
  Platform.OS === 'android' && Boolean(UIManager.getViewManagerConfig?.('KenjiMedia3PlayerView'));

const NativeCoilPoster = HAS_NATIVE_COIL
  ? requireNativeComponent('KenjiCoilPosterView')
  : null;

const NativeMedia3Player = HAS_NATIVE_MEDIA3
  ? requireNativeComponent('KenjiMedia3PlayerView')
  : null;

export function CoilPosterImage({ uri, style, resizeMode = 'cover', onError }) {
  if (HAS_NATIVE_COIL && NativeCoilPoster && uri) {
    return <NativeCoilPoster sourceUrl={uri} style={style} />;
  }
  return <Image source={{ uri }} style={style} resizeMode={resizeMode} onError={onError} />;
}

export const Media3PlayerView = NativeMedia3Player;

export function seekMedia3(ref, positionMs) {
  const node = ref?.current;
  if (!node || !HAS_NATIVE_MEDIA3) return;
  dispatchViewManagerCommand(node, 'seekTo', [Math.max(0, Number(positionMs) || 0)]);
}

export function setMedia3Volume(ref, gain, muted = false) {
  const node = ref?.current;
  if (!node || !HAS_NATIVE_MEDIA3) return;
  dispatchViewManagerCommand(node, 'setVolume', [gain, Boolean(muted)]);
}
