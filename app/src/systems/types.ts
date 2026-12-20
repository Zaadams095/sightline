/**
 * Brand-neutral contract every camera system implements (see docs/PLATFORM.md).
 * The UI checks `capabilities` and only renders features the system actually supports;
 * nothing outside an adapter should know which brand it is talking to.
 */
import type { AlertZone, ZoneSupport } from '@/alerts/zones';

export type SystemKind =
  | 'hub'
  | 'frigate'
  | 'rtsp'
  | 'onvif'
  | 'reolink'
  | 'unifi-protect'
  | 'blue-iris'
  | 'hikvision'
  | 'dahua'
  | 'scrypted'
  | 'zoneminder'
  | 'shinobi'
  | 'agent-dvr'
  /** Built-in sample cameras (Demo mode): bundled footage, no network. */
  | 'demo';

export interface SystemCapabilities {
  live: boolean;
  snapshots: boolean;
  review: boolean;
  events: boolean;
  ptz: boolean;
  /** Some camera may take the user's voice (`talkTarget` says which, per camera). */
  twoWayAudio: boolean;
  /** Some camera may have a spotlight or siren (`deterInfo` says which, per camera). */
  deter: boolean;
}

/**
 * Where a camera's speaker is. The app's talk layer (talk/talk.ts) opens it through the tunnel
 * library, which speaks each kind; adapters only describe it.
 * - rtsp: the camera's RTSP stream with the ONVIF backchannel (most brands share this path).
 * - isapi: Hikvision two-way audio, `http://user:pass@host:port`.
 * - ws: a Sightline Hub talk WebSocket (the Hub opens the camera's speaker itself).
 */
export type TalkTarget = { kind: 'rtsp'; url: string } | { kind: 'isapi'; url: string } | { kind: 'ws'; url: string };

export type DeterAction = 'light-on' | 'light-off' | 'siren';

/** What a camera can do to scare someone off, from the device's own capability flags. */
export interface DeterInfo {
  /** A white spotlight that can be turned on and off. */
  light: boolean;
  /** A siren that sounds once and stops by itself. */
  siren: boolean;
  /** Seconds the light stays on by itself (absent/0: until turned off). */
  lightAutoOffSec?: number;
  /** Roughly how long one siren lasts, when known. */
  sirenSec?: number;
}

/** How to reach a system. `lanUrl` is tried first; the tunnel is used when it's unreachable. */
export interface Endpoint {
  lanUrl: string;
  /** Optional URL used through the tunnel if it differs from lanUrl (rare). */
  tunnelUrl?: string;
  /** Whether this system needs the WireGuard tunnel when off the home network. */
  useTunnel: boolean;
  /** Skip TLS verification (most NVRs ship self-signed certificates). */
  allowSelfSigned?: boolean;
}

/** Persisted (non-secret) system definition. Secrets live in SecureStore keyed by id. */
export interface SystemConfig {
  id: string;
  kind: SystemKind;
  name: string;
  endpoint: Endpoint;
  username?: string;
  /** IP cameras added by address/stream URL (no recorder). */
  manualCameras?: ManualCamera[];
  /** Brand-specific extras from the setup form (e.g. channel count), as entered. */
  extra?: Record<string, string>;
}

export interface ManualCamera {
  id: string;
  name: string;
  rtspUrl: string;
  snapshotUrl?: string;
}

export interface Camera {
  /** Globally unique: `${systemId}:${cameraName}` */
  key: string;
  systemId: string;
  /** System-native camera identifier (camera name, channel number, UUID…). */
  id: string;
  name: string;
  enabled: boolean;
  zones: string[];
  objects: string[];
  ptz: boolean;
  /** Detection resolution, used to normalize object boxes for masks (when known). */
  detectSize?: { width: number; height: number };
  /** Aspect ratio width/height, used for layout before video arrives. */
  aspect: number;
}

export type Severity = 'alert' | 'detection';

export interface ReviewItem {
  id: string;
  systemId: string;
  cameraId: string;
  startTime: number; // unix seconds
  endTime: number | null; // null while in progress
  severity: Severity;
  objects: string[];
  /** Recognized identities (face names / known plates). Empty = nobody recognized. */
  subLabels: string[];
  zones: string[];
  reviewed: boolean;
  /** Underlying object-event IDs, where the system tracks them separately. */
  detections?: string[];
  /** Absolute or proxy-relative URL for a still image. */
  thumbnailUrl?: string;
}

export interface MotionPoint {
  t: number;
  v: number;
}

/** A result from smart (semantic) search: one tracked object. */
export interface SearchHit {
  eventId: string;
  systemId: string;
  cameraId: string;
  label: string;
  subLabel?: string;
  startTime: number;
  endTime: number | null;
  thumbnailUrl: string;
}

export interface HealthReport {
  /** Camera IDs that are enabled but receiving no frames. */
  offline: string[];
  storage: { path: string; usedPct: number; freeGb: number }[];
}

export interface RecordingSegment {
  start: number;
  end: number;
}

export type PtzAction =
  | 'MOVE_UP'
  | 'MOVE_DOWN'
  | 'MOVE_LEFT'
  | 'MOVE_RIGHT'
  | 'ZOOM_IN'
  | 'ZOOM_OUT'
  | 'STOP';

export interface PtzInfo {
  presets: string[];
  canZoom: boolean;
  canMove: boolean;
}

export interface MediaSource {
  uri: string;
  headers?: Record<string, string>;
}

/** Low-resolution previews for scrubbing (see CameraSystemAdapter.scrubPreviews). */
export interface ScrubPreviews {
  /** Short low-res videos in which video time t is wall time `start + t`. */
  clips: { uri: string; start: number; end: number }[];
  /** Single pictures, oldest first (e.g. for the hour still being recorded). */
  frames: { uri: string; time: number }[];
}

/** How a camera's live video is delivered. 'rtsp' is restreamed in-app (see systems/live.ts). */
export type LiveSource =
  | { kind: 'mse'; wsUrl: string }
  | { kind: 'rtsp'; url: string }
  | { kind: 'hls'; uri: string }
  | { kind: 'mjpeg'; uri: string }
  /**
   * A short video file played on repeat (Demo mode's sample cameras). `pan` makes it a wide
   * view that the camera's move controls pan and zoom across (`aspect` = the file's width/height).
   */
  | { kind: 'loop'; uri: string; pan?: { key: string; aspect: number } };

/**
 * Recorded video for a time window.
 * - vod: seekable HLS of the whole window (gaps removed; mapped with recordingSegments()).
 * - stream: plays forward from the window start; seeking asks for a new window. Whole files
 *   that begin earlier carry their own `startTime` (see PlaybackFile). A live-style source
 *   (RTSP/MJPEG replay) that can't begin exactly at the requested time (the nearest clip
 *   starts later) sets `startTime` to when its first frame really is.
 */
export type PlaybackSource =
  | { kind: 'vod'; uri: string }
  | { kind: 'stream'; source: LiveSource | PlaybackFile; startTime?: number };

/**
 * A recorded file (MP4) played from its beginning. Recorders that store whole files (one per
 * event or per N minutes) can't start a file at an arbitrary second, so `startTime` says
 * when the file begins (unix seconds): the player seeks to `requested start − startTime` and
 * maps wall clock as `startTime + position`. Absent = the file starts at the requested start.
 */
export interface PlaybackFile {
  kind: 'file';
  uri: string;
  startTime?: number;
}

export interface CameraSystemAdapter {
  readonly config: SystemConfig;
  readonly capabilities: SystemCapabilities;

  /** Validate credentials / reachability. Throws a user-readable Error on failure. */
  connect(): Promise<void>;
  listCameras(): Promise<Camera[]>;

  snapshot(cameraId: string, opts?: { height?: number }): MediaSource;
  liveStream(cameraId: string, opts?: { quality?: 'main' | 'sub' }): Promise<LiveSource>;
  /**
   * The user is about to open this camera: start its stream on the server now (fire and
   * forget; never throws). Systems that keep streams running anyway don't need it.
   */
  prewarmLive?(cameraId: string, opts?: { quality?: 'main' | 'sub' }): void;

  listReview?(q: {
    cameras?: string[];
    after?: number;
    before?: number;
    severity?: Severity;
    limit?: number;
  }): Promise<ReviewItem[]>;
  markReviewed?(ids: string[]): Promise<void>;
  recordingSegments?(cameraId: string, after: number, before: number): Promise<RecordingSegment[]>;
  playback?(cameraId: string, start: number, end: number): Promise<PlaybackSource>;
  /** Motion intensity (0–100) bucketed by scaleSec. */
  motionActivity?(cameraId: string, after: number, before: number, scaleSec: number): Promise<MotionPoint[]>;
  /** Local dates (YYYY-MM-DD) that have recordings, newest first. */
  recordingDays?(cameraId: string): Promise<string[]>;
  /** Normalized foot positions (0–1) of the objects in a review item, for activity zones. */
  detectionPoints?(item: ReviewItem): Promise<{ x: number; y: number }[]>;
  /**
   * How activity zones work on this camera, when it isn't simply "precise if detectionPoints,
   * device if applyZones" (see alerts/zones.ts zoneSupportFor).
   */
  zoneSupport?(camera: Camera): ZoneSupport;
  /**
   * Writes the zones to the camera's own motion/detection area (for systems that can't say
   * where things happened). Resolves to a plain sentence saying what was set.
   */
  applyZones?(cameraId: string, zones: AlertZone[]): Promise<string>;
  /** Short preview video of a review item (for notification attachments). */
  previewClip?(item: ReviewItem): MediaSource;
  /**
   * Small, quick-loading pictures of the recordings between two times, shown while the user
   * drags the timeline so they can see where they are before the full video loads.
   */
  scrubPreviews?(cameraId: string, start: number, end: number): Promise<ScrubPreviews>;
  /** One still picture from the recordings at a moment (slower; used where no preview exists). */
  recordingStill?(cameraId: string, time: number, opts?: { height?: number }): MediaSource;
  /** Smart search by description or visual similarity. Throws a readable error if unsupported. */
  search?(q: { query: string; type: 'description' | 'thumbnail'; cameras?: string[]; limit?: number }): Promise<SearchHit[]>;
  /** Camera groups defined on the recorder (camera IDs). */
  groups?(): Promise<{ name: string; cameraIds: string[] }[]>;
  /** Names the recorder can recognize (faces, known plates), for "unknown only" alerts. */
  knownNames?(): Promise<string[]>;
  health?(): Promise<HealthReport>;
  /** Keep (or stop keeping) an event forever so retention doesn't delete it. */
  retain?(eventId: string, keep: boolean): Promise<void>;
  /** Downloadable MP4 of a time range (for sharing / saving). */
  clip?(cameraId: string, start: number, end: number): MediaSource;

  ptzInfo?(cameraId: string): Promise<PtzInfo>;
  ptz?(cameraId: string, action: PtzAction | `preset_${string}`): Promise<void>;

  /**
   * Where to send the user's voice for this camera, or null when it has no speaker the app can
   * use. Only an address: the talk layer checks with the camera before showing Talk.
   */
  talkTarget?(cameraId: string): Promise<TalkTarget | null>;
  /** Spotlight / siren this camera has (both false = show nothing). */
  deterInfo?(cameraId: string): Promise<DeterInfo>;
  deter?(cameraId: string, action: DeterAction): Promise<void>;

  /** Called when the route to the system changes (LAN ⇄ VPN gateway port). */
  setBaseUrl?(url: string): void;

  dispose(): void;
}
