import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { MediaInfo, MediaItem } from '../types';
import { C } from '../theme';
import { fmtSize, fmtTime } from '../utils';
import { Thumb } from './VideoCard';

type Props = {
  item: MediaItem;
  info: MediaInfo | null;
  queue: MediaItem[]; // everything except current, in order
  downloadProgress?: number;
  onSaveOffline: () => void;
  onPlay: (it: MediaItem) => void;
  onMove: (id: string, dir: -1 | 1) => void;
};

function resLabel(h: number) {
  if (h >= 2000) return '4K';
  if (h >= 1400) return '1440p';
  if (h >= 1000) return '1080p';
  if (h >= 700) return '720p';
  if (h > 0) return `${h}p`;
  return '';
}

export default function WatchDetails(p: Props) {
  const [open, setOpen] = useState(false);
  const { item, info } = p;
  const badge = [
    info ? resLabel(info.height) : '',
    info?.codecs ? info.codecs.split(',')[0] : '',
    info && info.audioTracks.length ? `${info.audioTracks.length} audio` : '',
    item.ext?.toUpperCase(),
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={{ padding: 12 }}>
        <Text style={styles.title}>{item.title}</Text>
        {!!badge && <Text style={styles.badge}>{badge}</Text>}
        <Text style={styles.channel}>{item.channel}</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
          {item.source !== 'offline' ? (
            <Pressable style={styles.pill} onPress={p.onSaveOffline} disabled={p.downloadProgress !== undefined}>
              <Icon name="download" size={18} color={C.text} />
              <Text style={styles.pillText}>
                {p.downloadProgress !== undefined ? `Saving ${Math.round(p.downloadProgress * 100)}%` : 'Save to Offline'}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.pill}>
              <Icon name="download-done" size={18} color={C.text} />
              <Text style={styles.pillText}>Saved offline</Text>
            </View>
          )}
          <Pressable style={styles.pill} onPress={() => setOpen((o) => !o)}>
            <Icon name="info-outline" size={18} color={C.text} />
            <Text style={styles.pillText}>Media Info</Text>
          </Pressable>
        </ScrollView>

        <Pressable style={styles.desc} onPress={() => setOpen((o) => !o)}>
          <Text style={styles.descHead}>Technical details {open ? '▲' : '▼'}</Text>
          {open ? (
            <View style={{ marginTop: 8, gap: 4 }}>
              <Line k="Container" v={item.ext?.toUpperCase() || '—'} />
              <Line k="Resolution" v={info && info.width ? `${info.width}×${info.height}` : '—'} />
              <Line k="Video codec" v={info?.codecs || 'reported by device decoder only'} />
              <Line k="Bitrate" v={info?.bitrate ? `${(info.bitrate / 1000000).toFixed(2)} Mbps` : '—'} />
              <Line k="Duration" v={info ? fmtTime(info.duration) : '—'} />
              <Line k="Size" v={fmtSize(item.sizeBytes) || '—'} />
              <Line
                k="Audio tracks"
                v={
                  info && info.audioTracks.length
                    ? info.audioTracks.map((t) => [t.title, t.language].filter(Boolean).join(' ') || `Track ${t.index + 1}`).join(', ')
                    : '—'
                }
              />
              <Line k="Subtitle tracks" v={info ? String(info.textTracks.length) : '—'} />
            </View>
          ) : (
            <Text style={styles.descSub} numberOfLines={1}>
              {item.source === 'online' ? item.uri : 'Tap for container, codec and track details'}
            </Text>
          )}
        </Pressable>
      </View>

      <Text style={styles.upNext}>Up next</Text>
      {p.queue.length === 0 && <Text style={styles.empty}>Add more videos to build a queue.</Text>}
      {p.queue.map((it, i) => (
        <Pressable key={it.id} style={styles.qRow} onPress={() => p.onPlay(it)}>
          <Thumb item={it} style={styles.qThumb} />
          <View style={{ flex: 1 }}>
            <Text style={styles.qTitle} numberOfLines={2}>{it.title}</Text>
            <Text style={styles.qMeta} numberOfLines={1}>{it.channel}</Text>
          </View>
          <View>
            <Pressable hitSlop={6} onPress={() => p.onMove(it.id, -1)} disabled={i === 0}>
              <Icon name="keyboard-arrow-up" size={24} color={i === 0 ? '#444' : C.text} />
            </Pressable>
            <Pressable hitSlop={6} onPress={() => p.onMove(it.id, 1)} disabled={i === p.queue.length - 1}>
              <Icon name="keyboard-arrow-down" size={24} color={i === p.queue.length - 1 ? '#444' : C.text} />
            </Pressable>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Text style={[styles.descSub, { width: 110 }]}>{k}</Text>
      <Text style={[styles.descSub, { color: C.text, flex: 1 }]}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: C.text, fontSize: 18, fontWeight: '600', lineHeight: 24 },
  badge: { color: C.sub, fontSize: 12, marginTop: 6 },
  channel: { color: C.text, fontSize: 14, marginTop: 10, fontWeight: '500' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#272727',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    marginRight: 8,
  },
  pillText: { color: C.text, fontSize: 13, fontWeight: '500' },
  desc: { backgroundColor: '#272727', borderRadius: 12, padding: 12, marginTop: 14 },
  descHead: { color: C.text, fontSize: 13, fontWeight: '600' },
  descSub: { color: C.sub, fontSize: 12, marginTop: 4 },
  upNext: { color: C.text, fontSize: 16, fontWeight: '600', paddingHorizontal: 12, marginTop: 6, marginBottom: 8 },
  empty: { color: C.sub, paddingHorizontal: 12 },
  qRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 6, gap: 10, alignItems: 'center' },
  qThumb: { width: 140, aspectRatio: 16 / 9, borderRadius: 8 },
  qTitle: { color: C.text, fontSize: 13, fontWeight: '500' },
  qMeta: { color: C.sub, fontSize: 11, marginTop: 3 },
});
