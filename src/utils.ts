export const MEDIA_EXT = [
  'mp4', 'mkv', 'webm', 'avi', 'mov', 'flv', 'm4v', 'ts', 'mts', 'm2ts', '3gp', '3g2',
  'hevc', 'h265', 'wmv', 'mpg', 'mpeg', 'ogv', 'vob', 'mxf', 'divx', 'f4v', 'rm', 'rmvb',
  'm3u8', 'mpd', 'mp3', 'flac', 'm4a', 'aac', 'ogg', 'oga', 'wav', 'opus', 'amr', 'aiff',
];

export function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const s = Math.floor(sec % 60);
  const m = Math.floor((sec / 60) % 60);
  const h = Math.floor(sec / 3600);
  const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function fmtSize(bytes?: number): string {
  if (!bytes && bytes !== 0) return '';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < u.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n >= 100 || i === 0 ? 0 : 1)} ${u[i]}`;
}

export function extOf(s: string): string {
  const clean = (s || '').split('?')[0].split('#')[0];
  const m = /\.([a-z0-9]{2,8})$/i.exec(clean);
  return m ? m[1].toLowerCase() : '';
}

export function nameFromUri(uri: string): string {
  try {
    const clean = decodeURIComponent(uri.split('?')[0]);
    return clean.split('/').pop() || 'Video';
  } catch {
    return 'Video';
  }
}

export function stripExt(n: string): string {
  return n.replace(/\.[a-z0-9]{2,5}$/i, '');
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function hostOf(url: string): string {
  const m = /^https?:\/\/([^/]+)/i.exec(url);
  return m ? m[1] : 'Online';
}
