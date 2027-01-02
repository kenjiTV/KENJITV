import React from 'react';
import { Image, StyleSheet } from 'react-native';

export default function KenjiLogo({ size = 44, style }) {
  return (
    <Image
      source={require('./icon.png')}
      style={[
        styles.logo,
        { width: size, height: size, borderRadius: Math.round(size * 0.22) },
        style,
      ]}
      resizeMode="contain"
    />
  );
}

const styles = StyleSheet.create({
  logo: {
    backgroundColor: '#05060b',
  },
});
