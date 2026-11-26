import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Dog,
  Fish,
  Frame,
  Hand,
  Images,
  Maximize2,
  Minimize2,
  Moon,
  Music,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { AMBIENT_TRACKS, CURATED_ARTWORKS } from './data/curatedArtworks';
import {
  AppSettings,
  AquariumConfig,
  AquariumTapMode,
  Artwork,
  AudioTrack,
  ClockConfig,
  DisplayConfig,
  DogConfig,
  DogTrigger,
  DrawerTab,
  KoiPondConfig,
  ProjectionMode,
  SleepTimerState,
} from './types';
import {
  deleteCustomArtwork,
  loadCustomArtworks,
  loadSettings,
  saveCustomArtwork,
  saveSettings,
} from './utils/storage';
import { ambientAudio } from './utils/ambientAudioEngine';
import { useWakeLock } from './hooks/useWakeLock';
import { WallCanvas } from './components/WallCanvas';
import { StudioDrawer } from './components/StudioDrawer';
import { BlackoutOverlay } from './components/BlackoutOverlay';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

function formatShortCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const p = (n: number) => (n < 10 ? `0${n}` : String(n));
  return hrs > 0 ? `${p(hrs)}:${p(mins)}:${p(secs)}` : `${p(mins)}:${p(secs)}`;
}

const WATER_THEME_LABELS: Record<AquariumConfig['waterTheme'], string> = {
  'deep-reef': 'Rạn biển sâu',
  lagoon: 'Vịnh san hô',
  twilight: 'Hoàng hôn biển',
  bioluminescent: 'Phát quang đêm',
};

const POND_THEME_LABELS: Record<KoiPondConfig['pondTheme'], string> = {
  'zen-slate': 'Đá đen gương',
  'emerald-garden': 'Ngọc bích thiền',
  moonlight: 'Ánh trăng đêm',
  'autumn-amber': 'Hổ phách thu',
};

const TAP_MODE_SHORT_LABELS: Record<AquariumTapMode, string> = {
  smart: 'Chạm: Chọc & Ăn',
  feed: 'Chạm: Thả mồi',
  poke: 'Chạm: Chọc cá',
  dog: 'Chạm: Gọi cún',
};

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [customArtworks, setCustomArtworks] = useState<Artwork[]>([]);
  const [customTracks, setCustomTracks] = useState<AudioTrack[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DrawerTab>('gallery');
  const [hudVisible, setHudVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [blackoutActive, setBlackoutActive] = useState(false);
  const [sleepFadeLevel, setSleepFadeLevel] = useState(0);
  const [feedCounter, setFeedCounter] = useState(0);
  const [dogTrigger, setDogTrigger] = useState<DogTrigger | null>(null);
  const [dogCatchCount, setDogCatchCount] = useState(0);
  const dogTriggerSeqRef = useRef(0);

  const [timer, setTimer] = useState<SleepTimerState>({
    active: false,
    endsAt: null,
    totalSeconds: 0,
    remainingSeconds: 0,
    fadeAudioAndVideo: true,
  });

  const hudHideTimerRef = useRef<number | null>(null);

  const allArtworks = useMemo(
    () => [...CURATED_ARTWORKS, ...customArtworks],
    [customArtworks]
  );

  const allTracks = useMemo(
    () => [...AMBIENT_TRACKS, ...customTracks],
    [customTracks]
  );

  const activeArtwork = useMemo(
    () => allArtworks.find((a) => a.id === settings.activeArtworkId) || CURATED_ARTWORKS[0],
    [allArtworks, settings.activeArtworkId]
  );

  const activeTrack = useMemo(
    () => allTracks.find((t) => t.id === settings.activeTrackId) || AMBIENT_TRACKS[0],
    [allTracks, settings.activeTrackId]
  );

  // Keep Android screen awake while projecting (and release lock when blackout sleep activates)
  const { isSupported: wakeLockSupported } = useWakeLock(
    settings.keepAwake && !blackoutActive
  );

  // Load saved custom artworks from IndexedDB on mount
  useEffect(() => {
    void loadCustomArtworks().then((items) => {
      setCustomArtworks(items);
    });
  }, []);

  // Persist settings to localStorage whenever changed
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Keep volume synchronized with audio engine
  useEffect(() => {
    ambientAudio.setVolume(settings.volume);
  }, [settings.volume]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      ambientAudio.pause();
    };
  }, []);

  // Sync fullscreen state with browser
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Auto-hide HUD after 5.5s of inactivity when drawer is closed
  const scheduleHudHide = useCallback(() => {
    if (hudHideTimerRef.current) {
      window.clearTimeout(hudHideTimerRef.current);
    }
    hudHideTimerRef.current = window.setTimeout(() => {
      setHudVisible(false);
    }, 5500);
  }, []);

  const revealHud = useCallback(() => {
    setHudVisible(true);
    scheduleHudHide();
  }, [scheduleHudHide]);

  useEffect(() => {
    if (drawerOpen) {
      if (hudHideTimerRef.current) {
        window.clearTimeout(hudHideTimerRef.current);
      }
      return;
    }
    if (hudVisible) {
      scheduleHudHide();
    }
    return () => {
      if (hudHideTimerRef.current) {
        window.clearTimeout(hudHideTimerRef.current);
      }
    };
  }, [drawerOpen, hudVisible, scheduleHudHide]);

  // Slideshow interval timer (only in art mode)
  useEffect(() => {
    const mins = settings.display.slideshowMinutes;
    if (
      settings.projectionMode !== 'art' ||
      mins <= 0 ||
      blackoutActive ||
      allArtworks.length < 2
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setSettings((prev) => {
        const idx = allArtworks.findIndex((a) => a.id === prev.activeArtworkId);
        const nextIdx = (idx + 1) % allArtworks.length;
        return { ...prev, activeArtworkId: allArtworks[nextIdx].id };
      });
    }, mins * 60 * 1000);
    return () => window.clearInterval(id);
  }, [settings.projectionMode, settings.display.slideshowMinutes, blackoutActive, allArtworks]);

  // Sleep Timer countdown & 30-second smooth fade-out
  useEffect(() => {
    if (!timer.active || !timer.endsAt) {
      setSleepFadeLevel(0);
      ambientAudio.setFadeMultiplier(1);
      return;
    }

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((timer.endsAt! - Date.now()) / 1000));
      setTimer((prev) => ({ ...prev, remainingSeconds: remaining }));

      if (timer.fadeAudioAndVideo && remaining <= 30 && remaining > 0) {
        const progress = 1 - remaining / 30;
        setSleepFadeLevel(Math.min(10, Math.max(1, Math.round(progress * 10))));
        ambientAudio.setFadeMultiplier(Math.max(0, remaining / 30));
      } else if (remaining > 30) {
        setSleepFadeLevel(0);
        ambientAudio.setFadeMultiplier(1);
      }

      if (remaining <= 0) {
        ambientAudio.pause();
        setIsPlayingMusic(false);
        setDrawerOpen(false);
        setBlackoutActive(true);
        setSleepFadeLevel(0);
        ambientAudio.setFadeMultiplier(1);
        setTimer((prev) => ({
          ...prev,
          active: false,
          endsAt: null,
          remainingSeconds: 0,
        }));
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [timer.active, timer.endsAt, timer.fadeAudioAndVideo]);

  const handleStepArtwork = useCallback(
    (delta: number) => {
      setSettings((prev) => {
        const idx = allArtworks.findIndex((a) => a.id === prev.activeArtworkId);
        const nextIdx = (idx + delta + allArtworks.length) % allArtworks.length;
        return {
          ...prev,
          projectionMode: 'art',
          activeArtworkId: allArtworks[nextIdx].id,
        };
      });
      revealHud();
    },
    [allArtworks, revealHud]
  );

  const handleTogglePlayMusic = useCallback(() => {
    if (isPlayingMusic) {
      ambientAudio.pause();
      setIsPlayingMusic(false);
    } else {
      ambientAudio.play(activeTrack, settings.volume);
      setIsPlayingMusic(true);
    }
  }, [isPlayingMusic, activeTrack, settings.volume]);

  const handleSelectTrack = useCallback(
    (trackId: string) => {
      const found = allTracks.find((t) => t.id === trackId);
      if (!found) return;
      if (trackId === settings.activeTrackId && isPlayingMusic) {
        ambientAudio.pause();
        setIsPlayingMusic(false);
        return;
      }
      setSettings((prev) => ({ ...prev, activeTrackId: trackId }));
      ambientAudio.play(found, settings.volume);
      setIsPlayingMusic(true);
    },
    [allTracks, settings.activeTrackId, settings.volume, isPlayingMusic]
  );

  const handlePlayReefAudio = useCallback(() => {
    const reefTrack = AMBIENT_TRACKS.find((t) => t.presetId === 'coral-reef');
    if (!reefTrack) return;
    setSettings((prev) => ({ ...prev, activeTrackId: reefTrack.id }));
    ambientAudio.play(reefTrack, settings.volume);
    setIsPlayingMusic(true);
  }, [settings.volume]);

  const handlePlayZenAudio = useCallback(() => {
    const zenTrack = AMBIENT_TRACKS.find((t) => t.presetId === 'zen-chimes');
    if (!zenTrack) return;
    setSettings((prev) => ({ ...prev, activeTrackId: zenTrack.id }));
    ambientAudio.play(zenTrack, settings.volume);
    setIsPlayingMusic(true);
  }, [settings.volume]);

  const handleTriggerDog = useCallback((mode: 'scare' | 'eat') => {
    dogTriggerSeqRef.current += 1;
    setDogTrigger({ id: dogTriggerSeqRef.current, mode });
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted in embedded previews
    }
  }, []);

  // Keyboard & Android TV D-pad navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (blackoutActive) {
        setBlackoutActive(false);
        revealHud();
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepArtwork(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepArtwork(-1);
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setSettings((prev) => ({
          ...prev,
          projectionMode:
            prev.projectionMode === 'art'
              ? 'aquarium'
              : prev.projectionMode === 'aquarium'
                ? 'koi'
                : 'art',
        }));
        revealHud();
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handleTriggerDog(settings.dog.actionMode === 'eat' ? 'eat' : 'scare');
      } else if (e.key === ' ') {
        e.preventDefault();
        handleTogglePlayMusic();
        revealHud();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void handleToggleFullscreen();
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setSettings((prev) => ({
          ...prev,
          clock: { ...prev.clock, enabled: !prev.clock.enabled },
        }));
        revealHud();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setDrawerOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    blackoutActive,
    handleStepArtwork,
    handleTogglePlayMusic,
    handleToggleFullscreen,
    handleTriggerDog,
    settings.dog.actionMode,
    revealHud,
  ]);

  const handleOpenTab = (tab: DrawerTab) => {
    if (tab === 'aquarium' && settings.projectionMode === 'art') {
      setSettings((prev) => ({ ...prev, projectionMode: 'aquarium' }));
    }
    if (drawerOpen && activeTab === tab) {
      setDrawerOpen(false);
    } else {
      setActiveTab(tab);
      setDrawerOpen(true);
    }
  };

  const handleCanvasTap = () => {
    if (drawerOpen) {
      setDrawerOpen(false);
      revealHud();
      return;
    }
    if (hudVisible) {
      setHudVisible(false);
    } else {
      revealHud();
    }
  };

  const handleAddArtwork = async (art: Artwork) => {
    await saveCustomArtwork(art);
    setCustomArtworks((prev) => [art, ...prev.filter((item) => item.id !== art.id)]);
  };

  const handleDeleteArtwork = async (id: string) => {
    await deleteCustomArtwork(id);
    setCustomArtworks((prev) => prev.filter((a) => a.id !== id));
    if (settings.activeArtworkId === id) {
      setSettings((prev) => ({ ...prev, activeArtworkId: CURATED_ARTWORKS[0].id }));
    }
  };

  const handleUploadAudio = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    const title = file.name.replace(/\.[^.]+$/, '');
    const newTrack: AudioTrack = {
      id: `custom-audio-${Date.now()}`,
      title: title || 'Bản nhạc cá nhân',
      subtitle: 'Tệp âm thanh từ thiết bị',
      kind: 'custom',
      customUrl: objectUrl,
    };
    setCustomTracks((prev) => [newTrack, ...prev]);
    setSettings((prev) => ({ ...prev, activeTrackId: newTrack.id }));
    ambientAudio.play(newTrack, settings.volume);
    setIsPlayingMusic(true);
  };

  const handleDeleteTrack = (trackId: string) => {
    const found = customTracks.find((t) => t.id === trackId);
    if (found?.customUrl) {
      URL.revokeObjectURL(found.customUrl);
    }
    setCustomTracks((prev) => prev.filter((t) => t.id !== trackId));
    if (settings.activeTrackId === trackId) {
      ambientAudio.pause();
      setIsPlayingMusic(false);
      setSettings((prev) => ({ ...prev, activeTrackId: AMBIENT_TRACKS[0].id }));
    }
  };

  const handleStartMinutes = (minutes: number) => {
    const totalSeconds = minutes * 60;
    setTimer((prev) => ({
      ...prev,
      active: true,
      totalSeconds,
      remainingSeconds: totalSeconds,
      endsAt: Date.now() + totalSeconds * 1000,
    }));
  };

  const handleStartUntilTime = (timeHHMM: string) => {
    const [hStr, mStr] = timeHHMM.split(':');
    const hours = parseInt(hStr, 10);
    const mins = parseInt(mStr, 10);
    if (!Number.isFinite(hours) || !Number.isFinite(mins)) return;
    const now = new Date();
    const target = new Date();
    target.setHours(hours, mins, 0, 0);
    if (target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    const diffSec = Math.max(60, Math.round((target.getTime() - now.getTime()) / 1000));
    setTimer((prev) => ({
      ...prev,
      active: true,
      totalSeconds: diffSec,
      remainingSeconds: diffSec,
      endsAt: target.getTime(),
    }));
  };

  const handleCancelTimer = () => {
    setTimer((prev) => ({
      ...prev,
      active: false,
      endsAt: null,
      remainingSeconds: 0,
    }));
    setSleepFadeLevel(0);
    ambientAudio.setFadeMultiplier(1);
  };

  const handleBlackoutNow = () => {
    ambientAudio.pause();
    setIsPlayingMusic(false);
    setDrawerOpen(false);
    setBlackoutActive(true);
  };

  const handleDisplayChange = (patch: Partial<DisplayConfig>) => {
    setSettings((prev) => ({
      ...prev,
      display: { ...prev.display, ...patch },
    }));
  };

  const handleAquariumChange = (patch: Partial<AquariumConfig>) => {
    setSettings((prev) => ({
      ...prev,
      aquarium: { ...prev.aquarium, ...patch },
    }));
  };

  const handleKoiChange = (patch: Partial<KoiPondConfig>) => {
    setSettings((prev) => ({
      ...prev,
      koi: { ...prev.koi, ...patch },
    }));
  };

  const handleDogChange = (patch: Partial<DogConfig>) => {
    setSettings((prev) => ({
      ...prev,
      dog: { ...prev.dog, ...patch },
    }));
  };

  const handleSetProjectionMode = (mode: ProjectionMode) => {
    setSettings((prev) => ({ ...prev, projectionMode: mode }));
  };

  const handleClockChange = (patch: Partial<ClockConfig>) => {
    setSettings((prev) => ({
      ...prev,
      clock: { ...prev.clock, ...patch },
    }));
  };

  const showFloatingChrome = hudVisible && !drawerOpen && !blackoutActive;
  const isAquarium = settings.projectionMode === 'aquarium';
  const isKoi = settings.projectionMode === 'koi';
  const isWaterScene = isAquarium || isKoi;
  const activeTapMode: AquariumTapMode = isKoi
    ? (settings.koi.tapMode ?? 'smart')
    : (settings.aquarium.tapMode ?? 'smart');

  const handleCycleTapMode = () => {
    const order: AquariumTapMode[] = ['smart', 'feed', 'poke', 'dog'];
    const next = order[(order.indexOf(activeTapMode) + 1) % order.length];
    if (isKoi) handleKoiChange({ tapMode: next });
    else handleAquariumChange({ tapMode: next });
    revealHud();
  };

  return (
    <main
      onMouseMove={() => {
        if (!drawerOpen && !blackoutActive) revealHud();
      }}
      className="relative h-dvh w-screen overflow-hidden bg-[#0C0B0A] text-[#F4EFE6]"
    >
      {/* Full-Viewport Wall Art / 3D Aquarium / 3D Zen Koi Pond Canvas */}
      <WallCanvas
        projectionMode={settings.projectionMode}
        artwork={activeArtwork}
        aquarium={settings.aquarium}
        koi={settings.koi}
        dog={settings.dog}
        dogTrigger={dogTrigger}
        feedCounter={feedCounter}
        display={settings.display}
        clock={settings.clock}
        sleepFadeLevel={sleepFadeLevel}
        drawerOpen={drawerOpen}
        onCanvasTap={handleCanvasTap}
        onDogCatch={() => setDogCatchCount((c) => c + 1)}
      />

      {/* Offline status notification */}
      <OfflineIndicator />

      {/* Top Subtle Floating Bar (3-zone layout, clean unboxed metadata) */}
      <header
        className={`fixed top-0 inset-x-0 z-30 px-4 sm:px-8 py-3.5 sm:py-5 bg-gradient-to-b from-[#0C0B0A]/80 via-[#0C0B0A]/35 to-transparent flex items-center justify-between gap-6 transition-opacity duration-300 ${
          showFloatingChrome ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Zone 1: Brand wordmark */}
        <span className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-[#F4EFE6] whitespace-nowrap shrink-0">
          Họa Bích
        </span>

        {/* Zone 2: Clean unboxed caption & sleep timer metadata */}
        <div className="hidden md:flex items-center gap-2.5 text-xs text-[#D6CFC4] min-w-0">
          {isKoi ? (
            <>
              <span className="truncate font-medium text-[#F4EFE6]">Hồ cá Koi 3D</span>
              <span aria-hidden="true">·</span>
              <span className="truncate text-[#A39B8F]">
                {POND_THEME_LABELS[settings.koi.pondTheme]}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#A39B8F] tabular-nums whitespace-nowrap">
                {settings.koi.varieties.length} giống Koi
              </span>
            </>
          ) : isAquarium ? (
            <>
              <span className="truncate font-medium text-[#F4EFE6]">Hồ cá thủy sinh 3D</span>
              <span aria-hidden="true">·</span>
              <span className="truncate text-[#A39B8F]">
                {WATER_THEME_LABELS[settings.aquarium.waterTheme]}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#A39B8F] tabular-nums whitespace-nowrap">
                {settings.aquarium.species.length} loài cá
              </span>
            </>
          ) : (
            <>
              <span className="truncate font-medium text-[#F4EFE6]">{activeArtwork.title}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate text-[#A39B8F]">{activeArtwork.artist}</span>
            </>
          )}
          {isWaterScene && dogCatchCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#C89B63] tabular-nums whitespace-nowrap">
                Cún đớp {dogCatchCount} cá
              </span>
            </>
          )}
          {timer.active && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#C89B63] tabular-nums whitespace-nowrap">
                Tắt sau {formatShortCountdown(timer.remainingSeconds)}
              </span>
            </>
          )}
        </div>

        {/* Zone 3: Primary projection action + compact Android install when promptable */}
        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#161412]/92 border border-[#F4EFE6]/16 px-4 py-2 text-xs font-medium text-[#F4EFE6] hover:bg-[#221F1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4 text-[#C89B63] shrink-0" />
                <span>Thu nhỏ</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 text-[#C89B63] shrink-0" />
                <span className="hidden sm:inline">Chiếu toàn màn hình</span>
                <span className="sm:hidden">Toàn màn hình</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Bottom Ergonomic Floating Control Dock */}
      <nav
        aria-label="Thanh điều khiển trình chiếu"
        className={`fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-20px)] transition-all duration-300 ${
          showFloatingChrome
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-1 sm:gap-1.5 rounded-2xl bg-[#141210]/94 border border-[#F4EFE6]/14 p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.75)]">
          {/* Quick Prev / Next Artwork OR Water Scene Controls (Koi/Tank toggle + Dog Scare/Eat + Tap Mode + Feed) */}
          {isWaterScene ? (
            <div className="flex items-center gap-1 pr-1.5 mr-1 border-r border-[#F4EFE6]/10">
              <button
                type="button"
                onClick={() => {
                  handleSetProjectionMode(isKoi ? 'aquarium' : 'koi');
                  revealHud();
                }}
                aria-label={isKoi ? 'Đổi sang hồ cá thủy sinh 3D' : 'Đổi sang hồ cá Koi 3D'}
                title={isKoi ? 'Đổi sang hồ cá thủy sinh 3D' : 'Đổi sang hồ cá Koi 3D'}
                className="min-h-[44px] px-2.5 rounded-xl bg-[#24201B] border border-[#F4EFE6]/10 text-xs font-medium text-[#F4EFE6] hover:border-[#C89B63]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isKoi ? 'Hồ thủy sinh' : 'Hồ Koi'}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleTriggerDog('scare');
                  revealHud();
                }}
                aria-label="Cún lặn bơi dọa cá"
                title="Cún lặn bơi dọa cá"
                className="min-h-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium text-[#D6CFC4] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Dog className="w-4 h-4 text-[#C89B63] shrink-0" />
                <span className="hidden lg:inline">Dọa cá</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleTriggerDog('eat');
                  revealHud();
                }}
                aria-label="Cún lặn bơi ăn cá"
                title="Cún lặn bơi ăn cá"
                className="hidden sm:flex min-h-[44px] px-2.5 rounded-xl items-center justify-center gap-1.5 text-xs font-medium text-[#D6CFC4] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Dog className="w-4 h-4 text-[#E68A45] shrink-0" />
                <span className="hidden lg:inline">Ăn cá</span>
              </button>
              <button
                type="button"
                onClick={handleCycleTapMode}
                aria-label="Đổi chế độ chạm màn hình hồ cá"
                title="Đổi chế độ chạm: Thông minh / Thả mồi / Chọc cá / Gọi cún"
                className="hidden md:flex min-h-[44px] px-2.5 rounded-xl items-center justify-center gap-1.5 text-xs font-medium text-[#D6CFC4] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Hand className="w-4 h-4 text-[#C89B63] shrink-0" />
                <span className="hidden xl:inline">{TAP_MODE_SHORT_LABELS[activeTapMode]}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFeedCounter((c) => c + 1);
                  revealHud();
                }}
                aria-label="Thả thức ăn cho cá"
                title="Thả thức ăn cho cá"
                className="min-h-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium text-[#D6CFC4] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C89B63] shrink-0" />
                <span className="hidden sm:inline">Cho ăn</span>
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-0.5 pr-1.5 mr-1 border-r border-[#F4EFE6]/10">
              <button
                type="button"
                onClick={() => handleStepArtwork(-1)}
                aria-label="Tranh trước"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#D6CFC4] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStepArtwork(1)}
                aria-label="Tranh tiếp theo"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#D6CFC4] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Quick Play/Pause Ambient Audio */}
          <button
            type="button"
            onClick={handleTogglePlayMusic}
            aria-label={isPlayingMusic ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền'}
            className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isPlayingMusic
                ? 'bg-[#C89B63] text-[#0C0B0A]'
                : 'text-[#D6CFC4] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8'
            }`}
          >
            {isPlayingMusic ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <span className="h-6 w-px bg-[#F4EFE6]/10 mx-0.5" aria-hidden="true" />

          {/* 6 Studio Drawer Triggers */}
          {(
            [
              { id: 'gallery', label: 'Tranh', icon: Images },
              { id: 'aquarium', label: 'Hồ cá', icon: Fish },
              { id: 'display', label: 'Khung', icon: Frame },
              { id: 'clock', label: 'Đồng hồ', icon: Clock },
              { id: 'music', label: 'Nhạc', icon: Music },
              { id: 'timer', label: 'Hẹn giờ', icon: Moon },
            ] as { id: DrawerTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((item) => {
            const Icon = item.icon;
            const highlight =
              (item.id === 'aquarium' && isWaterScene) ||
              (item.id === 'gallery' && !isWaterScene) ||
              (item.id === 'timer' && timer.active) ||
              (item.id === 'music' && isPlayingMusic);
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                title={item.label}
                onClick={() => handleOpenTab(item.id)}
                className={`min-w-[44px] min-h-[44px] px-2 sm:px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  highlight
                    ? 'text-[#C89B63] hover:bg-[#F4EFE6]/8'
                    : 'text-[#D6CFC4] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Discreet Corner Control Trigger when HUD auto-hides in Water Scenes so glass/water stays 100% interactive */}
      {isWaterScene && !showFloatingChrome && !drawerOpen && !blackoutActive && (
        <button
          type="button"
          onClick={revealHud}
          aria-label="Hiện thanh điều khiển"
          title="Hiện thanh điều khiển"
          className="fixed bottom-5 right-5 z-30 min-w-[44px] min-h-[44px] rounded-xl bg-[#141210]/55 hover:bg-[#141210]/92 border border-[#F4EFE6]/18 text-[#F4EFE6]/80 hover:text-[#F4EFE6] flex items-center justify-center shadow-lg transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      )}

      {/* Studio Control Drawer */}
      <StudioDrawer
        open={drawerOpen}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onClose={() => {
          setDrawerOpen(false);
          revealHud();
        }}
        projectionMode={settings.projectionMode}
        onSetProjectionMode={handleSetProjectionMode}
        artworks={allArtworks}
        activeArtworkId={activeArtwork.id}
        onSelectArtwork={(id) =>
          setSettings((prev) => ({
            ...prev,
            projectionMode: 'art',
            activeArtworkId: id,
          }))
        }
        onAddArtwork={handleAddArtwork}
        onDeleteArtwork={handleDeleteArtwork}
        aquarium={settings.aquarium}
        onAquariumChange={handleAquariumChange}
        koi={settings.koi}
        onKoiChange={handleKoiChange}
        dog={settings.dog}
        dogCatchCount={dogCatchCount}
        onDogChange={handleDogChange}
        onTriggerDog={handleTriggerDog}
        onFeedFish={() => setFeedCounter((c) => c + 1)}
        onPlayReefAudio={handlePlayReefAudio}
        onPlayZenAudio={handlePlayZenAudio}
        display={settings.display}
        onDisplayChange={handleDisplayChange}
        clock={settings.clock}
        onClockChange={handleClockChange}
        tracks={allTracks}
        activeTrackId={activeTrack.id}
        isPlayingMusic={isPlayingMusic}
        volume={settings.volume}
        onSelectTrack={handleSelectTrack}
        onTogglePlayMusic={handleTogglePlayMusic}
        onVolumeChange={(vol) => setSettings((prev) => ({ ...prev, volume: vol }))}
        onUploadAudio={handleUploadAudio}
        onDeleteTrack={handleDeleteTrack}
        timer={timer}
        keepAwake={settings.keepAwake}
        wakeLockSupported={wakeLockSupported}
        onStartMinutes={handleStartMinutes}
        onStartUntilTime={handleStartUntilTime}
        onCancelTimer={handleCancelTimer}
        onToggleFade={() =>
          setTimer((prev) => ({
            ...prev,
            fadeAudioAndVideo: !prev.fadeAudioAndVideo,
          }))
        }
        onToggleKeepAwake={() =>
          setSettings((prev) => ({ ...prev, keepAwake: !prev.keepAwake }))
        }
        onBlackoutNow={handleBlackoutNow}
      />

      {/* True Blackout Projector Sleep Overlay */}
      <BlackoutOverlay
        active={blackoutActive}
        onWake={() => {
          setBlackoutActive(false);
          revealHud();
        }}
      />
    </main>
  );
}
