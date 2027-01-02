const fs = require('fs');
const path = require('path');
const { withDangerousMod, withMainApplication, withAndroidManifest } = require('@expo/config-plugins');

const MEDIA3_VERSION = '1.4.1';
const COIL_VERSION = '2.7.0';

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeKotlinFiles(androidRoot) {
  const pkgDir = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'kenjitv', 'nativeui');
  ensureDir(pkgDir);

  fs.writeFileSync(
    path.join(pkgDir, 'KenjiCoilPosterView.kt'),
    `package com.kenjitv.nativeui

import android.content.Context
import android.widget.ImageView
import coil.load
import coil.request.CachePolicy

class KenjiCoilPosterView(context: Context) : ImageView(context) {
  init {
    scaleType = ScaleType.CENTER_CROP
    setBackgroundColor(0xFF111827.toInt())
  }

  fun setPosterUrl(url: String?) {
    if (url.isNullOrBlank()) {
      setImageDrawable(null)
      return
    }
    load(url) {
      crossfade(true)
      diskCachePolicy(CachePolicy.ENABLED)
      memoryCachePolicy(CachePolicy.ENABLED)
    }
  }
}
`
  );

  fs.writeFileSync(
    path.join(pkgDir, 'KenjiMedia3PlayerView.kt'),
    `package com.kenjitv.nativeui

import android.content.Context
import android.net.Uri
import android.widget.FrameLayout
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView

class KenjiMedia3PlayerView(context: Context) : FrameLayout(context) {
  private val exoPlayer: ExoPlayer = ExoPlayer.Builder(context).build()
  private val playerView: PlayerView = PlayerView(context).apply {
    useController = false
    player = this@KenjiMedia3PlayerView.exoPlayer
  }

  private var pendingUrl: String? = null
  private var pendingPaused: Boolean = false
  private var pendingSpeed: Float = 1f
  private var pendingVolume: Float = 1f
  private var pendingMuted: Boolean = false
  private var released: Boolean = false

  var onStateChange: ((String, Long, Long, String?) -> Unit)? = null

  init {
    addView(playerView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    exoPlayer.addListener(object : Player.Listener {
      override fun onPlaybackStateChanged(playbackState: Int) {
        if (released) return
        val label = when (playbackState) {
          Player.STATE_BUFFERING -> "Cargando..."
          Player.STATE_READY -> "Reproduciendo"
          Player.STATE_ENDED -> "Finalizado"
          else -> "Listo"
        }
        onStateChange?.invoke(
          label,
          exoPlayer.currentPosition.coerceAtLeast(0L),
          exoPlayer.duration.coerceAtLeast(0L),
          null
        )
      }

      override fun onPlayerError(error: PlaybackException) {
        if (released) return
        val msg = error.errorCodeName ?: error.message ?: "Error Media3"
        onStateChange?.invoke(
          "Error Media3",
          exoPlayer.currentPosition.coerceAtLeast(0L),
          exoPlayer.duration.coerceAtLeast(0L),
          msg
        )
      }
    })
  }

  fun updatePlayback(url: String? = pendingUrl, paused: Boolean = pendingPaused, speed: Float = pendingSpeed) {
    if (released) return
    pendingUrl = url
    pendingPaused = paused
    pendingSpeed = speed.coerceIn(0.25f, 3.0f)

    exoPlayer.setPlaybackSpeed(pendingSpeed)
    if (url.isNullOrBlank()) {
      exoPlayer.stop()
      return
    }
    val currentUri = exoPlayer.currentMediaItem?.localConfiguration?.uri?.toString()
    if (currentUri != url) {
      exoPlayer.setMediaItem(MediaItem.fromUri(Uri.parse(url)))
      exoPlayer.prepare()
    }
    exoPlayer.playWhenReady = !pendingPaused
  }

  fun setResizeModeName(mode: String?) {
    if (released) return
    playerView.resizeMode = when (mode?.lowercase()) {
      "cover", "zoom" -> AspectRatioFrameLayout.RESIZE_MODE_ZOOM
      "fill" -> AspectRatioFrameLayout.RESIZE_MODE_FILL
      else -> AspectRatioFrameLayout.RESIZE_MODE_FIT
    }
  }

  fun seekToMs(ms: Long) {
    if (released) return
    exoPlayer.seekTo(ms.coerceAtLeast(0L))
  }

  fun setVolumeGain(gain: Float, muted: Boolean) {
    if (released) return
    pendingVolume = gain.coerceIn(0f, 1.5f)
    pendingMuted = muted
    exoPlayer.volume = if (pendingMuted) 0f else pendingVolume
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    released = true
    exoPlayer.release()
  }
}
`
  );

  fs.writeFileSync(
    path.join(pkgDir, 'KenjiCoilPosterManager.kt'),
    `package com.kenjitv.nativeui

import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

class KenjiCoilPosterManager : SimpleViewManager<KenjiCoilPosterView>() {
  override fun getName(): String = "KenjiCoilPosterView"

  override fun createViewInstance(reactContext: ThemedReactContext): KenjiCoilPosterView =
    KenjiCoilPosterView(reactContext)

  @ReactProp(name = "sourceUrl")
  fun setSourceUrl(view: KenjiCoilPosterView, url: String?) {
    view.setPosterUrl(url)
  }
}
`
  );

  fs.writeFileSync(
    path.join(pkgDir, 'KenjiMedia3PlayerManager.kt'),
    `package com.kenjitv.nativeui

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.RCTEventEmitter

class KenjiMedia3PlayerManager : SimpleViewManager<KenjiMedia3PlayerView>() {
  override fun getName(): String = "KenjiMedia3PlayerView"

  override fun createViewInstance(reactContext: ThemedReactContext): KenjiMedia3PlayerView {
    val view = KenjiMedia3PlayerView(reactContext)
    view.onStateChange = { state, posMs, durMs, errorMsg ->
      val payload = Arguments.createMap().apply {
        putString("state", state)
        putDouble("positionMs", posMs.toDouble())
        putDouble("durationMs", durMs.toDouble())
        if (!errorMsg.isNullOrBlank()) {
          putString("error", errorMsg)
        }
      }
      reactContext
        .getJSModule(RCTEventEmitter::class.java)
        .receiveEvent(view.id, "onMedia3State", payload)
    }
    return view
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> = mutableMapOf(
    "onMedia3State" to mapOf("registrationName" to "onMedia3State")
  )

  override fun getCommandsMap(): MutableMap<String, Int> = mutableMapOf(
    "seekTo" to 1,
    "setVolume" to 2
  )

  @ReactProp(name = "sourceUrl")
  fun setSourceUrl(view: KenjiMedia3PlayerView, url: String?) {
    view.updatePlayback(url = url)
  }

  @ReactProp(name = "paused", defaultBoolean = false)
  fun setPaused(view: KenjiMedia3PlayerView, isPaused: Boolean) {
    view.updatePlayback(paused = isPaused)
  }

  @ReactProp(name = "speed", defaultFloat = 1f)
  fun setSpeed(view: KenjiMedia3PlayerView, playbackSpeed: Float) {
    view.updatePlayback(speed = playbackSpeed)
  }

  @ReactProp(name = "resizeMode")
  fun setResizeMode(view: KenjiMedia3PlayerView, resizeMode: String?) {
    view.setResizeModeName(resizeMode)
  }

  @ReactProp(name = "muted", defaultBoolean = false)
  fun setMuted(view: KenjiMedia3PlayerView, isMuted: Boolean) {
    view.setVolumeGain(1f, isMuted)
  }

  override fun receiveCommand(root: KenjiMedia3PlayerView, commandId: String?, args: ReadableArray?) {
    when (commandId) {
      "seekTo", "1" -> {
        val ms = args?.getDouble(0)?.toLong() ?: 0L
        root.seekToMs(ms)
      }
      "setVolume", "2" -> {
        val gain = args?.getDouble(0)?.toFloat() ?: 1f
        val muted = args?.getBoolean(1) ?: false
        root.setVolumeGain(gain, muted)
      }
    }
  }
}
`
  );

  fs.writeFileSync(
    path.join(pkgDir, 'KenjiNativePackage.kt'),
    `package com.kenjitv.nativeui

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class KenjiNativePackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = emptyList()

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    listOf(KenjiCoilPosterManager(), KenjiMedia3PlayerManager())
}
`
  );
}

function patchAppGradle(androidRoot) {
  const gradlePath = path.join(androidRoot, 'app', 'build.gradle');
  if (!fs.existsSync(gradlePath)) return;
  let content = fs.readFileSync(gradlePath, 'utf8');
  const snippet = [
    `    implementation "androidx.media3:media3-exoplayer:${MEDIA3_VERSION}"`,
    `    implementation "androidx.media3:media3-exoplayer-hls:${MEDIA3_VERSION}"`,
    `    implementation "androidx.media3:media3-exoplayer-dash:${MEDIA3_VERSION}"`,
    `    implementation "androidx.media3:media3-ui:${MEDIA3_VERSION}"`,
    `    implementation "io.coil-kt:coil:${COIL_VERSION}"`,
  ].join('\n');

  if (!content.includes('androidx.media3:media3-exoplayer-hls')) {
    content = content.replace(/dependencies\s*\{/, `dependencies {\n${snippet}`);
    fs.writeFileSync(gradlePath, content);
  }
}

module.exports = function withKenjiMedia3Coil(config) {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const androidRoot = cfg.modRequest.platformProjectRoot;
      writeKotlinFiles(androidRoot);
      patchAppGradle(androidRoot);
      return cfg;
    },
  ]);

  config = withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (contents.includes('com.kenjitv.nativeui.KenjiNativePackage')) {
      return cfg;
    }

    if (/PackageList\(this\)\.packages\.apply\s*\{/.test(contents)) {
      contents = contents.replace(
        /PackageList\(this\)\.packages\.apply\s*\{/,
        'PackageList(this).packages.apply {\n              add(com.kenjitv.nativeui.KenjiNativePackage())'
      );
    } else if (/packages\.apply\s*\{/.test(contents)) {
      contents = contents.replace(
        /packages\.apply\s*\{/,
        'packages.apply {\n              add(com.kenjitv.nativeui.KenjiNativePackage())'
      );
    } else if (/override fun getPackages\(\)[\s\S]*?return\s+packages/.test(contents)) {
      contents = contents.replace(
        /(override fun getPackages\(\)[\s\S]*?)(return\s+packages)/,
        '$1packages.add(com.kenjitv.nativeui.KenjiNativePackage())\n              $2'
      );
    }

    cfg.modResults.contents = contents;
    return cfg;
  });

  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-feature'] = manifest['uses-feature'] || [];

    const ensureFeature = (name, required) => {
      const exists = manifest['uses-feature'].some((f) => f.$?.['android:name'] === name);
      if (!exists) {
        manifest['uses-feature'].push({
          $: { 'android:name': name, 'android:required': String(required) },
        });
      }
    };

    ensureFeature('android.software.leanback', false);
    ensureFeature('android.hardware.touchscreen', false);

    const app = manifest.application?.[0];
    if (app) {
      app.$['android:banner'] = app.$['android:banner'] || '@mipmap/ic_launcher';
      const mainActivity = (app.activity || []).find(
        (act) => act.$?.['android:name'] === '.MainActivity'
      );
      if (mainActivity) {
        mainActivity['intent-filter'] = mainActivity['intent-filter'] || [];
        const hasLeanback = mainActivity['intent-filter'].some((flt) =>
          (flt.category || []).some(
            (c) => c.$?.['android:name'] === 'android.intent.category.LEANBACK_LAUNCHER'
          )
        );
        if (!hasLeanback) {
          mainActivity['intent-filter'].push({
            action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
            category: [{ $: { 'android:name': 'android.intent.category.LEANBACK_LAUNCHER' } }],
          });
        }
      }
    }

    return cfg;
  });

  return config;
};
