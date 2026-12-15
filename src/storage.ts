import AsyncStorage from '@react-native-async-storage/async-storage';
import { MediaItem } from './types';

const LIB = 'tp.library.v1';
const POS = 'tp.positions.v1';

export async function loadLibrary(): Promise<MediaItem[]> {
  try {
    const raw = await AsyncStorage.getItem(LIB);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveLibrary(items: MediaItem[]) {
  try {
    await AsyncStorage.setItem(LIB, JSON.stringify(items));
  } catch {}
}

export async function loadPositions(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(POS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function savePositions(p: Record<string, number>) {
  try {
    await AsyncStorage.setItem(POS, JSON.stringify(p));
  } catch {}
}
