import AsyncStorage from '@react-native-async-storage/async-storage';

const PLATFORM_KEY = '@kenjitv_platform_v1';

export async function getSavedPlatform() {
  try {
    const value = await AsyncStorage.getItem(PLATFORM_KEY);
    return value === 'tv' || value === 'mobile' ? value : null;
  } catch {
    return null;
  }
}

export async function savePlatform(platform) {
  try {
    await AsyncStorage.setItem(PLATFORM_KEY, platform);
  } catch {
    // Ignorar errores de escritura en almacenamiento
  }
}

export async function clearPlatform() {
  try {
    await AsyncStorage.removeItem(PLATFORM_KEY);
  } catch {
    // Ignorar errores de borrado
  }
}
