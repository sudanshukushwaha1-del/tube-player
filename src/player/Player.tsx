import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Video, { ResizeMode, SelectedTrackType, SelectedVideoTrackType, VideoRef } from 'react-native-video';
import type { ISO639_1 } from 'react-native-video';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import Scrubber from './Scrubber';
import SettingsSheet from './SettingsSheet';
import { MediaInfo, MediaItem } from '../types';
import { C } from '../theme';
import { fmtTime } from '../utils';
import { pickSubtitle } from '../media';

type Props = {
  item: MediaItem;
  mini: boolean;
  fs: boolean;
  setFs: (b: boolean) => void;
  startAt: number;
  hasNext: boolean;
  onNext: () => void;
  onMinimize: () => void;
  onExpand: () => void;
  onClose: () => void;
  onInfo: (i: MediaInfo) => void;
  onPosition: (t: number, d: number) => void;
};

type TextSel = { kind: 'off' } | { kind: 'index'; v: number } | { kind: 'title'; v: string };

const FIT: Record<string, ResizeMode> = {
  contain: ResizeMode.CONTAIN,
  cover: ResizeMode.COVER,
  stretch: ResizeMode.STRETCH,
};

export default function Player(p: Props) {
  const { item, mini, fs } = p;
  const ref = useRef<VideoRef>(null);
  const { width, height } = useWindowDimensions();

  const [paused, setPaused] = useState(false);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(0);
  const [buf, setBuf] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [show, setShow] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [ripple, setRipple] = useState<{ side: 'l' | 'r'; n: number } | null>(null);

  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fit, setFit] = useState('contain');
  const [info, setInfo] = useState<MediaInfo | null>(null);
  const [audioIdx, setAudioIdx] = useState<number | null>(null);
  const [textSel, setTextSel] = useState<TextSel>({ kind: 'off' });
  const [externalSubs, setExternalSubs] = useState<{ title: string; type: string; uri: string; language: string }[]>([]);
  const [videoRes, setVideoRes] = useState<number | null>(null);
  const [subSize, setSubSize] = useState(18);

  const lastTap = useRef({ t: 0, side: '' });
  const rippleAnim = useRef(new Animated.Value(0)).current;

  // Orientation + keep screen awake
  useEffect(() => {
    (async () => {
      try {
        await ScreenOrientation.lockAsync(
          fs ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP
        );
      } catch {}
    })();
  }, [fs]);
  useEffect(() => {
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (!paused) {
      activateKeepAwakeAsync('tubeplayer').catch(() => {});
      return () => {
        deactivateKeepAwake('tubeplayer').catch(() => {});
      };
    }
  }, [paused]);

  // Auto-hide controls after 3s of inactivity
  useEffect(() => {
    if (!show || paused || dragging || sheet) return;
    const t = setTimeout(() => setShow(false), 3000);
    return () => clearTimeout(t);
  }, [show, paused, dragging, sheet, cur > 0]);

  const seekTo = (t: number) => {
    const c = Math.max(0, Math.min(dur || t, t));
    ref.current?.seek(c);
    setCur(c);
  };

  const onLoad = (d: any) => {
    setLoading(false);
    setError(null);
    setDur(d.duration || 0);
    const vt: any[] = d.videoTracks || [];
    const heights = Array.from(new Set(vt.map((v) => v.height).filter((h) => h > 0))).sort((a: any, b: any) => b - a) as number[];
    const mi: MediaInfo = {
      duration: d.duration || 0,
      width: d.naturalSize?.width || 0,
      height: d.naturalSize?.height || 0,
      audioTracks: (d.audioTracks || []).map((t: any) => ({ index: t.index, title: t.title, language: t.language, bitrate: t.bitrate })),
      textTracks: (d.textTracks || []).map((t: any) => ({ index: t.index, title: t.title, language: t.language })),
      videoHeights: heights.length > 1 ? heights : [],
      codecs: vt[0]?.codecs,
      bitrate: vt[0]?.bitrate,
    };
    setInfo(mi);
    p.onInfo(mi);
    if (p.startAt > 5 && d.duration && p.startAt < d.duration - 8) {
      ref.current?.seek(p.startAt); // auto-resume
    }
  };

  const onProgress = (d: any) => {
    if (dragging) return;
    setCur(d.currentTime);
    setBuf(d.playableDuration || 0);
    p.onPosition(d.currentTime, dur);
  };

  const onEnd = () => {
    if (loop) return;
    if (p.hasNext) p.onNext();
    else {
      setPaused(true);
      setShow(true);
    }
  };

  const doubleTapSeek = (side: 'l' | 'r') => {
    seekTo(cur + (side === 'r' ? 10 : -10));
    setRipple({ side, n: Date.now() });
    rippleAnim.setValue(1);
    Animated.timing(rippleAnim, { toValue: 0, duration: 650, useNativeDriver: true }).start();
  };

  const tapSide = (side: 'l' | 'r') => {
    const now = Date.now();
    if (now - lastTap.current.t < 300 && lastTap.current.side === side) {
      lastTap.current.t = 0;
      doubleTapSeek(side);
    } else {
      lastTap.current = { t: now, side };
      setShow((s) => !s);
    }
  };

  const loadSubtitle = async () => {
    const s = await pickSubtitle();
    if (!s) return;
    setExternalSubs((prev) => [...prev, { title: s.title, type: s.type, uri: s.uri, language: 'und' }]);
    setTextSel({ kind: 'title', v: s.title });
  };

  const toggleCC = () => {
    if (textSel.kind !== 'off') setTextSel({ kind: 'off' });
    else if (externalSubs.length) setTextSel({ kind: 'title', v: externalSubs[0].title });
    else if (info?.textTracks.length) setTextSel({ kind: 'index', v: info.textTracks[0].index });
    else setSheet(true);
  };

  const enterPip = () => {
    try {
      (ref.current as any)?.enterPictureInPicture?.();
    } catch {}
  };

  const selectedText: any =
    textSel.kind === 'off'
      ? { type: SelectedTrackType.DISABLED }
      : textSel.kind === 'index'
      ? { type: SelectedTrackType.INDEX, value: textSel.v }
      : { type: SelectedTrackType.TITLE, value: textSel.v };

  const selectedAudio: any =
    audioIdx === null ? undefined : { type: SelectedTrackType.INDEX, value: audioIdx };
  const selectedVideo =
    videoRes === null
      ? { type: SelectedVideoTrackType.AUTO }
      : { type: SelectedVideoTrackType.RESOLUTION, value: videoRes };

  const src: any = { uri: item.uri };
  if (item.ext === 'm3u8') src.type = 'm3u8';
  if (item.ext === 'mpd') src.type = 'mpd';

  const box = mini ? { width: 114, height: 64 } : fs ? { width, height } : { width, height: (width * 9) / 16 };

  return (
    <View style={mini ? styles.miniRow : undefined}>
      <View style={[box, { backgroundColor: '#000' }]}>
        <StatusBar hidden={fs} style="light" />
        <Video
          key={retryKey}
          ref={ref}
          source={src}
          style={StyleSheet.absoluteFill}
          resizeMode={FIT[fit]}
          paused={paused}
          rate={rate}
          repeat={loop}
          muted={muted}
          progressUpdateInterval={250}
          onLoad={onLoad}
          onProgress={onProgress}
          onBuffer={({ isBuffering }: any) => setLoading(isBuffering)}
          onEnd={onEnd}
          onError={(e: any) => {
            setLoading(false);
            setError(
              e?.error?.errorString ||
                e?.error?.localizedDescription ||
                'This file could not be played on this device (unsupported codec or unreachable URL).'
            );
          }}
          selectedTextTrack={selectedText}
          selectedAudioTrack={selectedAudio}
          selectedVideoTrack={selectedVideo}
          textTracks={externalSubs.map((s) => ({
            title: s.title,
            language: s.language as ISO639_1,
            type: s.type as any,
            uri: s.uri,
          }))}
          subtitleStyle={{ fontSize: subSize, paddingBottom: 24 }}
          enterPictureInPictureOnLeave
          playInBackground={false}
        />

        {!mini && loading && !error && (
          <View style={styles.center} pointerEvents="none">
            <ActivityIndicator size="large" color="#fff" />
          </View>
        )}

        {!mini && !!error && (
          <View style={[styles.center, { backgroundColor: 'rgba(0,0,0,0.8)', padding: 24 }]}>
            <Icon name="error-outline" size={36} color="#fff" />
            <Text style={styles.errText}>{error}</Text>
            <Pressable
              onPress={() => { setError(null); setLoading(true); setRetryKey((k) => k + 1); }}
              style={styles.retryButton}
              android_ripple={{ color: '#555' }}
            >
              <Icon name="refresh" size={18} color="#fff" />
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        )}

        {mini && <Pressable style={StyleSheet.absoluteFill} onPress={p.onExpand} />}

        {!mini && (
          <>
            {/* tap zones: single tap toggles controls, double tap seeks */}
            <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
              <Pressable style={{ flex: 1 }} onPress={() => tapSide('l')} />
              <Pressable style={{ flex: 1 }} onPress={() => tapSide('r')} />
            </View>

            {ripple && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.ripple,
                  ripple.side === 'l' ? { left: 0, borderTopRightRadius: 200, borderBottomRightRadius: 200 } : { right: 0, borderTopLeftRadius: 200, borderBottomLeftRadius: 200 },
                  { opacity: rippleAnim },
                ]}
              >
                <Icon name={ripple.side === 'l' ? 'fast-rewind' : 'fast-forward'} size={30} color="#fff" />
                <Text style={styles.rippleText}>10 seconds</Text>
              </Animated.View>
            )}

            {show && (
              <View style={styles.controls} pointerEvents="box-none">
                <View style={styles.dim} pointerEvents="none" />

                <View style={styles.topRow} pointerEvents="box-none">
                  <Pressable hitSlop={10} onPress={fs ? () => p.setFs(false) : p.onMinimize}>
                    <Icon name={fs ? 'arrow-back' : 'expand-more'} size={30} color="#fff" />
                  </Pressable>
                  <View style={{ flex: 1 }} />
                  <Pressable hitSlop={10} onPress={toggleCC} style={styles.iconBtn}>
                    <Icon name={textSel.kind === 'off' ? 'closed-caption-off' : 'closed-caption'} size={24} color="#fff" />
                  </Pressable>
                  <Pressable hitSlop={10} onPress={enterPip} style={styles.iconBtn}>
                    <Icon name="picture-in-picture-alt" size={22} color="#fff" />
                  </Pressable>
                  <Pressable hitSlop={10} onPress={() => setSheet(true)} style={styles.iconBtn}>
                    <Icon name="settings" size={24} color="#fff" />
                  </Pressable>
                </View>

                <View style={styles.midRow} pointerEvents="box-none">
                  <Pressable hitSlop={12} onPress={() => seekTo(cur - 10)}>
                    <Icon name="replay-10" size={36} color="#fff" />
                  </Pressable>
                  <Pressable
                    hitSlop={12}
                    onPress={() => {
                      setPaused((x) => !x);
                      setShow(true);
                    }}
                    style={styles.playBtn}
                  >
                    <Icon name={paused ? 'play-arrow' : 'pause'} size={44} color="#fff" />
                  </Pressable>
                  <Pressable hitSlop={12} onPress={() => seekTo(cur + 10)}>
                    <Icon name="forward-10" size={36} color="#fff" />
                  </Pressable>
                </View>

                <View style={styles.bottom} pointerEvents="box-none">
                  <View style={styles.timeRow}>
                    <Text style={styles.time}>
                      {fmtTime(cur)} <Text style={{ opacity: 0.7 }}>/ {fmtTime(dur)}</Text>
                    </Text>
                    <View style={{ flex: 1 }} />
                    {rate !== 1 && <Text style={styles.rateTag}>{rate}x</Text>}
                    <Pressable hitSlop={10} onPress={() => setMuted((m) => !m)} style={styles.iconBtn}>
                      <Icon name={muted ? 'volume-off' : 'volume-up'} size={22} color="#fff" />
                    </Pressable>
                    <Pressable hitSlop={10} onPress={() => setLoop((l) => !l)} style={styles.iconBtn}>
                      <Icon name={loop ? 'repeat-one' : 'repeat'} size={22} color={loop ? C.red : '#fff'} />
                    </Pressable>
                    {p.hasNext && (
                      <Pressable hitSlop={10} onPress={p.onNext} style={styles.iconBtn}>
                        <Icon name="skip-next" size={24} color="#fff" />
                      </Pressable>
                    )}
                    <Pressable hitSlop={10} onPress={() => p.setFs(!fs)} style={styles.iconBtn}>
                      <Icon name={fs ? 'fullscreen-exit' : 'fullscreen'} size={26} color="#fff" />
                    </Pressable>
                  </View>
                  <Scrubber cur={cur} dur={dur} buf={buf} onSeek={seekTo} onDrag={setDragging} />
                </View>
              </View>
            )}
          </>
        )}
      </View>

      {mini && (
        <>
          <Pressable style={{ flex: 1, paddingHorizontal: 12 }} onPress={p.onExpand}>
            <Text style={styles.miniTitle} numberOfLines={1}>{item.title}</Text>
            <Text style={styles.miniSub} numberOfLines={1}>{item.channel || ''}</Text>
          </Pressable>
          <Pressable hitSlop={8} onPress={() => setPaused((x) => !x)} style={styles.miniBtn}>
            <Icon name={paused ? 'play-arrow' : 'pause'} size={28} color="#fff" />
          </Pressable>
          <Pressable hitSlop={8} onPress={p.onClose} style={styles.miniBtn}>
            <Icon name="close" size={26} color="#fff" />
          </Pressable>
        </>
      )}

      <SettingsSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        info={info}
        rate={rate}
        setRate={setRate}
        audioIdx={audioIdx}
        setAudioIdx={setAudioIdx}
        textSel={textSel}
        setTextSel={setTextSel}
        externalSubs={externalSubs}
        onLoadSubtitle={loadSubtitle}
        videoRes={videoRes}
        setVideoRes={setVideoRes}
        subSize={subSize}
        setSubSize={setSubSize}
        fit={fit}
        setFit={setFit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  miniRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#212121' },
  miniTitle: { color: C.text, fontSize: 14, fontWeight: '600' },
  miniSub: { color: C.sub, fontSize: 12, marginTop: 2 },
  miniBtn: { paddingHorizontal: 10 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  errText: { color: '#fff', textAlign: 'center', marginTop: 10, fontSize: 13 },
  retryButton: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 22, backgroundColor: '#303030' },
  retryText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  controls: { ...StyleSheet.absoluteFillObject, justifyContent: 'space-between' },
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  topRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 10 },
  iconBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  midRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 36 },
  playBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: { paddingHorizontal: 12, paddingBottom: 2 },
  timeRow: { flexDirection: 'row', alignItems: 'center' },
  time: { color: '#fff', fontSize: 12, fontWeight: '500' },
  rateTag: { color: '#fff', fontSize: 12, marginRight: 6, opacity: 0.9 },
  ripple: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '34%',
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rippleText: { color: '#fff', fontSize: 12, marginTop: 2 },
});
