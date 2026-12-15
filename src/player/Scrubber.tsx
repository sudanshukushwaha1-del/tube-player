import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { C } from '../theme';
import { fmtTime } from '../utils';

type Props = {
  cur: number;
  dur: number;
  buf: number;
  onSeek: (t: number) => void;
  onDrag?: (dragging: boolean) => void;
};

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** YouTube-style timeline: red progress, grey buffered, draggable knob with time tooltip. */
export default function Scrubber({ cur, dur, buf, onSeek, onDrag }: Props) {
  const bar = useRef<View>(null);
  const geo = useRef({ x: 0, w: 1 });
  const durRef = useRef(dur);
  durRef.current = dur;
  const [drag, setDrag] = useState<number | null>(null);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const pageX = e.nativeEvent.pageX;
          onDrag?.(true);
          bar.current?.measureInWindow((x, _y, w) => {
            geo.current = { x, w: w || 1 };
            setDrag(clamp((pageX - x) / (w || 1)));
          });
        },
        onPanResponderMove: (_e, g) => {
          const { x, w } = geo.current;
          setDrag(clamp((g.moveX - x) / w));
        },
        onPanResponderRelease: (_e, g) => {
          const { x, w } = geo.current;
          const f = clamp((g.moveX - x) / w);
          onSeek(f * durRef.current);
          setDrag(null);
          onDrag?.(false);
        },
        onPanResponderTerminate: () => {
          setDrag(null);
          onDrag?.(false);
        },
      }),
    []
  );

  const frac = drag ?? (dur > 0 ? clamp(cur / dur) : 0);
  const bufFrac = dur > 0 ? clamp(buf / dur) : 0;

  return (
    <View style={styles.hit} ref={bar} collapsable={false} {...pan.panHandlers}>
      {drag !== null && (
        <View style={[styles.tip, { left: `${frac * 100}%` }]} pointerEvents="none">
          <Text style={styles.tipText}>{fmtTime(frac * dur)}</Text>
        </View>
      )}
      <View style={styles.track} pointerEvents="none">
        <View style={[styles.fill, { width: `${bufFrac * 100}%`, backgroundColor: 'rgba(255,255,255,0.4)' }]} />
        <View style={[styles.fill, { width: `${frac * 100}%`, backgroundColor: C.red }]} />
      </View>
      <View
        pointerEvents="none"
        style={[styles.knob, { left: `${frac * 100}%`, transform: [{ scale: drag !== null ? 1.3 : 1 }] }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: 28, justifyContent: 'center' },
  track: { height: 3, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 2, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  knob: {
    position: 'absolute',
    marginLeft: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: C.red,
  },
  tip: {
    position: 'absolute',
    top: -30,
    marginLeft: -26,
    backgroundColor: 'rgba(0,0,0,0.85)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  tipText: { color: '#fff', fontSize: 12 },
});
