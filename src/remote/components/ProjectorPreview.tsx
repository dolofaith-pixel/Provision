import React, { useEffect, useState } from 'react';
import {
  Airplay,
  Cable,
  Film,
  Globe,
  Images,
  Pause,
  Play,
  Search,
  Snowflake,
  Tv,
  Usb,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  APP_LABELS,
  INPUT_LABELS,
  ORIENTATION_LABELS,
  PICTURE_MODE_LABELS,
} from '../projectorReducer';
import { ProjectorState, SmartAppId } from '../types';

const CINEMA_IMG = '/src/assets/images/cinema_movie_frame_1795691073719.jpg';
const NATURE_IMG = '/src/assets/images/projector_nature_4k_1795691074826.jpg';

interface ProjectorPreviewProps {
  state: ProjectorState;
  deviceName: string;
  connectionLabel: string;
  compact?: boolean;
}

const HOME_TILES: { id: SmartAppId; name: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'youtube', name: 'YouTube', subtitle: 'Video 4K', icon: Play },
  { id: 'netflix', name: 'Netflix', subtitle: 'Phim rạp', icon: Film },
  { id: 'fptplay', name: 'FPT Play', subtitle: 'Giải trí Việt', icon: Tv },
  { id: 'kplus', name: 'K+ TV', subtitle: 'Thể thao trực tiếp', icon: Tv },
  { id: 'browser', name: 'Trình duyệt', subtitle: 'Web & Tin tức', icon: Globe },
  { id: 'gallery', name: 'Thư viện 4K', subtitle: 'Ảnh trình chiếu', icon: Images },
];

function formatTimerRemaining(endsAt: number | null, nowMs: number): string | null {
  if (!endsAt) return null;
  const sec = Math.max(0, Math.ceil((endsAt - nowMs) / 1000));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const ProjectorPreview: React.FC<ProjectorPreviewProps> = ({
  state,
  deviceName,
  connectionLabel,
  compact = false,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [imgError, setImgError] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const showOsd = Boolean(state.lastOsdMessage && nowMs - state.lastOsdTimestamp < 3400);
  const timerLabel = formatTimerRemaining(state.sleepTimerEndsAt, nowMs);

  // Compute realistic optical transform & CSS filter
  const focusBlurPx = Math.abs(state.focus - 50) * 0.16;
  const brightnessFactor = (state.brightness / 100) * (state.ecoMode ? 0.84 : 1);
  const contrastFactor = 0.55 + (state.contrast / 100) * 0.7;

  const modeToneFilter: Record<ProjectorState['pictureMode'], string> = {
    cinema: 'saturate(1.06) sepia(0.06)',
    bright: 'saturate(1.12)',
    sport: 'saturate(1.24)',
    presentation: 'saturate(0.95)',
    night: 'sepia(0.16) saturate(0.88)',
  };

  const scaleFactor = state.zoom / 100;
  const flipX = state.orientation === 'rear-desk' || state.orientation === 'rear-ceiling' ? -1 : 1;
  const flipY = state.orientation === 'front-ceiling' || state.orientation === 'rear-ceiling' ? -1 : 1;

  const projectionTransform = `perspective(950px) rotateX(${state.keystoneV * 0.55}deg) rotateY(${state.keystoneH * 0.55}deg) scale(${scaleFactor * flipX}, ${scaleFactor * flipY})`;

  const activePhotoSrc =
    state.activeApp === 'gallery' || state.input === 'usb' || state.pictureMode === 'presentation'
      ? NATURE_IMG
      : CINEMA_IMG;

  return (
    <section
      aria-label="Màn chiếu mô phỏng trực tiếp"
      className="rounded-3xl bg-[#15171A] border border-white/[0.08] p-4 sm:p-5 flex flex-col gap-3.5"
    >
      {/* Clean Unboxed Header Metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#F3F4F6] truncate">{deviceName}</h2>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#9CA3AF] mt-0.5">
            <span>{connectionLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{state.power ? 'Đèn đang bật' : 'Chế độ chờ'}</span>
            <span aria-hidden="true">·</span>
            <span>{state.activeApp ? APP_LABELS[state.activeApp] : INPUT_LABELS[state.input]}</span>
            <span aria-hidden="true">·</span>
            <span>{PICTURE_MODE_LABELS[state.pictureMode]}</span>
          </div>
        </div>
        {timerLabel && (
          <span className="text-xs font-mono text-[#F59E0B] tabular-nums whitespace-nowrap">
            Tắt sau {timerLabel}
          </span>
        )}
      </div>

      {/* Projected Wall Stage (16:9 Cinema Frame) */}
      <div
        className={`relative w-full overflow-hidden rounded-2xl bg-[#07080A] border border-white/[0.06] ${
          compact ? 'aspect-[16/9]' : 'aspect-[16/9]'
        }`}
      >
        {/* Subtle ambient wall light spill when projector is ON */}
        {state.power && !state.blankScreen && (
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-500"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(245,158,11,0.10) 0%, rgba(11,12,14,0.92) 82%)',
              opacity: brightnessFactor,
            }}
          />
        )}

        {/* Optical Projection Canvas */}
        <div
          className="relative w-full h-full flex items-center justify-center transition-transform duration-200 ease-out"
          style={{
            transform: projectionTransform,
            filter: state.power
              ? `brightness(${brightnessFactor.toFixed(2)}) contrast(${contrastFactor.toFixed(2)}) blur(${focusBlurPx.toFixed(2)}px) ${modeToneFilter[state.pictureMode]}`
              : 'none',
          }}
        >
          {!state.power ? (
            <div className="flex flex-col items-center justify-center text-center px-6">
              <div className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center mb-3 text-[#6B7280]">
                <Tv className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-[#9CA3AF]">Máy chiếu đang tắt</p>
              <p className="text-xs text-[#6B7280] mt-1">
                Nhấn nút Bật nguồn hoặc nói &ldquo;Bật máy chiếu&rdquo;
              </p>
            </div>
          ) : state.warmingUp ? (
            <div className="flex flex-col items-center justify-center text-center px-6">
              <div className="w-10 h-10 rounded-full border-2 border-[#F59E0B]/30 border-t-[#F59E0B] animate-spin mb-3" />
              <p className="text-sm font-medium text-[#F3F4F6]">Đang khởi động bóng đèn chiếu...</p>
              <p className="text-xs text-[#9CA3AF] mt-1">Cân bằng quang học & đồng bộ Bluetooth</p>
            </div>
          ) : state.blankScreen ? (
            <div className="w-full h-full bg-black flex flex-col items-center justify-center text-center px-4">
              <p className="text-xs font-medium text-[#6B7280]">
                Đã tạm che tia chiếu (Blank Screen)
              </p>
            </div>
          ) : state.input === 'home' && !state.activeApp ? (
            /* Android TV / Smart Projector Home Grid */
            <div className="w-full h-full bg-[#111318] p-4 sm:p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span className="font-semibold text-[#F3F4F6]">Màn hình chính · Smart OS</span>
                <span className="font-mono tabular-nums">
                  {new Date(nowMs).toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 my-auto py-2">
                {HOME_TILES.map((tile, idx) => {
                  const Icon = tile.icon;
                  const focused = state.focusedTileIndex === idx;
                  return (
                    <div
                      key={tile.id}
                      className={`rounded-xl p-2.5 sm:p-3 transition-all ${
                        focused
                          ? 'bg-[#F59E0B] text-[#0B0C0E] scale-[1.03] shadow-lg'
                          : 'bg-[#1B1E25] text-[#E5E7EB] border border-white/[0.06]'
                      }`}
                    >
                      <Icon className="w-4 h-4 mb-1.5" />
                      <div className="text-xs font-semibold truncate">{tile.name}</div>
                      <div
                        className={`text-[10px] truncate ${
                          focused ? 'text-[#0B0C0E]/75' : 'text-[#9CA3AF]'
                        }`}
                      >
                        {tile.subtitle}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="text-[11px] text-[#9CA3AF]">
                Dùng phím 4 chiều + OK hoặc nói &ldquo;Mở YouTube&rdquo;
              </div>
            </div>
          ) : (
            /* Active Video / HDMI / Wireless / App Projection */
            <div className="relative w-full h-full bg-[#0C0E12] overflow-hidden">
              {!imgError[activePhotoSrc] ? (
                <img
                  src={activePhotoSrc}
                  alt="Khung hình đang chiếu trên tường"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError((prev) => ({ ...prev, [activePhotoSrc]: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#1C212B] via-[#12151C] to-[#0B0D12] flex items-center justify-center">
                  <Film className="w-10 h-10 text-[#6B7280]" />
                </div>
              )}

              {/* Measured bottom scrim for clear projection HUD */}
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />

              <div className="absolute bottom-3 inset-x-3.5 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                    {state.input === 'wireless' ? (
                      <Airplay className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                    ) : state.input === 'usb' ? (
                      <Usb className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                    ) : (
                      <Cable className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                    )}
                    <span className="truncate">
                      {state.activeApp
                        ? `${APP_LABELS[state.activeApp]} · 4K HDR`
                        : `${INPUT_LABELS[state.input]} · 3840×2160 60Hz`}
                    </span>
                  </div>
                  <div className="text-[11px] text-white/75 mt-0.5 truncate">
                    {state.mediaPlaying ? 'Đang trình chiếu' : 'Đang tạm dừng'} ·{' '}
                    {ORIENTATION_LABELS[state.orientation]}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono text-white/90 tabular-nums shrink-0">
                  {state.mediaPlaying ? (
                    <Play className="w-3.5 h-3.5 text-[#F59E0B]" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 text-white/70" />
                  )}
                  <span>
                    {state.muted ? (
                      <VolumeX className="w-3.5 h-3.5 inline text-[#EF4444]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 inline text-white/80 mr-1" />
                    )}
                    {state.muted ? 'Tắt' : `${state.volume}%`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Projector On-Screen Menu Overlay */}
          {state.power && state.menuOpen && !state.blankScreen && (
            <div className="absolute top-3 left-3 w-52 rounded-xl bg-[#0B0C0E]/92 border border-white/15 p-3 text-xs text-[#F3F4F6] shadow-xl">
              <div className="font-semibold mb-2 text-[#F59E0B]">Menu Máy Chiếu</div>
              <div className="space-y-1.5 text-[11px] text-[#D1D5DB]">
                <div className="flex justify-between">
                  <span>Độ sáng</span>
                  <span className="font-mono tabular-nums">{state.brightness}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Tương phản</span>
                  <span className="font-mono tabular-nums">{state.contrast}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Thu phóng</span>
                  <span className="font-mono tabular-nums">{state.zoom}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Keystone</span>
                  <span className="font-mono tabular-nums">
                    {state.keystoneV}° / {state.keystoneH}°
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Đèn Eco</span>
                  <span>{state.ecoMode ? 'Bật' : 'Tắt'}</span>
                </div>
              </div>
            </div>
          )}

          {/* Auto-Focus Calibration Reticle */}
          {state.power && state.autoFocusing && (
            <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center pointer-events-none">
              <div className="w-24 h-24 rounded-xl border-2 border-[#F59E0B] flex items-center justify-center relative">
                <div className="w-6 h-6 border border-[#F59E0B]/80 rounded-full" />
              </div>
              <span className="text-xs font-medium text-[#FCD34D] mt-2.5">
                Đang cân chỉnh lấy nét quang học...
              </span>
            </div>
          )}

          {/* Live On-Screen Projector Keyboard Input / Search Bar */}
          {state.power && state.keyboardActiveOnScreen && !state.blankScreen && !state.warmingUp && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[84%] max-w-md rounded-2xl bg-[#0B0C0E]/92 border border-[#F59E0B]/50 px-3.5 py-2.5 shadow-2xl pointer-events-none">
              <div className="flex items-center gap-2.5">
                <Search className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-medium text-[#F3F4F6] truncate">
                    {state.typedText ? (
                      <>
                        {state.typedText}
                        <span className="inline-block w-0.5 h-3.5 bg-[#F59E0B] align-middle ml-0.5 animate-pulse" />
                      </>
                    ) : state.lastSubmittedQuery ? (
                      <span>Kết quả cho: &ldquo;{state.lastSubmittedQuery}&rdquo;</span>
                    ) : (
                      <span className="text-[#9CA3AF]">Đang chờ nhập từ điện thoại...</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Freeze Frame Indicator */}
          {state.power && state.frozen && !state.blankScreen && (
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#0B0C0E]/85 border border-white/15 text-[11px] font-medium text-[#FCD34D] flex items-center gap-1.5">
              <Snowflake className="w-3.5 h-3.5" />
              <span>Đóng băng hình</span>
            </div>
          )}

          {/* Touchpad Virtual Pointer */}
          {state.power && !state.blankScreen && !state.warmingUp && (
            <div
              className="absolute w-3.5 h-3.5 -ml-1.5 -mt-1.5 rounded-full border-2 border-white bg-[#F59E0B]/80 shadow pointer-events-none transition-all duration-75"
              style={{ left: `${state.cursorX}%`, top: `${state.cursorY}%` }}
            />
          )}
        </div>

        {/* Live OSD Feedback Toast */}
        {showOsd && state.lastOsdMessage && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 max-w-[90%] px-3.5 py-1.5 rounded-xl bg-[#0B0C0E]/92 border border-[#F59E0B]/40 text-xs font-medium text-[#F3F4F6] shadow-lg truncate pointer-events-none">
            {state.lastOsdMessage}
          </div>
        )}
      </div>

      {/* Compact Optical Readout Row (Tabular Numerals, Unboxed) */}
      <div className="grid grid-cols-4 gap-2 pt-1 border-t border-white/[0.06] text-center">
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Âm lượng</div>
          <div className="text-xs font-mono font-semibold text-[#F3F4F6] tabular-nums mt-0.5">
            {state.muted ? 'Tắt' : `${state.volume}%`}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Độ sáng</div>
          <div className="text-xs font-mono font-semibold text-[#F3F4F6] tabular-nums mt-0.5">
            {state.brightness}%
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Thu phóng</div>
          <div className="text-xs font-mono font-semibold text-[#F3F4F6] tabular-nums mt-0.5">
            {state.zoom}%
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Keystone</div>
          <div className="text-xs font-mono font-semibold text-[#F3F4F6] tabular-nums mt-0.5">
            {state.keystoneV}°/{state.keystoneH}°
          </div>
        </div>
      </div>
    </section>
  );
};
