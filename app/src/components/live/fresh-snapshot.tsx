import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import type { CameraSystemAdapter } from '@/systems/types';

/** Pause between pictures; each new one is asked for only after the last arrived. */
const REFRESH_MS = 700;

interface Props {
  adapter: CameraSystemAdapter;
  cameraId: string;
  height?: number;
  fit?: 'contain' | 'cover';
  /** Shown until the first picture arrives (e.g. the tile's frame, already in memory). */
  placeholder?: string;
}

/**
 * The camera's current picture, refreshed about once a second. Live video takes a couple of
 * seconds to start (the camera has to send a full frame first); in the meantime this shows
 * what is happening now, so someone at the door is seen moving instead of a frozen frame.
 * It is only on screen until the video plays, then it unmounts and stops.
 */
export function FreshSnapshot({ adapter, cameraId, height = 720, fit = 'contain', placeholder }: Props) {
  const [n, setN] = useState(0);
  const [shown, setShown] = useState<string | undefined>(placeholder);
  const base = adapter.snapshot(cameraId, { height });
  const uri = n === 0 ? base.uri : `${base.uri}${base.uri.includes('?') ? '&' : '?'}_r=${n}`;

  // A failed picture tries again a little later rather than stopping.
  const [failed, setFailed] = useState(0);
  useEffect(() => {
    if (!failed) return;
    const t = setTimeout(() => setN((x) => x + 1), 2000);
    return () => clearTimeout(t);
  }, [failed]);

  return (
    <>
      {shown && (
        <Image source={{ uri: shown, headers: base.headers }} style={StyleSheet.absoluteFill} contentFit={fit} cachePolicy="memory" transition={0} />
      )}
      <Image
        // Loads out of sight, then takes the place of the one shown.
        source={{ uri, headers: base.headers }}
        style={[StyleSheet.absoluteFill, styles.hidden]}
        cachePolicy="memory"
        onLoad={() => {
          setShown(uri);
          setTimeout(() => setN((x) => x + 1), REFRESH_MS);
        }}
        onError={() => setFailed((f) => f + 1)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
});
