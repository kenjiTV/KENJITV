# KenjiTV (iOS, Android y Web)

Proyecto completo de **KenjiTV** compatible con **iOS** y **Android** (React Native / Expo), con tu **logo oficial ya incluido** en la carpeta `assets/`.

## Contenido del ZIP
- `App.js`: aplicación principal con catálogo, biblioteca, gestión de addons, instalación por URL (`manifest.json`), persistencia en `AsyncStorage` y reproductor simulado.
- `KenjiLogo.js`: componente que carga el logo oficial `./assets/kenjitv-logo.png`.
- `app.json`: configuración de Expo para iOS (`bundleIdentifier`) y Android (`package`, `adaptiveIcon`, `splash`).
- `package.json`: dependencias listas para instalar.
- `assets/kenjitv-logo.png`: logo oficial integrado en la cabecera, Ajustes y reproductor.
- `assets/icon.png`: ícono de la app (1024x1024).
- `assets/adaptive-icon.png`: ícono adaptativo de Android (1024x1024).
- `assets/splash.png`: pantalla de carga con fondo `#05060b`.

## Cómo probarlo en iOS y Android
### Opción 1: Expo Go (rápido)
1. Descomprime este archivo.
2. En una terminal dentro de la carpeta ejecuta:
   ```bash
   npm install
   npx expo start
   ```
3. Escanea el código QR con la app **Expo Go** en tu iPhone o Android.

### Opción 2: Expo Snack (en el navegador)
1. Crea un Snack nuevo en `snack.expo.dev`.
2. Sube `assets/kenjitv-logo.png` dentro de la carpeta `assets/`.
3. Copia/sube `KenjiLogo.js` y `App.js`.
4. Acepta la dependencia `@react-native-async-storage/async-storage` si Snack lo pide.
