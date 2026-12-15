import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { MediaItem } from '../types';
import { C } from '../theme';
import { fmtSize, fmtTime } from '../utils';

const SRC_LABEL = { local: 'Local', online: 'Stream', offline: 'Downloaded' } as const;

export function Thumb({ item, style }: { item: MediaItem; style: any }) {
  return (
    <View style={[style, { backgroundColor: '#1d1d1d', overflow: 'hidden' }]}>
      {item.thumb ? (
        <Image source={{ uri: item.thumb }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Icon name="movie" size={34} color="#444" />
        </View>
      )}
      {!!item.duration && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{fmtTime(item.duration)}</Text>
        </View>
      )}
    </View>
  );
}

export default function VideoCard({
  item,
  progress,
  onPress,
  onLongPress,
}: {
  item: MediaItem;
  progress?: number; // 0..1 watched
  onPress: () => void;
  onLongPress: () => void;
}) {
  const meta = [item.channel, SRC_LABEL[item.source], item.ext?.toUpperCase(), fmtSize(item.sizeBytes)]
    .filter(Boolean)
    .join(' • ');
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} style={{ marginBottom: 20 }}>
      <View>
        <Thumb item={item} style={styles.thumb} />
        {!!progress && progress > 0.01 && (
          <View style={styles.progTrack}>
            <View style={[styles.progFill, { width: `${Math.min(1, progress) * 100}%` }]} />
          </View>
        )}
      </View>
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Icon name={item.source === 'online' ? 'public' : item.source === 'offline' ? 'download-done' : 'folder'} size={20} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.meta} numberOfLines={1}>{meta}</Text>
        </View>
        <Pressable hitSlop={10} onPress={onLongPress}>
          <Icon name="more-vert" size={22} color={C.text} />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  thumb: { width: '100%', aspectRatio: 16 / 9 },
  badge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  progTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  progFill: { height: 3, backgroundColor: C.red },
  row: { flexDirection: 'row', paddingHorizontal: 12, paddingTop: 10, gap: 12, alignItems: 'flex-start' },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#3a3a3a', alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontSize: 15, fontWeight: '500', lineHeight: 20 },
  meta: { color: C.sub, fontSize: 12, marginTop: 3 },
});
