export type Source = 'local' | 'online' | 'offline';

export interface MediaItem {
  id: string;
  title: string;
  uri: string; // what the player plays (content://, file://, or http(s)://)
  source: Source;
  ext?: string;
  channel?: string;
  thumb?: string;
  duration?: number; // seconds
  sizeBytes?: number;
  addedAt: number;
}

export interface TrackInfo {
  index: number;
  title?: string;
  language?: string;
  bitrate?: number;
}

export interface MediaInfo {
  duration: number;
  width: number;
  height: number;
  audioTracks: TrackInfo[];
  textTracks: TrackInfo[];
  videoHeights: number[];
  codecs?: string;
  bitrate?: number;
}

export type Filter = 'All' | 'Offline Downloads' | 'Local Files' | 'Online Streams' | 'MKV/HEVC';
