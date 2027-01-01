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
import androidx.media3.ui.PlayerView

class KenjiMedia3PlayerView(context: Context) : FrameLayout(context) {
  private val exoPlayer: ExoPlayer = ExoPlayer.Builder(context).build()
  private val playerView: PlayerView = PlayerView(context).apply {
    useController = false
    player = this@KenjiMedia3PlayerView.exoPlayer
  }

  var onStateChange: ((String, Long, Long) -> Unit)? = null

  init {
    addView(playerView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    exoPlayer.addListener(object : Player.Listener {
      override fun onPlaybackStateChanged(playbackState: Int) {
        val label = when (playbackState) {
          Player.STATE_BUFFERING -> "Cargando..."
          Player.STATE_READY -> "Reproduciendo"
          Player.STATE_ENDED -> "Finalizado"
          else -> "Listo"
        }
        onStateChange?.invoke(
          label,
          exoPlayer.currentPosition.coerceAtLeast(0L),
          exoPlayer.duration.coerceAtLeast(0L)
        )
      }

      override fun onPlayerError(error: PlaybackException) {
        onStateChange?.invoke(
          "Error Media3",
          exoPlayer.currentPosition.coerceAtLeast(0L),
          exoPlayer.duration.coerceAtLeast(0L)
        )
      }
    })
  }

  fun setSourceUrl(url: String?, paused: Boolean, speed: Float) {
    exoPlayer.setPlaybackSpeed(speed.coerceIn(0.25f, 3.0f))
    if (url.isNullOrBlank()) {
      exoPlayer.stop()
      return
    }
    val currentUri = exoPlayer.currentMediaItem?.localConfiguration?.uri?.toString()
    if (currentUri != url) {
      exoPlayer.setMediaItem(MediaItem.fromUri(Uri.parse(url)))
      exoPlayer.prepare()
    }
    exoPlayer.playWhenReady = !paused
  }

  fun seekToMs(ms: Long) {
    exoPlayer.seekTo(ms.coerceAtLeast(0L))
  }

  fun setVolumeGain(gain: Float, muted: Boolean) {
    exoPlayer.volume = if (muted) 0f else gain.coerceIn(0f, 1.5f)
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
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
  private var sourceUrl: String? = null
  private var paused: Boolean = false
  private var speed: Float = 1f

  override fun getName(): String = "KenjiMedia3PlayerView"

  override fun createViewInstance(reactContext: ThemedReactContext): KenjiMedia3PlayerView {
    val view = KenjiMedia3PlayerView(reactContext)
    view.onStateChange = { state, posMs, durMs ->
      val payload = Arguments.createMap().apply {
        putString("state", state)
        putDouble("positionMs", posMs.toDouble())
        putDouble("durationMs", durMs.toDouble())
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

  @ReactProp(name = "sourceUrl")
  fun setSourceUrl(view: KenjiMedia3PlayerView, url: String?) {
    sourceUrl = url
    view.setSourceUrl(sourceUrl, paused, speed)
  }

  @ReactProp(name = "paused", defaultBoolean = false)
  fun setPaused(view: KenjiMedia3PlayerView, isPaused: Boolean) {
    paused = isPaused
    view.setSourceUrl(sourceUrl, paused, speed)
  }

  @ReactProp(name = "speed", defaultFloat = 1f)
  fun setSpeed(view: KenjiMedia3PlayerView, playbackSpeed: Float) {
    speed = playbackSpeed
    view.setSourceUrl(sourceUrl, paused, speed)
  }

  override fun receiveCommand(root: KenjiMedia3PlayerView, commandId: String?, args: ReadableArray?) {
    when (commandId) {
      "seekTo" -> {
        val ms = args?.getDouble(0)?.toLong() ?: 0L
        root.seekToMs(ms)
      }
      "setVolume" -> {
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
    `    implementation "androidx.media3:media3-ui:${MEDIA3_VERSION}"`,
    `    implementation "io.coil-kt:coil:${COIL_VERSION}"`,
  ].join('\n');

  if (!content.includes('androidx.media3:media3-exoplayer')) {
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
    if (!contents.includes('com.kenjitv.nativeui.KenjiNativePackage')) {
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
      }
    }
    cfg.modResults.contents = contents;
    return cfg;
  });

  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-feature'] = manifest['uses-feature'] || [];

    const ensureFeature = (name, required) => {
      const exists = manifest['uses-feature'].some(
        (f) => f.$?.['android:name'] === name
      );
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
