import React, { useState } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function KenjiLogo({ small = false }) {
  const [imgFailed, setImgFailed] = useState(false);

  let localIcon = null;
  try {
    localIcon = require('./assets/icon.png');
  } catch {
    localIcon = null;
  }

  return (
    <View style={[styles.wrap, small ? styles.wrapSmall : styles.wrapLarge]}>
      <View style={[styles.markBox, small ? styles.markSmall : styles.markLarge]}>
        {localIcon && !imgFailed ? (
          <Image
            source={localIcon}
            style={styles.iconImg}
            resizeMode="cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <Ionicons name="tv" size={small ? 22 : 34} color="#fff" />
        )}
      </View>
      <View style={styles.textCol}>
        <Text style={[styles.brand, small ? styles.brandSmall : styles.brandLarge]}>
          KENJI<Text style={styles.accent}>TV</Text>
        </Text>
        {!small && <Text style={styles.tag}>STREAM • P2P • IPTV</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center' },
  wrapSmall: { gap: 10 },
  wrapLarge: { gap: 14, marginBottom: 6 },
  markBox: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#111827',
    borderWidth: 1.5,
    borderColor: '#e11d48',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markSmall: { width: 42, height: 42 },
  markLarge: { width: 64, height: 64, borderRadius: 16 },
  iconImg: { width: '100%', height: '100%' },
  textCol: { justifyContent: 'center' },
  brand: { color: '#f8fafc', fontWeight: '900', letterSpacing: 0.6 },
  brandSmall: { fontSize: 20 },
  brandLarge: { fontSize: 28 },
  accent: { color: '#e11d48' },
  tag: { color: '#38bdf8', fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 2 },
});
