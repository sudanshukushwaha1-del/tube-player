import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { C } from '../theme';
import { MediaInfo } from '../types';

export type Page = 'main' | 'speed' | 'audio' | 'subs' | 'quality' | 'size' | 'fit';

export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
export const SUB_SIZES = [
  { label: 'Small', v: 14 },
  { label: 'Normal', v: 18 },
  { label: 'Large', v: 24 },
  { label: 'Huge', v: 30 },
];
export const FIT_MODES = [
  { label: 'Fit', v: 'contain' },
  { label: 'Fill (crop)', v: 'cover' },
  { label: 'Stretch', v: 'stretch' },
];

type Sel =
  | { kind: 'off' }
  | { kind: 'index'; v: number }
  | { kind: 'title'; v: string };

type Props = {
  visible: boolean;
  onClose: () => void;
  info: MediaInfo | null;
  rate: number;
  setRate: (n: number) => void;
  audioIdx: number | null;
  setAudioIdx: (n: number | null) => void;
  textSel: Sel;
  setTextSel: (s: Sel) => void;
  externalSubs: { title: string; type: string; uri: string }[];
  onLoadSubtitle: () => void;
  videoRes: number | null;
  setVideoRes: (n: number | null) => void;
  subSize: number;
  setSubSize: (n: number) => void;
  fit: string;
  setFit: (s: string) => void;
};

function Row({
  label,
  value,
  onPress,
  selected,
  icon,
}: {
  label: string;
  value?: string;
  onPress: () => void;
  selected?: boolean;
  icon?: string;
}) {
  return (
    <Pressable onPress={onPress} style={styles.row} android_ripple={{ color: '#333' }}>
      <View style={styles.rowLeft}>
        {icon ? <Icon name={icon as any} size={22} color={C.text} style={{ marginRight: 14 }} /> : null}
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      {selected ? <Icon name="check" size={20} color={C.text} /> : null}
      {!selected && !value ? null : null}
    </Pressable>
  );
}

export default function SettingsSheet(p: Props) {
  const [page, setPage] = useState<Page>('main');
  const close = () => {
    setPage('main');
    p.onClose();
  };
  const info = p.info;
  const audioTracks = info?.audioTracks ?? [];
  const textTracks = info?.textTracks ?? [];
  const heights = info?.videoHeights ?? [];

  const audioLabel = (t: { index: number; title?: string; language?: string }) =>
    [t.title, t.language && t.language !== 'und' ? `(${t.language})` : ''].filter(Boolean).join(' ') ||
    `Track ${t.index + 1}`;

  const textValue =
    p.textSel.kind === 'off'
      ? 'Off'
      : p.textSel.kind === 'title'
      ? p.textSel.v
      : textTracks.find((t) => t.index === (p.textSel as any).v)
      ? audioLabel(textTracks.find((t) => t.index === (p.textSel as any).v)!)
      : 'On';

  const titles: Record<Page, string> = {
    main: 'Settings',
    speed: 'Playback speed',
    audio: 'Audio track',
    subs: 'Subtitles',
    quality: 'Quality',
    size: 'Subtitle size',
    fit: 'Aspect',
  };

  return (
    <Modal visible={p.visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} />
      <View style={styles.sheet}>
        <View style={styles.header}>
          {page !== 'main' ? (
            <Pressable onPress={() => setPage('main')} hitSlop={10}>
              <Icon name="arrow-back" size={22} color={C.text} />
            </Pressable>
          ) : null}
          <Text style={styles.title}>{titles[page]}</Text>
          <Pressable onPress={close} hitSlop={10}>
            <Icon name="close" size={22} color={C.text} />
          </Pressable>
        </View>
        <ScrollView style={{ maxHeight: 340 }}>
          {page === 'main' && (
            <>
              <Row icon="speed" label="Playback speed" value={p.rate === 1 ? 'Normal' : `${p.rate}x`} onPress={() => setPage('speed')} />
              <Row
                icon="audiotrack"
                label="Audio track"
                value={
                  p.audioIdx === null
                    ? audioTracks.length
                      ? 'Auto'
                      : 'Default'
                    : audioLabel(audioTracks.find((t) => t.index === p.audioIdx) ?? { index: p.audioIdx })
                }
                onPress={() => setPage('audio')}
              />
              <Row icon="closed-caption" label="Subtitles" value={textValue} onPress={() => setPage('subs')} />
              <Row icon="text-fields" label="Subtitle size" value={SUB_SIZES.find((s) => s.v === p.subSize)?.label} onPress={() => setPage('size')} />
              <Row
                icon="high-quality"
                label="Quality"
                value={p.videoRes ? `${p.videoRes}p` : 'Auto'}
                onPress={() => setPage('quality')}
              />
              <Row icon="aspect-ratio" label="Aspect" value={FIT_MODES.find((f) => f.v === p.fit)?.label} onPress={() => setPage('fit')} />
            </>
          )}

          {page === 'speed' &&
            SPEEDS.map((s) => (
              <Row key={s} label={s === 1 ? 'Normal' : `${s}x`} selected={p.rate === s} onPress={() => { p.setRate(s); setPage('main'); }} />
            ))}

          {page === 'audio' && (
            <>
              <Row label="Auto" selected={p.audioIdx === null} onPress={() => { p.setAudioIdx(null); setPage('main'); }} />
              {audioTracks.map((t) => (
                <Row key={t.index} label={audioLabel(t)} selected={p.audioIdx === t.index} onPress={() => { p.setAudioIdx(t.index); setPage('main'); }} />
              ))}
              {audioTracks.length === 0 && <Text style={styles.empty}>No selectable audio tracks reported for this file.</Text>}
            </>
          )}

          {page === 'subs' && (
            <>
              <Row label="Off" selected={p.textSel.kind === 'off'} onPress={() => { p.setTextSel({ kind: 'off' }); setPage('main'); }} />
              {textTracks.map((t) => (
                <Row
                  key={'e' + t.index}
                  label={audioLabel(t)}
                  selected={p.textSel.kind === 'index' && p.textSel.v === t.index}
                  onPress={() => { p.setTextSel({ kind: 'index', v: t.index }); setPage('main'); }}
                />
              ))}
              {p.externalSubs.map((t) => (
                <Row
                  key={t.uri}
                  label={t.title}
                  selected={p.textSel.kind === 'title' && p.textSel.v === t.title}
                  onPress={() => { p.setTextSel({ kind: 'title', v: t.title }); setPage('main'); }}
                />
              ))}
              <Row icon="folder-open" label="Load subtitle file (.srt .vtt .ass)…" onPress={() => { close(); p.onLoadSubtitle(); }} />
            </>
          )}

          {page === 'size' &&
            SUB_SIZES.map((s) => (
              <Row key={s.v} label={s.label} selected={p.subSize === s.v} onPress={() => { p.setSubSize(s.v); setPage('main'); }} />
            ))}

          {page === 'quality' && (
            <>
              <Row label="Auto" selected={p.videoRes === null} onPress={() => { p.setVideoRes(null); setPage('main'); }} />
              {heights.map((h) => (
                <Row key={h} label={`${h}p`} selected={p.videoRes === h} onPress={() => { p.setVideoRes(h); setPage('main'); }} />
              ))}
              {heights.length === 0 && <Text style={styles.empty}>Only adaptive streams (HLS / DASH) offer multiple qualities.</Text>}
            </>
          )}

          {page === 'fit' &&
            FIT_MODES.map((f) => (
              <Row key={f.v} label={f.label} selected={p.fit === f.v} onPress={() => { p.setFit(f.v); setPage('main'); }} />
            ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: '#212121',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    paddingBottom: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    gap: 12,
  },
  title: { color: C.text, fontSize: 16, fontWeight: '600', flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  rowLabel: { color: C.text, fontSize: 15 },
  rowValue: { color: C.sub, fontSize: 14, maxWidth: 160 },
  empty: { color: C.sub, padding: 18 },
});
