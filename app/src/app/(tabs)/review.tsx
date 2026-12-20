import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DemoBanner } from '@/components/demo-banner';
import { AskBar } from '@/components/review/ask-bar';
import { FeedbackButtons } from '@/components/alerts/feedback-buttons';
import { PackagesCard } from '@/components/review/packages-card';
import { SavedPanel } from '@/components/review/saved-panel';
import { SearchPanel } from '@/components/review/search-panel';
import { StoryRow } from '@/components/stories/story-row';
import { Button, Chip, T } from '@/components/ui/primitives';
import { useFamiliarItems } from '@/familiar/use-familiar';
import { useT } from '@/i18n/use-t';
import { useLinks } from '@/net/connection';
import { useApp } from '@/state/store';
import { groupStories, storyOf, type Story } from '@/stories/group';
import { useFeatureSupport } from '@/systems/caps';
import { getAdapter, useAllCameras } from '@/systems/registry';
import type { ReviewItem, Severity } from '@/systems/types';
import { useLargeText } from '@/theme/text-scale';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { formatClock, formatDay, titleFor } from '@/util/format';

type Filter = 'all' | Severity;
type Mode = 'events' | 'search' | 'saved';
/** A list row: one event, or a story across cameras (the "Stories" filter). */
type ListRow = { kind: 'event'; item: ReviewItem } | { kind: 'story'; story: Story<ReviewItem> };

export default function ReviewScreen() {
  const p = usePalette();
  const t = useT();
  const large = useLargeText();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const systems = useApp((s) => s.systems);
  const links = useLinks((s) => s.links);
  const radius = useApp((s) => s.appearance.radius);
  const { entries } = useAllCameras({ includeHidden: true });
  const support = useFeatureSupport();
  const [mode, setMode] = useState<Mode>('events');
  const savedCount = useApp((s) => s.savedClips.length);
  const [filter, setFilter] = useState<Filter>('alert');
  const [unreviewedOnly, setUnreviewedOnly] = useState(false);
  const [camera, setCamera] = useState<string | null>(null);
  const [storiesOnly, setStoriesOnly] = useState(false);
  const cameraMap = useApp((s) => s.cameraMap);

  const reviewable = systems.filter((s) => {
    const a = getAdapter(s, links[s.id]);
    return a?.capabilities.review && (links[s.id]?.mode === 'lan' || links[s.id]?.mode === 'tunnel');
  });

  const query = useQuery({
    queryKey: ['review-all', reviewable.map((s) => `${s.id}@${links[s.id]?.baseUrl}`).join('|'), filter],
    enabled: reviewable.length > 0,
    queryFn: async () => {
      const after = Date.now() / 1000 - 7 * 86400;
      const res = await Promise.allSettled(
        reviewable.map((s) =>
          getAdapter(s, links[s.id])!.listReview!({ after, severity: filter === 'all' ? undefined : filter, limit: 300 }),
        ),
      );
      return {
        items: res.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).sort((a, b) => b.startTime - a.startTime),
        // Name systems that failed so one bad recorder doesn't look like "nothing happened".
        failed: reviewable.filter((_, i) => res[i].status === 'rejected').map((s) => s.name),
      };
    },
  });

  const names = useMemo(() => new Map(entries.map((e) => [e.camera.key, e.camera.name])), [entries]);

  // On-device familiar names merged in (and a few new events looked at while this is open).
  const allItems = useFamiliarItems(query.data?.items, { scan: true });
  const stories = useMemo(() => groupStories(allItems, cameraMap), [allItems, cameraMap]);

  const sections = useMemo(() => {
    const byDay = new Map<string, ListRow[]>();
    const add = (t: number, row: ListRow) => {
      const day = formatDay(t);
      byDay.set(day, [...(byDay.get(day) ?? []), row]);
    };
    if (storiesOnly) {
      for (const s of stories) if (!camera || s.cameras.includes(camera)) add(s.start, { kind: 'story', story: s });
    } else {
      const items = allItems.filter(
        (r) => (!unreviewedOnly || !r.reviewed) && (!camera || `${r.systemId}:${r.cameraId}` === camera),
      );
      for (const r of items) add(r.startTime, { kind: 'event', item: r });
    }
    return [...byDay].map(([title, data]) => ({ title, data }));
  }, [allItems, stories, storiesOnly, unreviewedOnly, camera]);

  const open = (r: ReviewItem) => {
    const s = systems.find((x) => x.id === r.systemId);
    const a = s && getAdapter(s, links[s.id]);
    if (a?.markReviewed && !r.reviewed) {
      a.markReviewed([r.id])
        .then(() => qc.invalidateQueries({ queryKey: ['review-all'] }))
        .catch(() => {});
    }
    router.push({
      pathname: '/playback',
      params: { systemId: r.systemId, cameraId: r.cameraId, start: String(Math.floor(r.startTime - 5)), reviewId: r.id },
    });
  };

  const modeTabs = (
    <View style={styles.modes}>
      {([
        ['events', t.home.review.events],
        ['search', t.home.review.search],
        ['saved', savedCount ? t.home.review.savedCount(savedCount) : t.home.review.saved],
      ] as [Mode, string][])
        // Search only appears when a connected system can do it.
        .filter(([m]) => m !== 'search' || support.search)
        .map(([m, label]) => (
          <Pressable key={m} onPress={() => setMode(m)} accessibilityRole="button" accessibilityState={{ selected: mode === m }} style={[styles.mode, mode === m && { backgroundColor: p.surfaceRaised }]}>
          <T v="label" color={mode === m ? p.text : p.textMuted}>
            {label}
          </T>
        </Pressable>
      ))}
    </View>
  );

  if (mode !== 'events') {
    return (
      <ScrollView
        style={{ backgroundColor: p.bg }}
        contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: 120, gap: space.md }}
        keyboardShouldPersistTaps="handled">
        <T v="title" style={{ paddingHorizontal: space.lg }}>
          {t.home.tabs.recordings}
        </T>
        <AskBar />
        {modeTabs}
        {mode === 'search' ? <SearchPanel /> : <SavedPanel />}
        {mode === 'saved' && systems.length > 0 && (
          <View style={{ paddingHorizontal: space.lg }}>
            <Button title={t.home.nav.export} kind="secondary" onPress={() => router.push('/export')} />
          </View>
        )}
      </ScrollView>
    );
  }

  return (
    <SectionList
      style={{ backgroundColor: p.bg }}
      sections={sections}
      keyExtractor={(r) => (r.kind === 'story' ? `story:${r.story.id}` : `${r.item.systemId}:${r.item.id}`)}
      stickySectionHeadersEnabled
      contentContainerStyle={{ paddingBottom: 120 }}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch()} />}
      ListHeaderComponent={
        <View style={{ paddingTop: insets.top + space.sm, gap: space.md, paddingBottom: space.sm }}>
          <T v="title" style={{ paddingHorizontal: space.lg }}>
            {t.home.tabs.recordings}
          </T>
          <DemoBanner />
          <AskBar />
          {modeTabs}
          <PackagesCard names={names} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label={t.home.review.important} selected={filter === 'alert'} onPress={() => setFilter('alert')} />
            <Chip label={t.home.review.otherMotion} selected={filter === 'detection'} onPress={() => setFilter('detection')} />
            <Chip label={t.home.review.everything} selected={filter === 'all'} onPress={() => setFilter('all')} />
            <Chip label={t.home.review.notSeen} selected={unreviewedOnly} onPress={() => setUnreviewedOnly((v) => !v)} />
            <Chip
              label={stories.length ? t.home.review.storiesCount(stories.length) : t.home.review.stories}
              selected={storiesOnly}
              onPress={() => setStoriesOnly((v) => !v)}
              accessibilityLabel={t.home.review.storiesA11y}
            />
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label={t.home.review.allCameras} selected={!camera} onPress={() => setCamera(null)} />
            {entries.map((e) => (
              <Chip key={e.camera.key} label={e.camera.name} selected={camera === e.camera.key} onPress={() => setCamera(e.camera.key)} />
            ))}
          </ScrollView>
        </View>
      }
      ListEmptyComponent={
        <ReviewEmpty
          storiesOnly={storiesOnly}
          loading={query.isLoading}
          failed={query.data?.failed ?? []}
          hasReviewable={reviewable.length > 0}
          hasSystems={systems.length > 0}
          anyConnected={systems.some((s) => links[s.id]?.mode === 'lan' || links[s.id]?.mode === 'tunnel')}
        />
      }
      renderSectionHeader={({ section }) => (
        <View style={[styles.sectionHeader, { backgroundColor: p.bg }]}>
          <T v="label" muted>
            {section.title}
          </T>
        </View>
      )}
      renderItem={({ item: row }) => {
        if (row.kind === 'story') {
          return <StoryRow story={row.story} nameOf={(k) => names.get(k) ?? k.slice(k.indexOf(':') + 1)} />;
        }
        const item = row.item;
        const story = storyOf(stories, item.systemId, item.id);
        return (
        <Pressable onPress={() => open(item)} style={({ pressed }) => [styles.item, pressed && { backgroundColor: p.surface }]}>
          <View style={[styles.thumbWrap, large && styles.thumbSmall, { borderRadius: Math.min(radius, 12), backgroundColor: p.surface }]}>
            {item.thumbnailUrl && <Image source={{ uri: item.thumbnailUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />}
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <View style={styles.titleRow}>
              {!item.reviewed && <View style={[styles.dot, { backgroundColor: p.accent }]} />}
              <T v="label" numberOfLines={large ? undefined : 1}>
                {titleFor(item)}
              </T>
            </View>
            <T v="caption" muted numberOfLines={large ? undefined : 1}>
              {names.get(`${item.systemId}:${item.cameraId}`) ?? item.cameraId} · {formatClock(item.startTime)}
            </T>
            {item.zones.length > 0 && (
              <T v="caption" muted numberOfLines={large ? undefined : 1}>
                {item.zones.join(', ')}
              </T>
            )}
            {story && (
              <T v="caption" color={p.accent} numberOfLines={large ? undefined : 1}>
                {t.home.review.partOfStory(story.cameras.length)}
              </T>
            )}
          </View>
          <FeedbackButtons item={item} cameraName={names.get(`${item.systemId}:${item.cameraId}`) ?? item.cameraId} />
          {item.severity === 'alert' && <View style={[styles.sev, { backgroundColor: p.danger }]} />}
        </Pressable>
        );
      }}
    />
  );
}

/** Explains why there's nothing to show, and what to do about it. */
function ReviewEmpty({
  storiesOnly,
  loading,
  failed,
  hasReviewable,
  hasSystems,
  anyConnected,
}: {
  storiesOnly?: boolean;
  loading: boolean;
  failed: string[];
  hasReviewable: boolean;
  hasSystems: boolean;
  anyConnected: boolean;
}) {
  const t = useT();
  let title = t.home.review.nothingTitle;
  let body = t.home.review.nothingBody;
  let action: { label: string; onPress: () => void } | null = null;
  if (loading) {
    title = t.common.loading;
    body = '';
  } else if (failed.length) {
    title = t.home.review.failedTitle(failed.join(', '));
    body = t.home.review.pullToRetry;
  } else if (!hasSystems) {
    title = t.home.live.noCameras;
    body = t.home.review.noCamerasBody;
    action = { label: t.home.live.addCameras, onPress: () => router.push('/onboarding') };
  } else if (!anyConnected) {
    title = t.home.review.unreachableTitle;
    body = t.home.review.unreachableBody;
  } else if (!hasReviewable) {
    title = t.home.review.liveOnlyTitle;
    body = t.home.review.liveOnlyBody;
    action = { label: t.home.review.addRecorder, onPress: () => router.push('/onboarding') };
  } else if (storiesOnly) {
    title = t.home.review.noStoriesTitle;
    body = t.home.review.noStoriesBody;
  }
  return (
    <View style={styles.empty}>
      <T v="heading" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {!!body && (
        <T muted style={{ textAlign: 'center' }}>
          {body}
        </T>
      )}
      {action && <Button title={action.label} kind="secondary" onPress={action.onPress} style={{ alignSelf: 'stretch' }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { gap: space.sm, paddingHorizontal: space.lg },
  modes: { flexDirection: 'row', marginHorizontal: space.lg, padding: 3, borderRadius: 12, gap: 3, backgroundColor: 'rgba(127,127,127,0.12)' },
  mode: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  sectionHeader: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  thumbWrap: { width: 128, height: 72, overflow: 'hidden' },
  // Leaves room for the wrapped title at big text sizes.
  thumbSmall: { width: 80, height: 45 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  sev: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  empty: { alignItems: 'center', padding: space.xxl, gap: space.sm },
});
