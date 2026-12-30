import React from 'react';
import { Image, StyleSheet } from 'react-native';

const KENJI_LOGO = require('./assets/kenjitv-logo.png');

export default function KenjiLogo({ small = false }) {
  return (
    <Image
      source={KENJI_LOGO}
      style={small ? styles.imgSmall : styles.img}
      resizeMode="contain"
    />
  );
}

const styles = StyleSheet.create({
  img: {
    width: 170,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#070912',
  },
  imgSmall: {
    width: 118,
    height: 38,
    borderRadius: 7,
    backgroundColor: '#070912',
  },
});
