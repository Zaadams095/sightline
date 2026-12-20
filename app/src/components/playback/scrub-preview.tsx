import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CameraSystemAdapter, ScrubPreviews } from '@/systems/types';
import { seekPlayer, setScrubbingMode } from '@/util/player';
import { nearestFrame } from '@/util/scrub';

interface Props {
  adapter: CameraSystemAdapter;
  cameraId: string;
  /** The moment to show (unix seconds). */
  time: number;
  previews: ScrubPreviews | undefined;
}

/**
 * What the recording looks like at `time`, from small previews that load almost at once, so
 * dragging the timeline shows a picture right away instead of waiting for full video.
 * Order: the system's low-res preview video, then its preview pictures, then single stills.
 */
export function ScrubPreview({ adapter, cameraId, time, previews }: Props) {
  const clip = previews?.clips.find((c) => time >= c.start && time < c.end);
  if (clip) return <ClipPreview uri={clip.uri} at={time - clip.start} />;

  const frame = nearestFrame(previews?.frames ?? [], time);
  if (frame) {
    return (
      <View style={styles.root} pointerEvents="none">
        <Image source={{ uri: frame.uri }} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} />
      </View>
    );
  }
  if (adapter.recordingStill) return <StillPreview adapter={adapter} cameraId={cameraId} time={time} />;
  return null;
}

function ClipPreview({ uri, at }: { uri: string; at: number }) {
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    setScrubbingMode(p, true);
  });
  useEffect(() => {
    seekPlayer(player, Math.max(0, at));
  }, [player, at]);
  return (
    <View style={styles.root} pointerEvents="none">
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />
    </View>
  );
}

/**
 * Single pictures from the recordings, which take a moment each: only one is asked for at a
 * time, always the newest wanted moment, and the last one stays up until the next arrives.
 */
function StillPreview({ adapter, cameraId, time }: { adapter: CameraSystemAdapter; cameraId: string; time: number }) {
  const want = Math.round(time);
  const [shown, setShown] = useState<number | null>(null);
  // The picture being fetched; it isn't swapped for a newer moment until it has arrived.
  const [inFlight, setInFlight] = useState<number | null>(null);
  const target = inFlight ?? (want !== shown ? want : null);

  const uriAt = (t: number) => adapter.recordingStill!(cameraId, t, { height: 360 }).uri;
  const finish = () => {
    setShown(target);
    setInFlight(null);
  };
  return (
    <View style={styles.root} pointerEvents="none">
      {shown != null && <Image source={{ uri: uriAt(shown) }} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} />}
      {target != null && (
        <Image
          source={{ uri: uriAt(target) }}
          style={[StyleSheet.absoluteFill, styles.hidden]}
          onLoadStart={() => setInFlight(target)}
          onLoad={finish}
          onError={finish}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  hidden: { opacity: 0 },
});
