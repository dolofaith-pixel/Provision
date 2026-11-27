import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  EyeOff,
  FastForward,
  Focus,
  Home,
  Keyboard,
  Loader2,
  Menu,
  Mic,
  MicOff,
  MousePointer2,
  Pause,
  Play,
  Power,
  Rewind,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ControlPadMode, ProjectorState, RemoteAction } from '../types';

interface RemotePadProps {
  state: ProjectorState;
  onAction: (action: RemoteAction, source?: 'button' | 'touchpad') => void;
  isListening: boolean;
  isProcessing?: boolean;
  audioLevel: number;
  interimTranscript: string;
  onToggleVoice: () => void;
  onOpenKeyboard: () => void;
}

export const RemotePad: React.FC<RemotePadProps> = ({
  state,
  onAction,
  isListening,
  isProcessing = false,
  audioLevel,
  interimTranscript,
  onToggleVoice,
  onOpenKeyboard,
}) => {
  const [padMode, setPadMode] = useState<ControlPadMode>('dpad');
  const touchOriginRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const vibrate = (ms = 12) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(ms);
    }
  };

  const trigger = (action: RemoteAction, source: 'button' | 'touchpad' = 'button') => {
    vibrate(action.type === 'POWER_TOGGLE' ? 22 : 12);
    onAction(action, source);
  };

  const handleTouchPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    touchOriginRef.current = { x: e.clientX, y: e.clientY, moved: false };
  };

  const handleTouchPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = touchOriginRef.current;
    if (!origin) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      origin.moved = true;
      origin.x = e.clientX;
      origin.y = e.clientY;
      onAction({ type: 'TOUCHPAD_MOVE', dx: dx * 0.45, dy: dy * 0.45 }, 'touchpad');
    }
  };

  const handleTouchPointerUp = () => {
    const origin = touchOriginRef.current;
    touchOriginRef.current = null;
    if (origin && !origin.moved) {
      trigger({ type: 'TOUCHPAD_CLICK' }, 'touchpad');
    }
  };

  return (
    <section
      aria-label="Bảng điều khiển máy chiếu"
      className="rounded-3xl bg-[#15171A] border border-white/[0.08] p-4 sm:p-5 flex flex-col gap-4"
    >
      {/* Top Hardware Action Strip: Power, Mute, Blank, Auto-Focus */}
      <div className="grid grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => trigger({ type: 'POWER_TOGGLE' })}
          aria-label={state.power ? 'Tắt nguồn máy chiếu' : 'Bật nguồn máy chiếu'}
          className={`min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-all cursor-pointer active:scale-[0.96] whitespace-nowrap ${
            state.power
              ? 'bg-[#EF4444]/16 text-[#FCA5A5] border border-[#EF4444]/35 hover:bg-[#EF4444]/24'
              : 'bg-[#F59E0B] text-[#0B0C0E] border border-[#F59E0B] font-semibold'
          }`}
        >
          <Power className="w-4 h-4 shrink-0" />
          <span>{state.power ? 'Tắt nguồn' : 'Bật nguồn'}</span>
        </button>

        <button
          type="button"
          onClick={() => trigger({ type: 'MUTE_TOGGLE' })}
          aria-label={state.muted ? 'Bật lại âm thanh' : 'Tắt tiếng'}
          className={`min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
            state.muted
              ? 'bg-[#EF4444]/14 text-[#FCA5A5] border border-[#EF4444]/30'
              : 'hardware-key text-[#D1D5DB] hover:text-white'
          }`}
        >
          {state.muted ? <VolumeX className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
          <span>{state.muted ? 'Đã tắt tiếng' : 'Tắt tiếng'}</span>
        </button>

        <button
          type="button"
          onClick={() => trigger({ type: 'BLANK_TOGGLE' })}
          aria-label="Tạm tắt màn hình chiếu"
          className={`min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
            state.blankScreen
              ? 'bg-[#F59E0B]/18 text-[#FCD34D] border border-[#F59E0B]/40'
              : 'hardware-key text-[#D1D5DB] hover:text-white'
          }`}
        >
          <EyeOff className="w-4 h-4 shrink-0" />
          <span>Che hình</span>
        </button>

        <button
          type="button"
          onClick={() => trigger({ type: 'AUTO_FOCUS' })}
          aria-label="Lấy nét tự động"
          className={`min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
            state.autoFocusing
              ? 'bg-[#F59E0B]/18 text-[#FCD34D] border border-[#F59E0B]/40'
              : 'hardware-key text-[#D1D5DB] hover:text-white'
          }`}
        >
          <Focus className="w-4 h-4 shrink-0" />
          <span>Lấy nét</span>
        </button>
      </div>

      {/* Mode Switch: D-Pad vs Touchpad vs Virtual Keyboard */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0D0E11] border border-white/[0.06]">
        <button
          type="button"
          onClick={() => {
            vibrate(8);
            setPadMode('dpad');
          }}
          className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            padMode === 'dpad'
              ? 'bg-[#22252C] text-[#F3F4F6] shadow-sm'
              : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
          }`}
        >
          Phím 4 chiều
        </button>
        <button
          type="button"
          onClick={() => {
            vibrate(8);
            setPadMode('touchpad');
          }}
          className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
            padMode === 'touchpad'
              ? 'bg-[#22252C] text-[#F3F4F6] shadow-sm'
              : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
          }`}
        >
          <MousePointer2 className="w-3.5 h-3.5 shrink-0" />
          <span>Bàn rê</span>
        </button>
        <button
          type="button"
          onClick={() => {
            vibrate(8);
            onOpenKeyboard();
          }}
          className="min-h-[40px] rounded-lg text-xs font-medium text-[#FCD34D] hover:bg-[#22252C] transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
        >
          <Keyboard className="w-3.5 h-3.5 shrink-0" />
          <span>Bàn phím</span>
        </button>
      </div>

      {/* Central Navigation Pad: Tactile Circular D-Pad OR Gesture Trackpad */}
      {padMode === 'dpad' ? (
        <div className="flex items-center justify-center py-1">
          <div className="relative w-[224px] h-[224px] rounded-full hardware-well p-2.5 flex items-center justify-center select-none">
            {/* Up */}
            <button
              type="button"
              onClick={() => trigger({ type: 'NAV_DIR', direction: 'up' })}
              aria-label="Điều hướng lên"
              className="absolute top-2.5 left-1/2 -translate-x-1/2 w-16 h-12 rounded-t-2xl rounded-b-lg hardware-key flex items-center justify-center text-[#E5E7EB] hover:text-white cursor-pointer"
            >
              <ChevronUp className="w-6 h-6" />
            </button>
            {/* Down */}
            <button
              type="button"
              onClick={() => trigger({ type: 'NAV_DIR', direction: 'down' })}
              aria-label="Điều hướng xuống"
              className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-16 h-12 rounded-b-2xl rounded-t-lg hardware-key flex items-center justify-center text-[#E5E7EB] hover:text-white cursor-pointer"
            >
              <ChevronDown className="w-6 h-6" />
            </button>
            {/* Left */}
            <button
              type="button"
              onClick={() => trigger({ type: 'NAV_DIR', direction: 'left' })}
              aria-label="Điều hướng sang trái"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-12 h-16 rounded-l-2xl rounded-r-lg hardware-key flex items-center justify-center text-[#E5E7EB] hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            {/* Right */}
            <button
              type="button"
              onClick={() => trigger({ type: 'NAV_DIR', direction: 'right' })}
              aria-label="Điều hướng sang phải"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-12 h-16 rounded-r-2xl rounded-l-lg hardware-key flex items-center justify-center text-[#E5E7EB] hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>

            {/* Center OK Button */}
            <button
              type="button"
              onClick={() => trigger({ type: 'NAV_OK' })}
              aria-label="Xác nhận OK"
              className="w-[82px] h-[82px] rounded-full bg-[#242830] border border-[#F59E0B]/40 text-sm font-semibold tracking-wide text-[#F3F4F6] shadow-[0_6px_18px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-[#F59E0B] active:scale-95 transition-all cursor-pointer flex items-center justify-center"
            >
              OK
            </button>
          </div>
        </div>
      ) : (
        <div
          role="application"
          aria-label="Bàn rê cảm ứng di chuyển con trỏ máy chiếu"
          onPointerDown={handleTouchPointerDown}
          onPointerMove={handleTouchPointerMove}
          onPointerUp={handleTouchPointerUp}
          className="relative h-[224px] rounded-2xl hardware-well touch-none select-none overflow-hidden flex flex-col items-center justify-center cursor-crosshair"
        >
          <div
            className="absolute inset-0 opacity-25 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(rgba(243,244,246,0.22) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />
          <MousePointer2 className="w-6 h-6 text-[#9CA3AF] mb-2 pointer-events-none" />
          <p className="text-xs font-medium text-[#D1D5DB] pointer-events-none">
            Vuốt để di chuyển con trỏ · Chạm để chọn
          </p>
          <p className="text-[11px] font-mono text-[#9CA3AF] tabular-nums mt-1 pointer-events-none">
            X {Math.round(state.cursorX)}% · Y {Math.round(state.cursorY)}%
          </p>
        </div>
      )}

      {/* System Navigation Row: Back / Home / Menu */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => trigger({ type: 'NAV_BACK' })}
          className="min-h-[48px] rounded-2xl hardware-key flex items-center justify-center gap-2 text-xs font-medium text-[#E5E7EB] hover:text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Quay lại</span>
        </button>
        <button
          type="button"
          onClick={() => trigger({ type: 'NAV_HOME' })}
          className="min-h-[48px] rounded-2xl hardware-key flex items-center justify-center gap-2 text-xs font-medium text-[#E5E7EB] hover:text-white cursor-pointer whitespace-nowrap"
        >
          <Home className="w-4 h-4 shrink-0" />
          <span>Trang chủ</span>
        </button>
        <button
          type="button"
          onClick={() => trigger({ type: 'NAV_MENU' })}
          className={`min-h-[48px] rounded-2xl flex items-center justify-center gap-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
            state.menuOpen
              ? 'bg-[#F59E0B]/18 text-[#FCD34D] border border-[#F59E0B]/40'
              : 'hardware-key text-[#E5E7EB] hover:text-white'
          }`}
        >
          <Menu className="w-4 h-4 shrink-0" />
          <span>Menu</span>
        </button>
      </div>

      {/* Volume Rocker + Media Center + Brightness Rocker */}
      <div className="grid grid-cols-3 gap-2.5 items-stretch">
        {/* Volume Rocker */}
        <div className="rounded-2xl hardware-well p-1.5 flex flex-col justify-between gap-1">
          <button
            type="button"
            onClick={() => trigger({ type: 'VOLUME_STEP', delta: 5 })}
            aria-label="Tăng âm lượng"
            className="min-h-[44px] rounded-xl hardware-key text-base font-semibold text-[#F3F4F6] cursor-pointer flex items-center justify-center"
          >
            +
          </button>
          <div className="py-1 text-center">
            <div className="text-[10px] text-[#9CA3AF]">Âm lượng</div>
            <div className="text-xs font-mono font-semibold text-[#F3F4F6] tabular-nums">
              {state.muted ? 'Tắt' : `${state.volume}%`}
            </div>
          </div>
          <button
            type="button"
            onClick={() => trigger({ type: 'VOLUME_STEP', delta: -5 })}
            aria-label="Giảm âm lượng"
            className="min-h-[44px] rounded-xl hardware-key text-base font-semibold text-[#F3F4F6] cursor-pointer flex items-center justify-center"
          >
            −
          </button>
        </div>

        {/* Media Transport Column */}
        <div className="flex flex-col justify-between gap-2">
          <button
            type="button"
            onClick={() => trigger({ type: 'MEDIA_PLAY_PAUSE' })}
            aria-label={state.mediaPlaying ? 'Tạm dừng' : 'Phát tiếp'}
            className="flex-1 min-h-[60px] rounded-2xl hardware-key flex flex-col items-center justify-center gap-1 text-xs font-medium text-[#F3F4F6] cursor-pointer"
          >
            {state.mediaPlaying ? (
              <>
                <Pause className="w-5 h-5 text-[#F59E0B]" />
                <span>Tạm dừng</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 text-[#F59E0B] ml-0.5" />
                <span>Phát tiếp</span>
              </>
            )}
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => trigger({ type: 'MEDIA_SEEK', direction: 'backward' })}
              aria-label="Tua lùi 10 giây"
              className="min-h-[48px] rounded-xl hardware-key flex items-center justify-center text-[#D1D5DB] hover:text-white cursor-pointer"
            >
              <Rewind className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => trigger({ type: 'MEDIA_SEEK', direction: 'forward' })}
              aria-label="Tua tới 10 giây"
              className="min-h-[48px] rounded-xl hardware-key flex items-center justify-center text-[#D1D5DB] hover:text-white cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Brightness Rocker */}
        <div className="rounded-2xl hardware-well p-1.5 flex flex-col justify-between gap-1">
          <button
            type="button"
            onClick={() => trigger({ type: 'BRIGHTNESS_STEP', delta: 5 })}
            aria-label="Tăng độ sáng"
            className="min-h-[44px] rounded-xl hardware-key text-base font-semibold text-[#F3F4F6] cursor-pointer flex items-center justify-center"
          >
            +
          </button>
          <div className="py-1 text-center">
            <div className="text-[10px] text-[#9CA3AF] flex items-center justify-center gap-1">
              <Sun className="w-3 h-3 text-[#F59E0B]" />
              <span>Độ sáng</span>
            </div>
            <div className="text-xs font-mono font-semibold text-[#F3F4F6] tabular-nums">
              {state.brightness}%
            </div>
          </div>
          <button
            type="button"
            onClick={() => trigger({ type: 'BRIGHTNESS_STEP', delta: -5 })}
            aria-label="Giảm độ sáng"
            className="min-h-[44px] rounded-xl hardware-key text-base font-semibold text-[#F3F4F6] cursor-pointer flex items-center justify-center"
          >
            −
          </button>
        </div>
      </div>

      {/* Ergonomic Thumb-Zone Primary Vietnamese Voice Trigger */}
      <button
        type="button"
        onClick={onToggleVoice}
        disabled={isProcessing}
        aria-pressed={isListening}
        className={`min-h-[58px] w-full rounded-2xl px-4 py-3 flex items-center justify-between gap-3 transition-all cursor-pointer active:scale-[0.98] disabled:opacity-80 ${
          isListening
            ? 'bg-[#F59E0B] text-[#0B0C0E] shadow-[0_8px_28px_rgba(245,158,11,0.34)]'
            : isProcessing
              ? 'bg-[#242830] text-[#FCD34D] border border-[#F59E0B]/50'
              : 'bg-[#1D2026] text-[#F3F4F6] border border-[#F59E0B]/35 hover:border-[#F59E0B]/70'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isListening ? 'bg-[#0B0C0E]/15 text-[#0B0C0E]' : 'bg-[#F59E0B]/15 text-[#F59E0B]'
            }`}
          >
            {isProcessing ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isListening ? (
              <Mic className="w-5 h-5" />
            ) : (
              <MicOff className="w-5 h-5" />
            )}
          </span>
          <div className="text-left min-w-0">
            <div className="text-sm font-semibold truncate">
              {isProcessing
                ? 'Đang nhận diện tiếng Việt...'
                : isListening
                  ? 'Đang nghe · Nói xong tự nhận (chạm để dừng)'
                  : 'Ra lệnh giọng nói tiếng Việt'}
            </div>
            <div
              className={`text-xs truncate ${
                isListening ? 'text-[#0B0C0E]/80 font-medium' : 'text-[#9CA3AF]'
              }`}
            >
              {isProcessing
                ? 'Đang chuyển âm thanh sang câu lệnh máy chiếu'
                : isListening
                  ? interimTranscript || 'Thử nói: "Tăng âm lượng", "Mở YouTube"...'
                  : 'Chạm để nói lệnh điều khiển máy chiếu'}
            </div>
          </div>
        </div>

        {/* Live Voice Waveform Bars */}
        <div className="flex items-center gap-1 h-7 shrink-0" aria-hidden="true">
          {[0.45, 0.85, 1, 0.7, 0.5].map((weight, idx) => {
            const activeHeight = isListening
              ? Math.max(24, Math.min(100, Math.round((0.25 + audioLevel * 0.95) * weight * 100)))
              : 24;
            return (
              <span
                key={idx}
                className={`w-1 rounded-full transition-all duration-100 ${
                  isListening ? 'bg-[#0B0C0E]' : 'bg-[#F59E0B]/60'
                }`}
                style={{ height: `${activeHeight}%` }}
              />
            );
          })}
        </div>
      </button>
    </section>
  );
};
