import React from 'react';
import { Clock, Fish, Frame, Images, Moon, Music, X } from 'lucide-react';
import {
  AquariumConfig,
  Artwork,
  AudioTrack,
  ClockConfig,
  DisplayConfig,
  DogConfig,
  DrawerTab,
  KoiPondConfig,
  ProjectionMode,
  SleepTimerState,
} from '../types';
import { GalleryTab } from './drawer/GalleryTab';
import { AquariumTab } from './drawer/AquariumTab';
import { DisplayTab } from './drawer/DisplayTab';
import { ClockTab } from './drawer/ClockTab';
import { MusicTab } from './drawer/MusicTab';
import { TimerTab } from './drawer/TimerTab';

interface StudioDrawerProps {
  open: boolean;
  activeTab: DrawerTab;
  onChangeTab: (tab: DrawerTab) => void;
  onClose: () => void;
  projectionMode: ProjectionMode;
  onSetProjectionMode: (mode: ProjectionMode) => void;
  artworks: Artwork[];
  activeArtworkId: string;
  onSelectArtwork: (id: string) => void;
  onAddArtwork: (art: Artwork) => Promise<void>;
  onDeleteArtwork: (id: string) => Promise<void>;
  aquarium: AquariumConfig;
  onAquariumChange: (patch: Partial<AquariumConfig>) => void;
  koi: KoiPondConfig;
  onKoiChange: (patch: Partial<KoiPondConfig>) => void;
  dog: DogConfig;
  dogCatchCount: number;
  onDogChange: (patch: Partial<DogConfig>) => void;
  onTriggerDog: (mode: 'scare' | 'eat') => void;
  onFeedFish: () => void;
  onPlayReefAudio: () => void;
  onPlayZenAudio: () => void;
  display: DisplayConfig;
  onDisplayChange: (patch: Partial<DisplayConfig>) => void;
  clock: ClockConfig;
  onClockChange: (patch: Partial<ClockConfig>) => void;
  tracks: AudioTrack[];
  activeTrackId: string;
  isPlayingMusic: boolean;
  volume: number;
  onSelectTrack: (trackId: string) => void;
  onTogglePlayMusic: () => void;
  onVolumeChange: (vol: number) => void;
  onUploadAudio: (file: File) => void;
  onDeleteTrack: (trackId: string) => void;
  timer: SleepTimerState;
  keepAwake: boolean;
  wakeLockSupported: boolean;
  onStartMinutes: (minutes: number) => void;
  onStartUntilTime: (timeHHMM: string) => void;
  onCancelTimer: () => void;
  onToggleFade: () => void;
  onToggleKeepAwake: () => void;
  onBlackoutNow: () => void;
}

const TABS: { id: DrawerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'gallery', label: 'Tranh', icon: Images },
  { id: 'aquarium', label: 'Hồ cá', icon: Fish },
  { id: 'display', label: 'Khung', icon: Frame },
  { id: 'clock', label: 'Đồng hồ', icon: Clock },
  { id: 'music', label: 'Nhạc', icon: Music },
  { id: 'timer', label: 'Hẹn giờ', icon: Moon },
];

const TAB_TITLES: Record<DrawerTab, string> = {
  gallery: 'Thư viện & Chọn tranh',
  aquarium: 'Hồ cá biển 3D',
  display: 'Khung tranh & Ánh sáng',
  clock: 'Đồng hồ trên tường',
  music: 'Nhạc nền không gian',
  timer: 'Chế độ tự động tắt',
};

export const StudioDrawer: React.FC<StudioDrawerProps> = ({
  open,
  activeTab,
  onChangeTab,
  onClose,
  projectionMode,
  onSetProjectionMode,
  artworks,
  activeArtworkId,
  onSelectArtwork,
  onAddArtwork,
  onDeleteArtwork,
  aquarium,
  onAquariumChange,
  koi,
  onKoiChange,
  dog,
  dogCatchCount,
  onDogChange,
  onTriggerDog,
  onFeedFish,
  onPlayReefAudio,
  onPlayZenAudio,
  display,
  onDisplayChange,
  clock,
  onClockChange,
  tracks,
  activeTrackId,
  isPlayingMusic,
  volume,
  onSelectTrack,
  onTogglePlayMusic,
  onVolumeChange,
  onUploadAudio,
  onDeleteTrack,
  timer,
  keepAwake,
  wakeLockSupported,
  onStartMinutes,
  onStartUntilTime,
  onCancelTimer,
  onToggleFade,
  onToggleKeepAwake,
  onBlackoutNow,
}) => {
  return (
    <aside
      aria-label="Bảng tùy chỉnh trình chiếu"
      aria-hidden={!open}
      className={`fixed z-40 bg-[#141210]/97 border-[#F4EFE6]/12 shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] inset-x-0 bottom-0 max-h-[82dvh] rounded-t-3xl border-t md:inset-y-0 md:right-0 md:left-auto md:w-[440px] md:max-h-none md:rounded-none md:border-t-0 md:border-l ${
        open
          ? 'translate-y-0 md:translate-x-0 pointer-events-auto'
          : 'translate-y-full md:translate-y-0 md:translate-x-full pointer-events-none'
      }`}
    >
      {/* Mobile drag grabber */}
      <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
        <span className="w-10 h-1 rounded-full bg-[#F4EFE6]/20" />
      </div>

      {/* Header */}
      <div className="px-5 pt-3 pb-3 md:pt-5 flex items-center justify-between gap-4 border-b border-[#F4EFE6]/10 shrink-0">
        <h2 className="font-serif text-2xl font-medium text-[#F4EFE6] truncate">
          {activeTab === 'aquarium'
            ? projectionMode === 'koi'
              ? 'Hồ cá Koi 3D'
              : 'Hồ cá thủy sinh 3D'
            : TAB_TITLES[activeTab]}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng tùy chỉnh"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A39B8F] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tab Navigation */}
      <nav
        aria-label="Mục tùy chỉnh"
        className="px-3 py-2.5 grid grid-cols-6 gap-1 border-b border-[#F4EFE6]/10 shrink-0"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#26221D] text-[#C89B63]'
                  : 'text-[#A39B8F] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/5'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="text-[10px] sm:text-[11px] font-medium whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 pb-8">
        {activeTab === 'gallery' && (
          <GalleryTab
            artworks={artworks}
            activeArtworkId={activeArtworkId}
            onSelectArtwork={onSelectArtwork}
            onAddArtwork={onAddArtwork}
            onDeleteArtwork={onDeleteArtwork}
          />
        )}

        {activeTab === 'aquarium' && (
          <AquariumTab
            projectionMode={projectionMode}
            aquarium={aquarium}
            koi={koi}
            dog={dog}
            dogCatchCount={dogCatchCount}
            onSetProjectionMode={onSetProjectionMode}
            onChange={onAquariumChange}
            onKoiChange={onKoiChange}
            onDogChange={onDogChange}
            onTriggerDog={onTriggerDog}
            onFeedFish={onFeedFish}
            onPlayReefAudio={onPlayReefAudio}
            onPlayZenAudio={onPlayZenAudio}
          />
        )}

        {activeTab === 'display' && (
          <DisplayTab display={display} onChange={onDisplayChange} />
        )}

        {activeTab === 'clock' && (
          <ClockTab clock={clock} onChange={onClockChange} />
        )}

        {activeTab === 'music' && (
          <MusicTab
            tracks={tracks}
            activeTrackId={activeTrackId}
            isPlaying={isPlayingMusic}
            volume={volume}
            onSelectTrack={onSelectTrack}
            onTogglePlay={onTogglePlayMusic}
            onVolumeChange={onVolumeChange}
            onUploadAudio={onUploadAudio}
            onDeleteTrack={onDeleteTrack}
          />
        )}

        {activeTab === 'timer' && (
          <TimerTab
            timer={timer}
            keepAwake={keepAwake}
            wakeLockSupported={wakeLockSupported}
            onStartMinutes={onStartMinutes}
            onStartUntilTime={onStartUntilTime}
            onCancelTimer={onCancelTimer}
            onToggleFade={onToggleFade}
            onToggleKeepAwake={onToggleKeepAwake}
            onBlackoutNow={onBlackoutNow}
          />
        )}
      </div>
    </aside>
  );
};
