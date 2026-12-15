import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { MediaItem } from './types';
import { MEDIA_EXT, extOf, hostOf, nameFromUri, stripExt, uid } from './utils';

export async function makeThumb(uri: string, timeMs = 3000): Promise<string | undefined> {
  try {
    const r = await VideoThumbnails.getThumbnailAsync(uri, { time: timeMs });
    return r.uri;
  } catch {
    return undefined; // some containers/codecs can't be thumbnailed - card shows a placeholder
  }
}

/** Pick one or more local video/audio files. */
export async function pickFiles(): Promise<MediaItem[]> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['video/*', 'audio/*', 'application/x-matroska'],
    multiple: true,
    copyToCacheDirectory: false,
  });
  if (res.canceled) return [];
  const out: MediaItem[] = [];
  for (const a of res.assets) {
    out.push({
      id: uid(),
      title: stripExt(a.name),
      uri: a.uri,
      source: 'local',
      ext: extOf(a.name),
      sizeBytes: a.size,
      channel: 'Local Files',
      addedAt: Date.now(),
      thumb: await makeThumb(a.uri),
    });
  }
  return out;
}

/** Pick a subtitle file (.srt / .vtt / .ass). Returns uri + type. */
export async function pickSubtitle(): Promise<{ uri: string; title: string; type: string } | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
  });
  if (res.canceled) return null;
  const a = res.assets[0];
  const e = extOf(a.name);
  const type = e === 'vtt' ? 'text/vtt' : e === 'ass' || e === 'ssa' ? 'text/x-ssa' : 'application/x-subrip';
  return { uri: a.uri, title: a.name, type };
}

/** Let the user choose a folder (Android SAF) and index every video inside it. */
export async function scanFolder(): Promise<MediaItem[]> {
  const SAF = FileSystem.StorageAccessFramework;
  const perm = await SAF.requestDirectoryPermissionsAsync();
  if (!perm.granted) return [];
  const rootName = nameFromUri(perm.directoryUri).split(':').pop() || 'Folder';
  const found: MediaItem[] = [];

  async function walk(dir: string, depth: number, channel: string) {
    let entries: string[] = [];
    try {
      entries = await SAF.readDirectoryAsync(dir);
    } catch {
      return;
    }
    for (const uri of entries) {
      const name = nameFromUri(uri).split(':').pop() || '';
      const e = extOf(name);
      if (MEDIA_EXT.includes(e)) {
        found.push({
          id: uid(),
          title: stripExt(name.split('/').pop() || name),
          uri,
          source: 'local',
          ext: e,
          channel,
          addedAt: Date.now(),
        });
      } else if (!e && depth < 4) {
        await walk(uri, depth + 1, name.split('/').pop() || channel);
      }
    }
  }

  await walk(perm.directoryUri, 0, rootName.split('/').pop() || rootName);
  // Thumbnails in a second pass so the list shows up fast
  for (const it of found.slice(0, 60)) {
    it.thumb = await makeThumb(it.uri);
  }
  return found;
}

export function makeOnlineItem(url: string): MediaItem {
  const name = nameFromUri(url);
  return {
    id: uid(),
    title: stripExt(name) || url,
    uri: url,
    source: 'online',
    ext: extOf(url),
    channel: hostOf(url),
    addedAt: Date.now(),
  };
}

/** Copy/download an item into app storage so it plays offline. */
export async function saveOffline(
  item: MediaItem,
  onProgress: (f: number) => void
): Promise<MediaItem> {
  const dir = FileSystem.documentDirectory + 'downloads/';
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const ext = item.ext && item.ext !== 'm3u8' && item.ext !== 'mpd' ? item.ext : 'mp4';
  const dest = dir + item.id + '.' + ext;

  if (item.source === 'online') {
    if (item.ext === 'm3u8' || item.ext === 'mpd') {
      throw new Error('Adaptive streams (.m3u8 / .mpd) can be played but not saved offline.');
    }
    const dl = FileSystem.createDownloadResumable(item.uri, dest, {}, (p) => {
      if (p.totalBytesExpectedToWrite > 0) onProgress(p.totalBytesWritten / p.totalBytesExpectedToWrite);
    });
    const r = await dl.downloadAsync();
    if (!r) throw new Error('Download failed');
  } else {
    await FileSystem.copyAsync({ from: item.uri, to: dest });
    onProgress(1);
  }
  const info: any = await FileSystem.getInfoAsync(dest);
  return {
    ...item,
    uri: dest,
    source: 'offline',
    ext,
    sizeBytes: info.exists ? info.size : item.sizeBytes,
  };
}

export async function deleteOfflineFile(uri: string) {
  await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}

export async function freeSpace(): Promise<number> {
  try {
    return await FileSystem.getFreeDiskStorageAsync();
  } catch {
    return 0;
  }
}
