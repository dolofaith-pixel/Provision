export type ArtworkSource = 'curated' | 'local' | 'web';

export interface Artwork {
  id: string;
  title: string;
  artist: string;
  category: string;
  year?: string;
  medium?: string;
  src: string;
  source: ArtworkSource;
  createdAt: number;
}

export type FrameStyle = 'none' | 'oak' | 'obsidian' | 'brass' | 'shadowbox';

export type FitMode = 'cover' | 'contain';

export type ClockStyle = 'minimal' | 'architectural' | 'analog';

export type ClockPosition =
  | 'top-left'
  | 'top-right'
  | 'center'
  | 'bottom-left'
  | 'bottom-right';

export type ClockScale = 'sm' | 'md' | 'lg';

export interface ClockConfig {
  enabled: boolean;
  style: ClockStyle;
  position: ClockPosition;
  use24Hour: boolean;
  showDate: boolean;
  showSeconds: boolean;
  scale: ClockScale;
  scrim: boolean;
}

export interface DisplayConfig {
  frame: FrameStyle;
  fitMode: FitMode;
  brightness: number; // 30 to 120
  warmth: number; // 0 to 100
  canvasTexture: boolean;
  gallerySpotlight: boolean;
  kenBurns: boolean;
  slideshowMinutes: number; // 0 = off, else interval in minutes
}

export type AmbientPresetId =
  | 'rain-lofi'
  | 'felt-piano'
  | 'ocean-dusk'
  | 'hearth-fire'
  | 'zen-chimes';

export interface AudioTrack {
  id: string;
  title: string;
  subtitle: string;
  kind: 'procedural' | 'custom';
  presetId?: AmbientPresetId;
  customUrl?: string;
}

export interface SleepTimerState {
  active: boolean;
  endsAt: number | null;
  totalSeconds: number;
  remainingSeconds: number;
  fadeAudioAndVideo: boolean;
}

export type DrawerTab = 'gallery' | 'display' | 'clock' | 'music' | 'timer';

export interface AppSettings {
  activeArtworkId: string;
  display: DisplayConfig;
  clock: ClockConfig;
  activeTrackId: string;
  volume: number; // 0 to 1
  keepAwake: boolean;
}
