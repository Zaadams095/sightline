import { Image } from 'expo-image';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { SymbolView } from '@/components/ui/symbol';
import type { RecordingSegment, ReviewItem } from '@/systems/types';
import { OVERLAY_MAX_SCALE } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { formatClock, titleFor } from '@/util/format';
import { groupThumbs, objectKind, ticks, type ObjectKind } from '@/util/vtimeline';

interface Props {
  /** The day shown: `end` (newest) is at the top, `start` at the bottom. Unix seconds. */
  start: number;
  end: number;
  /** Where the video is (the timeline follows it unless the user is dragging). */
  time: number;
  /** The moment under the playhead line: the dragged-to time while dragging, else `time`. */
  shown: number;
  segments: RecordingSegment[];
  events: ReviewItem[];
  pxPerSec: number;
  /** Fired continuously while dragging. */
  onScrub: (t: number) => void;
  /** Fired when the timeline comes to rest after a drag: play from here. */
  onSeek: (t: number) => void;
  /** A picture was tapped: play that event. */
  onSelect: (event: ReviewItem) => void;
}

/** The playhead sits this far down the timeline: more of the past shows below it. */
const HEAD_AT = 0.28;
const LABEL_W = 62;
const TRACK_X = LABEL_W + 8;
const TRACK_W = 10;
const THUMB_W = 72;
const THUMB_H = 44;

const ICONS: Record<ObjectKind, React.ComponentProps<typeof SymbolView>['name']> = {
  person: 'figure.walk',
  vehicle: 'car.fill',
  animal: 'pawprint.fill',
  package: 'shippingbox.fill',
  doorbell: 'bell.fill',
  other: 'waveform',
};

/**
 * A day of recordings as a vertical strip, newest at the top: time marks on the left, the
 * recorded spans as a bar with a dot per event, and each event's picture on the right. Drag
 * it up and down to move through the day (the video above shows a preview as you go); tap a
 * picture to jump to that moment.
 */
export function VerticalTimeline({ start, end, time, shown, segments, events, pxPerSec, onScrub, onSeek, onSelect }: Props) {
  const p = usePalette();
  const scroll = useRef<ScrollView>(null);
  const dragging = useRef(false);
  const [height, setHeight] = useState(0);
  const headY = Math.round(height * HEAD_AT);
  // A tap handler that never changes, so the day's drawing isn't redone on every scroll tick.
  const selectRef = useRef(onSelect);
  useEffect(() => {
    selectRef.current = onSelect;
  });
  const [select] = useState(() => (e: ReviewItem) => selectRef.current(e));

  useEffect(() => {
    if (!dragging.current && height > 0) scroll.current?.scrollTo({ y: Math.max(0, (end - time) * pxPerSec), animated: false });
  }, [time, end, pxPerSec, height]);

  const tAt = (e: NativeSyntheticEvent<NativeScrollEvent>) => Math.min(end, Math.max(start, end - e.nativeEvent.contentOffset.y / pxPerSec));

  return (
    <View style={styles.root} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {height > 0 && (
        <ScrollView
          ref={scroll}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={32}
          onScrollBeginDrag={() => (dragging.current = true)}
          onScroll={(e) => dragging.current && onScrub(tAt(e))}
          onScrollEndDrag={(e) => {
            if ((e.nativeEvent.velocity?.y ?? 0) === 0) {
              dragging.current = false;
              onSeek(tAt(e));
            }
          }}
          onMomentumScrollEnd={(e) => {
            if (!dragging.current) return;
            dragging.current = false;
            onSeek(tAt(e));
          }}
          contentContainerStyle={{ paddingTop: headY, paddingBottom: height - headY }}>
          <Day start={start} end={end} segments={segments} events={events} pxPerSec={pxPerSec} onSelect={select} />
        </ScrollView>
      )}
      <View pointerEvents="none" style={[styles.head, { top: headY - 1, backgroundColor: p.accent }]} />
      <View pointerEvents="none" style={[styles.pill, { top: headY - 12, backgroundColor: p.accent }]}>
        <Text style={styles.pillText} maxFontSizeMultiplier={OVERLAY_MAX_SCALE}>
          {formatClock(shown, true)}
        </Text>
      </View>
    </View>
  );
}

/** The day's marks, bar and pictures. Only redrawn when the data or zoom changes, not while scrolling. */
const Day = memo(function Day({
  start,
  end,
  segments,
  events,
  pxPerSec,
  onSelect,
}: Pick<Props, 'start' | 'end' | 'segments' | 'events' | 'pxPerSec' | 'onSelect'>) {
  const p = usePalette();
  const h = Math.max(1, (end - start) * pxPerSec);
  const y = (t: number) => (end - t) * pxPerSec;
  const tz = -new Date(start * 1000).getTimezoneOffset() * 60;
  const marks = useMemo(() => ticks(start, end, pxPerSec, tz), [start, end, pxPerSec, tz]);
  const groups = useMemo(() => groupThumbs(events, end, pxPerSec, THUMB_H + 8), [events, end, pxPerSec]);

  return (
    <View style={{ height: h }}>
      {marks.map((m) => (
        <View key={m.t} style={[styles.mark, { top: y(m.t) }]}>
          {m.label && (
            <Text style={[styles.markLabel, { color: p.textMuted }]} maxFontSizeMultiplier={OVERLAY_MAX_SCALE} numberOfLines={1}>
              {formatClock(m.t)}
            </Text>
          )}
          <View style={[styles.markLine, { backgroundColor: p.border, width: m.label ? 8 : 4 }]} />
        </View>
      ))}

      <View style={[styles.track, { height: h, backgroundColor: 'rgba(255,255,255,0.06)' }]} />
      {segments.map((s) => (
        <View
          key={s.start}
          style={[styles.track, { top: y(Math.min(end, s.end)), height: Math.max(2, (Math.min(end, s.end) - Math.max(start, s.start)) * pxPerSec), backgroundColor: '#1E3A6E' }]}
        />
      ))}
      {events.map((e) => (
        <View
          key={e.id}
          style={[styles.dot, { top: y(e.startTime) - 4, backgroundColor: e.severity === 'alert' ? p.danger : '#8FB4FF' }]}
        />
      ))}

      {groups.map((g) => (
        <Pressable
          key={g.lead.id}
          onPress={() => onSelect(g.lead)}
          accessibilityRole="button"
          accessibilityLabel={`${titleFor(g.lead)}, ${formatClock(g.lead.startTime)}`}
          hitSlop={4}
          style={[styles.row, { top: g.y - THUMB_H / 2 }]}>
          <View style={[styles.connector, { backgroundColor: p.border }]} />
          <View style={[styles.kind, { borderColor: p.border }]}>
            <SymbolView name={ICONS[objectKind(g.lead.objects)]} tintColor="rgba(255,255,255,0.8)" size={11} />
          </View>
          <View style={[styles.connector, { backgroundColor: p.border }]} />
          <View style={[styles.thumb, g.lead.severity === 'alert' && { borderColor: p.danger }]}>
            {g.lead.thumbnailUrl ? (
              <Image source={{ uri: g.lead.thumbnailUrl }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={g.lead.id} />
            ) : null}
            {g.count > 1 && (
              <View style={styles.count}>
                <Text style={styles.countText} maxFontSizeMultiplier={OVERLAY_MAX_SCALE}>
                  {g.count}
                </Text>
              </View>
            )}
          </View>
        </Pressable>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  head: { position: 'absolute', left: 0, right: 0, height: 2 },
  pill: { position: 'absolute', left: 6, height: 24, paddingHorizontal: 8, borderRadius: 12, justifyContent: 'center' },
  pillText: { color: '#fff', fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  mark: { position: 'absolute', left: 0, width: TRACK_X - 2, height: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  markLabel: { fontSize: 11, marginRight: 6, fontVariant: ['tabular-nums'] },
  markLine: { height: 1 },
  track: { position: 'absolute', top: 0, left: TRACK_X, width: TRACK_W, borderRadius: 3 },
  dot: { position: 'absolute', left: TRACK_X + TRACK_W / 2 - 4, width: 8, height: 8, borderRadius: 4 },
  row: { position: 'absolute', left: TRACK_X + TRACK_W, right: 12, height: THUMB_H, flexDirection: 'row', alignItems: 'center' },
  connector: { flex: 1, height: 1 },
  kind: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  thumb: { width: THUMB_W, height: THUMB_H, borderRadius: 6, overflow: 'hidden', backgroundColor: '#1a1a1c', borderWidth: 1, borderColor: 'transparent' },
  count: { position: 'absolute', right: 3, top: 3, minWidth: 18, paddingHorizontal: 4, height: 16, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});
