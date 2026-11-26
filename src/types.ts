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
  | 'coral-reef'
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

export type ProjectionMode = 'art' | 'aquarium' | 'koi';

export type FishSpeciesId =
  | 'clownfish'
  | 'blue-tang'
  | 'yellow-tang'
  | 'moorish-idol'
  | 'emperor-angel'
  | 'copperband'
  | 'anthias'
  | 'manta';

export type CoralTypeId = 'staghorn' | 'brain' | 'seafan' | 'anemone';

export type AquaticPlantStyle = 'mixed' | 'kelp' | 'seagrass' | 'none';

export type WaterThemeId = 'deep-reef' | 'lagoon' | 'twilight' | 'bioluminescent';

export type CurrentDirection = 'gentle-swirl' | 'right' | 'left';

export type FishDensity = 'calm' | 'balanced' | 'lively';

export type AquariumTapMode = 'smart' | 'feed' | 'poke' | 'dog';

export type DogActionMode = 'scare' | 'eat' | 'mixed';

export interface DogConfig {
  enabled: boolean;
  actionMode: DogActionMode;
  autoVisit: boolean;
  visitIntervalSec: number;
  soundEffects: boolean;
}

export interface DogTrigger {
  id: number;
  mode: 'scare' | 'eat';
  xNorm?: number; // -1 to 1 horizontal target position
}

export interface AquariumConfig {
  waterTheme: WaterThemeId;
  species: FishSpeciesId[];
  fishDensity: FishDensity;
  corals: CoralTypeId[];
  plantStyle: AquaticPlantStyle;
  currentSpeed: number; // 0 to 100
  currentDirection: CurrentDirection;
  bubbles: boolean;
  caustics: boolean;
  tapMode?: AquariumTapMode;
}

export type KoiVarietyId =
  | 'kohaku'
  | 'yamabuki'
  | 'sanke'
  | 'tancho'
  | 'benigoi'
  | 'platinum';

export type KoiFlowerStyle =
  | 'mixed'
  | 'white-lotus'
  | 'pink-lotus'
  | 'gold-lotus'
  | 'sakura'
  | 'pads-only';

export type KoiPondThemeId =
  | 'zen-slate'
  | 'emerald-garden'
  | 'moonlight'
  | 'autumn-amber';

export interface KoiPondConfig {
  pondTheme: KoiPondThemeId;
  varieties: KoiVarietyId[];
  fishDensity: FishDensity;
  flowerStyle: KoiFlowerStyle;
  flowerDensity: 'minimal' | 'balanced' | 'lush';
  ripples: boolean;
  pebbles: boolean;
  tapMode?: AquariumTapMode;
}

export interface SleepTimerState {
  active: boolean;
  endsAt: number | null;
  totalSeconds: number;
  remainingSeconds: number;
  fadeAudioAndVideo: boolean;
}

export type DrawerTab = 'gallery' | 'aquarium' | 'display' | 'clock' | 'music' | 'timer';

export interface AppSettings {
  projectionMode: ProjectionMode;
  activeArtworkId: string;
  aquarium: AquariumConfig;
  koi: KoiPondConfig;
  dog: DogConfig;
  display: DisplayConfig;
  clock: ClockConfig;
  activeTrackId: string;
  volume: number; // 0 to 1
  keepAwake: boolean;
}
