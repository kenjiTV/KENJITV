import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

export default function TvFocusable({
  children,
  style,
  focusedStyle,
  onPress,
  isTvMode = false,
  hasTVPreferredFocus = false,
  ...props
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      focusable={isTvMode}
      hasTVPreferredFocus={isTvMode && hasTVPreferredFocus}
      style={[
        style,
        isTvMode && focused && styles.tvFocus,
        isTvMode && focused && focusedStyle,
      ]}
      {...props}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tvFocus: {
    borderColor: '#38bdf8',
    borderWidth: 3,
    transform: [{ scale: 1.04 }],
    zIndex: 10,
  },
});
