import React, { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import {
  AquariumConfig,
  Artwork,
  ClockConfig,
  DisplayConfig,
  DogConfig,
  DogTrigger,
  KoiPondConfig,
  ProjectionMode,
} from '../types';
import { ClockOverlay } from './ClockOverlay';
import { AquariumCanvas } from './AquariumCanvas';
import { KoiPondCanvas } from './KoiPondCanvas';

interface WallCanvasProps {
  projectionMode: ProjectionMode;
  artwork: Artwork;
  aquarium: AquariumConfig;
  koi: KoiPondConfig;
  dog: DogConfig;
  dogTrigger: DogTrigger | null;
  feedCounter: number;
  display: DisplayConfig;
  clock: ClockConfig;
  sleepFadeLevel: number; // 0 (no dim) to 10 (fully black)
  drawerOpen: boolean;
  onCanvasTap: () => void;
  onDogCatch: () => void;
}

function getBrightnessClass(val: number): string {
  if (val <= 35) return 'brightness-[0.35]';
  if (val <= 45) return 'brightness-[0.45]';
  if (val <= 55) return 'brightness-[0.55]';
  if (val <= 65) return 'brightness-[0.65]';
  if (val <= 75) return 'brightness-[0.75]';
  if (val <= 85) return 'brightness-[0.85]';
  if (val <= 92) return 'brightness-[0.9]';
  if (val <= 97) return 'brightness-[0.95]';
  if (val <= 102) return 'brightness-100';
  if (val <= 108) return 'brightness-105';
  if (val <= 114) return 'brightness-110';
  return 'brightness-[1.18]';
}

function getWarmthOpacityClass(val: number): string {
  if (val <= 4) return 'opacity-0';
  if (val <= 15) return 'opacity-[0.06]';
  if (val <= 28) return 'opacity-[0.11]';
  if (val <= 42) return 'opacity-[0.16]';
  if (val <= 56) return 'opacity-[0.21]';
  if (val <= 70) return 'opacity-[0.26]';
  if (val <= 85) return 'opacity-[0.31]';
  return 'opacity-[0.36]';
}

function getFadeOverlayClass(level: number): string {
  if (level <= 0) return 'opacity-0';
  if (level === 1) return 'opacity-10';
  if (level === 2) return 'opacity-20';
  if (level === 3) return 'opacity-30';
  if (level === 4) return 'opacity-40';
  if (level === 5) return 'opacity-50';
  if (level === 6) return 'opacity-60';
  if (level === 7) return 'opacity-70';
  if (level === 8) return 'opacity-80';
  if (level === 9) return 'opacity-90';
  return 'opacity-100';
}

export const WallCanvas: React.FC<WallCanvasProps> = ({
  projectionMode,
  artwork,
  aquarium,
  koi,
  dog,
  dogTrigger,
  feedCounter,
  display,
  clock,
  sleepFadeLevel,
  drawerOpen,
  onCanvasTap,
  onDogCatch,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setIsLoaded(false);
  }, [artwork.src]);

  const brightnessClass = getBrightnessClass(display.brightness);
  const warmthClass = getWarmthOpacityClass(display.warmth);
  const fadeOverlayClass = getFadeOverlayClass(sleepFadeLevel);
  const fitClass = display.fitMode === 'contain' ? 'object-contain' : 'object-cover';

  const hasFrame = display.frame !== 'none';
  const isWaterScene = projectionMode === 'aquarium' || projectionMode === 'koi';

  const outerWallBg =
    display.frame === 'oak' || display.frame === 'obsidian'
      ? 'bg-[radial-gradient(ellipse_at_50%_18%,#26221E_0%,#141210_58%,#0A0908_100%)]'
      : display.frame === 'brass'
        ? 'bg-[radial-gradient(ellipse_at_50%_18%,#201D18_0%,#11100E_60%,#090807_100%)]'
        : display.frame === 'shadowbox'
          ? 'bg-[radial-gradient(ellipse_at_50%_20%,#1E1C1A_0%,#0F0E0D_65%,#080707_100%)]'
          : 'bg-[#0C0B0A]';

  const frameWrapperClass =
    display.frame === 'oak'
      ? 'p-3 sm:p-5 md:p-6 bg-gradient-to-br from-[#8D6B48] via-[#6F5033] to-[#4A3420] shadow-[0_32px_90px_rgba(0,0,0,0.88),inset_0_1px_1px_rgba(255,236,204,0.35),inset_0_-2px_6px_rgba(0,0,0,0.65)] rounded-[3px]'
      : display.frame === 'obsidian'
        ? 'p-3 sm:p-5 md:p-6 bg-gradient-to-br from-[#2B2927] via-[#171615] to-[#0B0A0A] shadow-[0_32px_90px_rgba(0,0,0,0.92),inset_0_1px_1px_rgba(255,255,255,0.14),inset_0_-2px_6px_rgba(0,0,0,0.8)] rounded-[2px]'
        : display.frame === 'brass'
          ? 'p-2.5 sm:p-4 md:p-5 bg-gradient-to-br from-[#C8A165] via-[#8F6C3A] to-[#563E1E] shadow-[0_32px_90px_rgba(0,0,0,0.9),inset_0_1px_2px_rgba(255,244,214,0.45),inset_0_-2px_5px_rgba(0,0,0,0.7)] rounded-[2px]'
          : display.frame === 'shadowbox'
            ? 'p-2 sm:p-3 bg-[#090807] border border-[#F4EFE6]/12 shadow-[0_36px_100px_rgba(0,0,0,0.95)]'
            : '';

  const matWrapperClass =
    display.frame === 'oak'
      ? 'p-4 sm:p-7 md:p-10 bg-[#ECE6DA] shadow-[inset_0_2px_10px_rgba(0,0,0,0.35)]'
      : display.frame === 'obsidian'
        ? 'p-4 sm:p-7 md:p-10 bg-[#F3F0EA] shadow-[inset_0_2px_10px_rgba(0,0,0,0.4)]'
        : display.frame === 'brass'
          ? 'p-4 sm:p-7 md:p-9 bg-[#1B1917] shadow-[inset_0_2px_12px_rgba(0,0,0,0.65)]'
          : display.frame === 'shadowbox'
            ? 'p-0 bg-[#0C0B0A]'
            : '';

  const innerArtContainerClass = hasFrame
    ? 'relative w-full h-full overflow-hidden bg-[#12100E] shadow-[inset_0_1px_8px_rgba(0,0,0,0.65)]'
    : 'relative w-full h-full overflow-hidden bg-[#0C0B0A]';

  return (
    <div
      onClick={() => {
        if (!isWaterScene || drawerOpen) {
          onCanvasTap();
        }
      }}
      className={`relative h-dvh w-screen overflow-hidden select-none flex items-center justify-center transition-colors duration-700 ${outerWallBg} ${
        hasFrame ? 'p-4 sm:p-8 md:p-12 lg:p-14' : 'p-0'
      }`}
    >
      {/* Top museum wall gallery track-light wash */}
      {display.gallerySpotlight && hasFrame && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgba(255,238,205,0.14)_0%,transparent_72%)]"
        />
      )}

      {/* Frame & Mat structure */}
      <div
        className={`relative transition-all duration-500 flex items-center justify-center ${
          hasFrame ? 'w-full h-full max-w-[1440px] max-h-[860px]' : 'w-full h-full'
        } ${frameWrapperClass}`}
      >
        <div className={`relative w-full h-full ${matWrapperClass}`}>
          <div className={innerArtContainerClass}>
            {projectionMode === 'koi' ? (
              <KoiPondCanvas
                config={koi}
                dog={dog}
                dogTrigger={dogTrigger}
                brightnessClass={brightnessClass}
                feedCounter={feedCounter}
                interactionEnabled={!drawerOpen}
                onDogCatch={onDogCatch}
              />
            ) : projectionMode === 'aquarium' ? (
              <AquariumCanvas
                config={aquarium}
                dog={dog}
                dogTrigger={dogTrigger}
                brightnessClass={brightnessClass}
                feedCounter={feedCounter}
                interactionEnabled={!drawerOpen}
                onDogCatch={onDogCatch}
              />
            ) : !imgFailed ? (
              <img
                key={artwork.id}
                src={artwork.src}
                alt={artwork.title}
                referrerPolicy="no-referrer"
                onLoad={() => setIsLoaded(true)}
                onError={() => setImgFailed(true)}
                className={`w-full h-full ${fitClass} ${brightnessClass} transition-opacity duration-1000 ${
                  isLoaded ? 'opacity-100' : 'opacity-0'
                } ${display.kenBurns ? 'animate-ken-burns' : ''}`}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#1C1916] via-[#13110F] to-[#0B0A09] p-8 text-center">
                <div className="w-16 h-16 rounded-2xl border border-[#F4EFE6]/15 bg-[#F4EFE6]/5 flex items-center justify-center text-[#C89B63]">
                  <ImageIcon className="w-7 h-7" />
                </div>
                <div className="max-w-md">
                  <p className="font-serif text-2xl text-[#F4EFE6]">{artwork.title}</p>
                  <p className="mt-1.5 text-sm text-[#A39B8F]">
                    Không thể tải nguồn ảnh này. Vui lòng kiểm tra liên kết web hoặc chọn tác phẩm khác trong thư viện.
                  </p>
                </div>
              </div>
            )}

            {/* Subtle warm gallery light glaze (paintings only so water stays crystal clear) */}
            {!isWaterScene && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-[#E59B43] mix-blend-soft-light transition-opacity duration-300 ${warmthClass}`}
              />
            )}

            {/* Woven linen canvas projection texture (only for paintings) */}
            {display.canvasTexture && !isWaterScene && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 canvas-linen-texture"
              />
            )}

            {/* Subtle museum edge vignette for depth (paintings only) */}
            {display.gallerySpotlight && !isWaterScene && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(10,9,8,0.42)_100%)]"
              />
            )}

            {/* Artistic Clock Overlay */}
            <ClockOverlay config={clock} hasFrame={hasFrame} />
          </div>
        </div>
      </div>

      {/* Progressive Sleep Fade-Out Dimmer */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-30 bg-black transition-opacity duration-1000 ${fadeOverlayClass}`}
      />
    </div>
  );
};
