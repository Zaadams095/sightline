import type { VideoPlayer } from 'expo-video';

// Imperative player helpers. Mutating the hook-returned player inline trips the React
// Compiler's immutability rule; routing through plain functions keeps intent explicit.
export function seekPlayer(player: VideoPlayer, seconds: number) {
  player.currentTime = seconds;
}

export function setPlayerRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}

export function setPlayerMuted(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

/** Fast, slightly imprecise seeks for a player that follows a finger on the timeline. */
export function setScrubbingMode(player: VideoPlayer, on: boolean) {
  player.seekTolerance = on ? { toleranceBefore: 0.5, toleranceAfter: 0.5 } : { toleranceBefore: 0, toleranceAfter: 0 };
  player.scrubbingModeOptions = { scrubbingModeEnabled: on };
}
