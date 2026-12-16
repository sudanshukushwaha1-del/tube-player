import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from './src/theme';
import { Filter, MediaInfo, MediaItem } from './src/types';
import { loadLibrary, loadPositions, saveLibrary, savePositions } from './src/storage';
import {
  deleteOfflineFile,
  freeSpace,
  makeOnlineItem,
  makeThumb,
  pickFiles,
  saveOffline,
  scanFolder,
} from './src/media';
import { fmtSize } from './src/utils';
import Player from './src/player/Player';
import VideoCard, { Thumb } from './src/components/VideoCard';
import AddSheet from './src/components/AddSheet';
import WatchDetails from './src/components/WatchDetails';

const FILTERS: Filter[] = ['All', 'Offline Downloads', 'Local Files', 'Online Streams', 'MKV/HEVC'];
const NAV_H = 56;

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

function Root() {
  const insets = useSafeAreaInsets();

  const [items, setItems] = useState<MediaItem[]>([]);
  const [positions, setPositions] = useState<Record<string, number>>({});
  const posRef = useRef<Record<string, number>>({});
  const lastSave = useRef(0);
  const loaded = useRef(false);

  const [tab, setTab] = useState<'home' | 'downloads'>('home');
  const [filter, setFilter] = useState<Filter>('All');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const [currentId, setCurrentId] = useState<string | null>(null);
  const [mini, setMini] = useState(false);
  const [fs, setFs] = useState(false);
  const [info, setInfo] = useState<MediaInfo | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dl, setDl] = useState<Record<string, number>>({});
  const [free, setFree] = useState(0);

  // ---- persistence ----
  useEffect(() => {
    (async () => {
      const [lib, pos] = await Promise.all([loadLibrary(), loadPositions()]);
      setItems(lib);
      setPositions(pos);
      posRef.current = pos;
      loaded.current = true;
      setFree(await freeSpace());
    })();
  }, []);

  useEffect(() => {
    if (loaded.current) saveLibrary(items);
  }, [items]);

  // ---- back button ----
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (fs) {
        setFs(false);
        return true;
      }
      if (currentId && !mini) {
        setMini(true);
        return true;
      }
      if (searching) {
        setSearching(false);
        setQuery('');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [fs, currentId, mini, searching]);

  const current = useMemo(() => items.find((i) => i.id === currentId) || null, [items, currentId]);
  const currentIdx = items.findIndex((i) => i.id === currentId);
  const next = currentIdx >= 0 && currentIdx < items.length - 1 ? items[currentIdx + 1] : null;
  const queue = useMemo(() => items.filter((i) => i.id !== currentId), [items, currentId]);

  const play = useCallback((it: MediaItem) => {
    // Flush the old video's most recent position before its keyed player unmounts.
    if (currentId) savePositions(posRef.current);
    setInfo(null);
    setCurrentId(it.id);
    setMini(false);
  }, [currentId]);

  const closePlayer = () => {
    if (currentId) savePositions(posRef.current);
    setFs(false);
    setCurrentId(null);
    setMini(false);
  };

  // ---- adding media ----
  const addItems = (list: MediaItem[], autoplay = true) => {
    if (!list.length) return;
    setItems((prev) => [...list, ...prev]);
    if (autoplay) play(list[0]);
  };

  const handlePickFiles = async () => {
    setBusy(true);
    try {
      const list = await pickFiles();
      setAddOpen(false);
      addItems(list);
    } catch (e: any) {
      Alert.alert('Could not open file', String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const handleScan = async () => {
    setBusy(true);
    try {
      const list = await scanFolder();
      setAddOpen(false);
      if (!list.length) Alert.alert('No videos found', 'Nothing playable was found in that folder.');
      addItems(list, false);
    } catch (e: any) {
      Alert.alert('Could not scan folder', String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const handleUrl = (url: string, download: boolean) => {
    const it = makeOnlineItem(url);
    setAddOpen(false);
    setItems((prev) => [it, ...prev]);
    makeThumb(url).then((t) => {
      if (t) setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, thumb: t } : x)));
    });
    if (download) startDownload(it);
    else play(it);
  };

  // ---- offline saving ----
  const startDownload = async (it: MediaItem) => {
    if (dl[it.id] !== undefined) return;
    setDl((d) => ({ ...d, [it.id]: 0 }));
    try {
      const saved = await saveOffline(it, (f) => setDl((d) => ({ ...d, [it.id]: f })));
      setItems((prev) => prev.map((x) => (x.id === it.id ? { ...saved, thumb: x.thumb || saved.thumb, duration: x.duration } : x)));
      setFree(await freeSpace());
    } catch (e: any) {
      Alert.alert('Could not save offline', String(e?.message || e));
    } finally {
      setDl((d) => {
        const n = { ...d };
        delete n[it.id];
        return n;
      });
    }
  };

  const removeItem = async (it: MediaItem) => {
    if (it.source === 'offline') await deleteOfflineFile(it.uri);
    if (currentId === it.id) closePlayer();
    setItems((prev) => prev.filter((x) => x.id !== it.id));
    setFree(await freeSpace());
  };

  const itemMenu = (it: MediaItem) => {
    const buttons: any[] = [];
    if (it.source !== 'offline') buttons.push({ text: 'Save to Offline', onPress: () => startDownload(it) });
    buttons.push({
      text: it.source === 'offline' ? 'Delete download' : 'Remove from library',
      style: 'destructive',
      onPress: () => removeItem(it),
    });
    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(it.title, undefined, buttons);
  };

  // ---- queue reorder ----
  const moveInQueue = (id: string, dir: -1 | 1) => {
    setItems((prev) => {
      const q = prev.filter((x) => x.id !== currentId);
      const cur = prev.find((x) => x.id === currentId);
      const i = q.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= q.length) return prev;
      [q[i], q[j]] = [q[j], q[i]];
      return cur ? [cur, ...q] : q;
    });
  };

  // ---- player callbacks ----
  const onInfo = (mi: MediaInfo) => {
    setInfo(mi);
    if (currentId && mi.duration) {
      setItems((prev) =>
        prev.map((x) => (x.id === currentId && !x.duration ? { ...x, duration: mi.duration } : x))
      );
    }
  };

  const onPosition = (t: number, d: number) => {
    if (!currentId) return;
    posRef.current[currentId] = d && t > d - 5 ? 0 : t;
    const now = Date.now();
    if (now - lastSave.current > 5000) {
      lastSave.current = now;
      setPositions({ ...posRef.current });
      savePositions({ ...posRef.current });
    }
  };

  // ---- filtered feed ----
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (q && !i.title.toLowerCase().includes(q) && !(i.channel || '').toLowerCase().includes(q)) return false;
      switch (filter) {
        case 'Offline Downloads':
          return i.source === 'offline';
        case 'Local Files':
          return i.source === 'local';
        case 'Online Streams':
          return i.source === 'online';
        case 'MKV/HEVC':
          return ['mkv', 'hevc', 'h265'].includes(i.ext || '');
        default:
          return true;
      }
    });
  }, [items, filter, query]);

  const offlineItems = items.filter((i) => i.source === 'offline');
  const downloading = items.filter((i) => dl[i.id] !== undefined && i.source !== 'offline');
  const usedBytes = offlineItems.reduce((s, i) => s + (i.sizeBytes || 0), 0);

  // ---- screens ----
  const Home = (
    <View style={{ flex: 1 }}>
      <View style={styles.topBar}>
        {searching ? (
          <>
            <Pressable
              hitSlop={10}
              onPress={() => {
                setSearching(false);
                setQuery('');
              }}
            >
              <Icon name="arrow-back" size={24} color={C.text} />
            </Pressable>
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder="Search your library"
              placeholderTextColor="#888"
              style={styles.search}
            />
          </>
        ) : (
          <>
            <View style={styles.logoIcon}>
              <Icon name="play-arrow" size={18} color="#fff" />
            </View>
            <Text style={styles.logoText}>TubePlayer</Text>
            <View style={{ flex: 1 }} />
            <Pressable hitSlop={10} onPress={() => setSearching(true)} style={{ padding: 6 }}>
              <Icon name="search" size={26} color={C.text} />
            </Pressable>
            <Pressable hitSlop={10} onPress={() => setAddOpen(true)} style={{ padding: 6 }}>
              <Icon name="add-circle-outline" size={26} color={C.text} />
            </Pressable>
          </>
        )}
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 8, paddingVertical: 8 }}>
          {FILTERS.map((f) => (
            <Pressable key={f} onPress={() => setFilter(f)} style={[styles.chip, filter === f && styles.chipOn]}>
              <Text style={[styles.chipText, filter === f && { color: '#000' }]}>{f}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={shown}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: (current && mini ? 80 : 20) }}
        renderItem={({ item }) => (
          <VideoCard
            item={item}
            progress={item.duration ? (positions[item.id] || 0) / item.duration : 0}
            onPress={() => play(item)}
            onLongPress={() => itemMenu(item)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="video-library" size={64} color="#3a3a3a" />
            <Text style={styles.emptyTitle}>{items.length ? 'Nothing matches' : 'Your library is empty'}</Text>
            <Text style={styles.emptySub}>
              {items.length
                ? 'Try another filter or search.'
                : 'Open local videos, scan a folder, or paste a stream URL to get started.'}
            </Text>
            {!items.length && (
              <Pressable style={styles.emptyBtn} onPress={() => setAddOpen(true)}>
                <Text style={{ color: '#000', fontWeight: '700' }}>Open file / stream URL</Text>
              </Pressable>
            )}
          </View>
        }
      />
    </View>
  );

  const Downloads = (
    <View style={{ flex: 1 }}>
      <View style={styles.topBar}>
        <Text style={[styles.logoText, { fontSize: 20 }]}>Downloads</Text>
      </View>
      <View style={styles.storage}>
        <Text style={{ color: C.text, fontWeight: '600' }}>{fmtSize(usedBytes) || '0 B'} used by downloads</Text>
        <Text style={{ color: C.sub, fontSize: 12, marginTop: 2 }}>{fmtSize(free)} free on device</Text>
      </View>
      <FlatList
        data={[...downloading, ...offlineItems]}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingBottom: current && mini ? 80 : 20 }}
        renderItem={({ item }) => (
          <Pressable
            style={styles.dRow}
            onPress={() => item.source === 'offline' && play(item)}
            onLongPress={() => itemMenu(item)}
          >
            <Thumb item={item} style={{ width: 140, aspectRatio: 16 / 9, borderRadius: 8 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.text, fontSize: 14, fontWeight: '500' }} numberOfLines={2}>{item.title}</Text>
              {dl[item.id] !== undefined && item.source !== 'offline' ? (
                <View style={{ marginTop: 8 }}>
                  <View style={styles.dTrack}>
                    <View style={[styles.dFill, { width: `${(dl[item.id] || 0) * 100}%` }]} />
                  </View>
                  <Text style={styles.dSub}>Downloading {Math.round((dl[item.id] || 0) * 100)}%</Text>
                </View>
              ) : (
                <Text style={styles.dSub}>
                  {fmtSize(item.sizeBytes)}
                  {positions[item.id] ? ' • resumes where you left off' : ''}
                </Text>
              )}
            </View>
            {item.source === 'offline' && (
              <Pressable hitSlop={10} onPress={() => itemMenu(item)}>
                <Icon name="more-vert" size={22} color={C.text} />
              </Pressable>
            )}
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="download-for-offline" size={64} color="#3a3a3a" />
            <Text style={styles.emptyTitle}>No downloads yet</Text>
            <Text style={styles.emptySub}>Open any video and tap "Save to Offline" to keep a copy that plays without internet.</Text>
          </View>
        }
      />
    </View>
  );

  const watchWrap = mini
    ? [styles.miniWrap, { bottom: NAV_H + insets.bottom }]
    : [styles.fullWrap, { paddingTop: fs ? 0 : insets.top }];

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={{ flex: 1, paddingTop: insets.top }}>{tab === 'home' ? Home : Downloads}</View>

      <View style={[styles.nav, { height: NAV_H + insets.bottom, paddingBottom: insets.bottom }]}>
        <Pressable style={styles.navItem} onPress={() => setTab('home')}>
          <Icon name="home" size={26} color={tab === 'home' ? C.text : C.sub} />
          <Text style={[styles.navText, tab === 'home' && { color: C.text }]}>Home</Text>
        </Pressable>
        <Pressable style={styles.navItem} onPress={() => setAddOpen(true)}>
          <Icon name="add-circle-outline" size={38} color={C.text} />
        </Pressable>
        <Pressable style={styles.navItem} onPress={() => setTab('downloads')}>
          <Icon name="download" size={26} color={tab === 'downloads' ? C.text : C.sub} />
          <Text style={[styles.navText, tab === 'downloads' && { color: C.text }]}>Downloads</Text>
        </Pressable>
      </View>

      {current && (
        <View style={watchWrap}>
          <Player
            key={current.id}
            item={current}
            mini={mini}
            fs={fs}
            setFs={setFs}
            startAt={positions[current.id] || 0}
            hasNext={!!next}
            onNext={() => next && play(next)}
            onMinimize={() => setMini(true)}
            onExpand={() => setMini(false)}
            onClose={closePlayer}
            onInfo={onInfo}
            onPosition={onPosition}
          />
          {!mini && !fs && (
            <WatchDetails
              item={current}
              info={info}
              queue={queue}
              downloadProgress={dl[current.id]}
              onSaveOffline={() => startDownload(current)}
              onPlay={play}
              onMove={moveInQueue}
            />
          )}
        </View>
      )}

      <AddSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onPickFiles={handlePickFiles}
        onScanFolder={handleScan}
        onPlayUrl={handleUrl}
        busy={busy}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 52, gap: 8 },
  logoIcon: { width: 30, height: 22, borderRadius: 6, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: C.text, fontSize: 19, fontWeight: '700', letterSpacing: -0.5 },
  search: {
    flex: 1,
    backgroundColor: '#222',
    color: C.text,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
    fontSize: 15,
  },
  chip: { backgroundColor: '#272727', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  chipOn: { backgroundColor: C.chipActive },
  chipText: { color: C.text, fontSize: 13, fontWeight: '500' },
  empty: { alignItems: 'center', paddingHorizontal: 36, paddingTop: 80 },
  emptyTitle: { color: C.text, fontSize: 18, fontWeight: '600', marginTop: 14 },
  emptySub: { color: C.sub, fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 19 },
  emptyBtn: { backgroundColor: C.chipActive, paddingHorizontal: 20, paddingVertical: 11, borderRadius: 22, marginTop: 20 },
  nav: {
    flexDirection: 'row',
    backgroundColor: C.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', height: NAV_H },
  navText: { color: C.sub, fontSize: 10, marginTop: 2 },
  fullWrap: { ...StyleSheet.absoluteFillObject, backgroundColor: C.bg },
  miniWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: '#212121',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
    elevation: 8,
  },
  storage: { marginHorizontal: 12, marginBottom: 8, padding: 14, backgroundColor: '#1a1a1a', borderRadius: 12 },
  dRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' },
  dTrack: { height: 4, backgroundColor: '#333', borderRadius: 2, overflow: 'hidden' },
  dFill: { height: 4, backgroundColor: C.red },
  dSub: { color: C.sub, fontSize: 12, marginTop: 4 },
});
