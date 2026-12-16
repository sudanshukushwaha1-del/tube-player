# TubePlayer

A YouTube-style media player for Android with a custom launcher icon: dark `#0F0F0F` UI, red scrubber, filter chips,
Up Next queue, offline downloads with auto-resume. Plays local files, direct URLs and HLS/DASH streams.

## Get the APK (no Android Studio needed)

1. Create a free account at https://github.com and make a **new empty repository**.
2. Upload everything in this folder to it (keep the `.github` folder). On the repo page use
   **Add file → Upload files**, or from a terminal:
   ```
   git init && git add . && git commit -m "TubePlayer"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
3. Open the **Actions** tab. The "Build Android APK" workflow starts by itself
   (or press **Run workflow**). The first build takes roughly 10-15 minutes.
4. When it turns green, open the run and download **TubePlayer-apk** from *Artifacts*.
   Unzip it and copy `app-release.apk` to your phone.
5. On the phone: open the APK, allow "Install unknown apps" for your file manager/browser, install.

The APK is signed with Expo's default debug key, which is fine for installing on your own phone.
It is arm64 only (virtually every phone since 2017). To build for old 32-bit phones, remove
`-PreactNativeArchitectures=arm64-v8a` from the workflow.

The GitHub Actions workflow runs Expo Doctor, generates the Android project, and builds the APK on each push to `main`.
This verifies the project/build configuration, but does not grant Google Play or Play Protect verification; publishing
through Google Play requires a production signing key, store listing, and Google's review/verification process.

## Build locally instead

Needs Node 20+, JDK 17 and the Android SDK.

```
npm install
npx expo install --fix
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

## Features

- Home feed with search and filter chips: All, Offline Downloads, Local Files, Online Streams, MKV/HEVC
- Open files, scan a whole folder, or paste a stream/download URL (+ button)
- Player: red scrubber with buffered bar and drag tooltip, double-tap left/right to seek 10s with ripple,
  auto-hiding controls (3s), speed 0.25x-2x, audio track switcher, subtitle tracks + external .srt/.vtt/.ass,
  subtitle size, quality picker (HLS/DASH), aspect modes, loop, mute, fullscreen (landscape), Picture-in-Picture,
  mini-player (tap the down arrow)
- Media Info panel with container, resolution, codec, bitrate, tracks
- "Save to Offline" for direct links and local files, Downloads tab with storage used/free
- Watch history: every video resumes from where you stopped
- Up Next queue with reorder arrows

## Codec support - what to expect

Playback uses the phone's own ExoPlayer/MediaCodec stack (via `react-native-video`), so it is hardware accelerated
but limited by the device:

- MKV, MP4, WebM, MOV, FLV, TS, HLS, DASH: supported
- H.264, VP9: supported everywhere. HEVC/H.265: most phones from ~2016. AV1: newer phones (Android 10+ with an AV1 decoder)
- AAC, MP3, FLAC, Opus, Vorbis: supported. AC3/E-AC3: usually decoded or passed through on modern phones.
  DTS and TrueHD: often unsupported (you get video without sound on those tracks)
- AVI and WMV depend on the codec inside; many play, some don't

If a file shows "could not be played", it is almost always an audio/video codec the phone has no decoder for.
Bundling libmpv/FFmpeg for truly universal playback means swapping the player component
(`src/player/Player.tsx` is the only file that talks to the video engine).

## Not included

- Hardware-decoder selector (Android picks automatically), subtitle sync delay, hover frame previews and screenshot-frame
  (no touch equivalent / not exposed by the video engine)
- yt-dlp / downloading from YouTube-style page links (cannot run on a phone, and sites forbid it). Direct file links work
- Saving HLS/DASH streams offline
