import React, { useState } from 'react';
import { Moon, Power, TimerOff } from 'lucide-react';
import { SleepTimerState } from '../../types';
import { PWAInstallButton } from '../PWAInstallButton';

interface TimerTabProps {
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

const PRESET_MINUTES = [15, 30, 45, 60, 90, 120];

function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const p = (n: number) => (n < 10 ? `0${n}` : String(n));
  return hrs > 0 ? `${p(hrs)}:${p(mins)}:${p(secs)}` : `${p(mins)}:${p(secs)}`;
}

export const TimerTab: React.FC<TimerTabProps> = ({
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
  const [customMinutes, setCustomMinutes] = useState('25');
  const [targetTime, setTargetTime] = useState('23:00');

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = parseInt(customMinutes, 10);
    if (Number.isFinite(mins) && mins >= 1 && mins <= 720) {
      onStartMinutes(mins);
    }
  };

  const handleTimeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (targetTime) {
      onStartUntilTime(targetTime);
    }
  };

  return (
    <div className="space-y-6">
      {/* Active Countdown Card */}
      {timer.active ? (
        <div className="rounded-2xl bg-[#0C0B0A] border border-[#C89B63]/40 p-5 text-center space-y-3">
          <p className="text-xs text-[#A39B8F]">Tự động tắt máy chiếu sau</p>
          <p className="font-mono text-4xl font-medium text-[#F4EFE6] tabular-nums tracking-tight">
            {formatCountdown(timer.remainingSeconds)}
          </p>
          <button
            type="button"
            onClick={onCancelTimer}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#F4EFE6]/15 px-4 py-2 text-xs font-medium text-[#F4EFE6] hover:bg-[#F4EFE6]/10 transition-colors cursor-pointer"
          >
            <TimerOff className="w-4 h-4 text-[#C89B63]" />
            Hủy hẹn giờ tắt
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0C0B0A] border border-[#F4EFE6]/10 p-4 flex items-center gap-3">
          <Moon className="w-5 h-5 text-[#C89B63] shrink-0" />
          <p className="text-xs text-[#D6CFC4] leading-relaxed">
            Hẹn giờ tự động giảm sáng, tắt nhạc và chuyển màn hình về màu đen tuyệt đối để bảo vệ bóng đèn máy chiếu khi bạn ngủ.
          </p>
        </div>
      )}

      {/* Quick Presets */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-[#F4EFE6]">Hẹn giờ nhanh</p>
        <div className="grid grid-cols-3 gap-2">
          {PRESET_MINUTES.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => onStartMinutes(mins)}
              className="min-h-[44px] rounded-xl bg-[#0C0B0A] border border-[#F4EFE6]/12 hover:border-[#C89B63] text-xs font-medium text-[#F4EFE6] transition-colors whitespace-nowrap cursor-pointer tabular-nums"
            >
              {mins} phút
            </button>
          ))}
        </div>
      </div>

      {/* Custom Minutes & Specific Clock Time */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-4">
        <form onSubmit={handleCustomSubmit} className="space-y-2">
          <label htmlFor="custom-min" className="block text-xs text-[#A39B8F]">
            Hoặc nhập số phút tùy chỉnh
          </label>
          <div className="flex gap-2">
            <input
              id="custom-min"
              type="number"
              min={1}
              max={720}
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#0C0B0A] border border-[#F4EFE6]/14 px-3.5 text-sm font-mono tabular-nums text-[#F4EFE6] focus:border-[#C89B63] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-[#26221D] border border-[#F4EFE6]/12 text-xs font-semibold text-[#F4EFE6] hover:bg-[#332E28] transition-colors whitespace-nowrap cursor-pointer"
            >
              Bắt đầu
            </button>
          </div>
        </form>

        <form onSubmit={handleTimeSubmit} className="space-y-2">
          <label htmlFor="target-time" className="block text-xs text-[#A39B8F]">
            Hoặc tắt vào giờ cụ thể
          </label>
          <div className="flex gap-2">
            <input
              id="target-time"
              type="time"
              value={targetTime}
              onChange={(e) => setTargetTime(e.target.value)}
              className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#0C0B0A] border border-[#F4EFE6]/14 px-3.5 text-sm font-mono tabular-nums text-[#F4EFE6] focus:border-[#C89B63] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-[#26221D] border border-[#F4EFE6]/12 text-xs font-semibold text-[#F4EFE6] hover:bg-[#332E28] transition-colors whitespace-nowrap cursor-pointer"
            >
              Đặt giờ
            </button>
          </div>
        </form>
      </div>

      {/* Sleep Behavior Toggles */}
      <div className="border-t border-[#F4EFE6]/10 pt-2 divide-y divide-[#F4EFE6]/8">
        <button
          type="button"
          onClick={onToggleFade}
          role="switch"
          aria-checked={timer.fadeAudioAndVideo}
          className="w-full min-h-[56px] flex items-center justify-between gap-4 py-3 text-left cursor-pointer"
        >
          <div>
            <p className="text-sm font-medium text-[#F4EFE6]">Tắt êm trong 30 giây cuối</p>
            <p className="text-xs text-[#A39B8F] mt-0.5">
              Giảm dần độ sáng tranh và nhỏ dần âm lượng nhạc
            </p>
          </div>
          <span
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              timer.fadeAudioAndVideo ? 'bg-[#C89B63]' : 'bg-[#2C2824]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-[#F4EFE6] transition-transform ${
                timer.fadeAudioAndVideo ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleKeepAwake}
          role="switch"
          aria-checked={keepAwake}
          className="w-full min-h-[56px] flex items-center justify-between gap-4 py-3 text-left cursor-pointer"
        >
          <div>
            <p className="text-sm font-medium text-[#F4EFE6]">Giữ màn hình luôn sáng</p>
            <p className="text-xs text-[#A39B8F] mt-0.5">
              {wakeLockSupported
                ? 'Ngăn thiết bị Android tự khóa màn hình khi đang chiếu'
                : 'Trình duyệt hiện tại tự quản lý khóa màn hình'}
            </p>
          </div>
          <span
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              keepAwake ? 'bg-[#C89B63]' : 'bg-[#2C2824]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-[#F4EFE6] transition-transform ${
                keepAwake ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Immediate Sleep Blackout Button */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
        <button
          type="button"
          onClick={onBlackoutNow}
          className="w-full min-h-[48px] rounded-xl bg-[#1E1B18] border border-[#F4EFE6]/14 hover:bg-[#2A2622] text-sm font-medium text-[#F4EFE6] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Power className="w-4 h-4 text-[#C89B63]" />
          <span>Tắt màn hình nghỉ ngay</span>
        </button>

        {/* Android PWA Install Card */}
        <div className="pt-2 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-[#A39B8F]">Cài đặt trên Android / Máy chiếu</p>
            <PWAInstallButton />
          </div>
          <p className="text-[11px] text-[#787066] leading-relaxed">
            Phím tắt điều khiển từ xa: ← / → đổi tranh · A chuyển Tranh/Hồ cá · Space phát nhạc · F toàn màn hình · C bật/tắt đồng hồ · M mở bảng điều khiển.
          </p>
        </div>
      </div>
    </div>
  );
};
