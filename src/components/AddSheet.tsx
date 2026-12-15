import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialIcons as Icon } from '@expo/vector-icons';
import { C } from '../theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  onPickFiles: () => void;
  onScanFolder: () => void;
  onPlayUrl: (url: string, download: boolean) => void;
  busy: boolean;
};

export default function AddSheet({ visible, onClose, onPickFiles, onScanFolder, onPlayUrl, busy }: Props) {
  const [url, setUrl] = useState('');
  const valid = /^https?:\/\//i.test(url.trim());

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Open file / stream URL</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Icon name="close" size={22} color={C.text} />
            </Pressable>
          </View>

          <Pressable style={styles.action} onPress={onPickFiles} disabled={busy}>
            <Icon name="video-file" size={24} color={C.text} />
            <View style={{ flex: 1 }}>
              <Text style={styles.actionTitle}>Open local files</Text>
              <Text style={styles.actionSub}>MKV, MP4, WebM, AVI, MOV, FLV, HEVC, audio…</Text>
            </View>
          </Pressable>

          <Pressable style={styles.action} onPress={onScanFolder} disabled={busy}>
            <Icon name="folder-open" size={24} color={C.text} />
            <View style={{ flex: 1 }}>
              <Text style={styles.actionTitle}>Scan a folder</Text>
              <Text style={styles.actionSub}>Index every video inside a folder (and sub-folders)</Text>
            </View>
          </Pressable>

          <Text style={styles.label}>Stream or download from URL</Text>
          <TextInput
            value={url}
            onChangeText={setUrl}
            placeholder="https://…/video.mp4  .mkv  .m3u8  .mpd"
            placeholderTextColor="#777"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
          />
          <View style={styles.btnRow}>
            <Pressable
              disabled={!valid || busy}
              onPress={() => {
                onPlayUrl(url.trim(), false);
                setUrl('');
              }}
              style={[styles.btn, { backgroundColor: valid ? C.chipActive : '#333' }]}
            >
              <Icon name="play-arrow" size={20} color={valid ? '#000' : '#777'} />
              <Text style={[styles.btnText, { color: valid ? '#000' : '#777' }]}>Play</Text>
            </Pressable>
            <Pressable
              disabled={!valid || busy}
              onPress={() => {
                onPlayUrl(url.trim(), true);
                setUrl('');
              }}
              style={[styles.btn, { backgroundColor: '#333' }]}
            >
              <Icon name="download" size={20} color={valid ? C.text : '#777'} />
              <Text style={[styles.btnText, { color: valid ? C.text : '#777' }]}>Download</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>
            Direct links only. Page links from video sites (YouTube etc.) are not supported.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: '#212121', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 18, paddingBottom: 28 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { color: C.text, fontSize: 17, fontWeight: '600' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14 },
  actionTitle: { color: C.text, fontSize: 15 },
  actionSub: { color: C.sub, fontSize: 12, marginTop: 2 },
  label: { color: C.text, fontSize: 14, marginTop: 14, marginBottom: 8, fontWeight: '600' },
  input: {
    backgroundColor: '#121212',
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 10,
    color: C.text,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 11, borderRadius: 20 },
  btnText: { fontSize: 14, fontWeight: '600' },
  hint: { color: C.sub, fontSize: 11, marginTop: 10 },
});
