import React from 'react';
import { DisplayConfig, FitMode, FrameStyle } from '../../types';

interface DisplayTabProps {
  display: DisplayConfig;
  onChange: (patch: Partial<DisplayConfig>) => void;
}

const FRAME_OPTIONS: { id: FrameStyle; label: string; previewClass: string }[] = [
  { id: 'none', label: 'Tràn viền', previewClass: 'border-0 bg-[#2C2824]' },
  {
    id: 'oak',
    label: 'Gỗ sồi ấm',
    previewClass: 'border-[5px] border-[#7E5D3B] bg-[#ECE6DA] p-1',
  },
  {
    id: 'obsidian',
    label: 'Đen bảo tàng',
    previewClass: 'border-[5px] border-[#1D1B1A] bg-[#F3F0EA] p-1',
  },
  {
    id: 'brass',
    label: 'Đồng cổ điển',
    previewClass: 'border-[4px] border-[#B58C52] bg-[#1E1C19] p-1',
  },
  {
    id: 'shadowbox',
    label: 'Viền nổi',
    previewClass: 'border border-[#F4EFE6]/30 bg-[#0C0B0A] p-1',
  },
];

const SLIDESHOW_OPTIONS = [
  { value: 0, label: 'Tắt' },
  { value: 1, label: '1 phút' },
  { value: 5, label: '5 phút' },
  { value: 15, label: '15 phút' },
  { value: 30, label: '30 phút' },
];

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, description, checked, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    role="switch"
    aria-checked={checked}
    className="w-full min-h-[56px] flex items-center justify-between gap-4 py-3 text-left cursor-pointer"
  >
    <div>
      <p className="text-sm font-medium text-[#F4EFE6]">{label}</p>
      <p className="text-xs text-[#A39B8F] mt-0.5">{description}</p>
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-[#C89B63]' : 'bg-[#2C2824]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-[#F4EFE6] transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const DisplayTab: React.FC<DisplayTabProps> = ({ display, onChange }) => {
  return (
    <div className="space-y-6">
      {/* Frame Style Picker */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-[#F4EFE6]">Kiểu khung tranh treo tường</p>
        <div className="grid grid-cols-3 gap-2.5">
          {FRAME_OPTIONS.map((opt) => {
            const active = display.frame === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ frame: opt.id })}
                className={`min-h-[82px] rounded-xl p-2.5 flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#25211C] ring-1 ring-[#C89B63] text-[#F4EFE6]'
                    : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#A39B8F] hover:text-[#F4EFE6]'
                }`}
              >
                <div className={`w-12 h-8 rounded-[2px] flex items-center justify-center ${opt.previewClass}`}>
                  <div className="w-full h-full bg-gradient-to-br from-[#6C7768] to-[#3B423A]" />
                </div>
                <span className="text-xs font-medium whitespace-nowrap">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fit Mode */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
        <p className="text-sm font-medium text-[#F4EFE6]">Tỷ lệ khung hình</p>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: 'cover', label: 'Phủ kín khung tranh' },
              { id: 'contain', label: 'Giữ nguyên toàn ảnh' },
            ] as { id: FitMode; label: string }[]
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onChange({ fitMode: mode.id })}
              className={`min-h-[44px] rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                display.fitMode === mode.id
                  ? 'bg-[#C89B63] text-[#0C0B0A] font-semibold'
                  : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#D6CFC4] hover:text-[#F4EFE6]'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Brightness & Warmth Sliders */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="brightness-slider" className="font-medium text-[#F4EFE6]">
              Độ sáng máy chiếu
            </label>
            <span className="font-mono text-xs text-[#C89B63] tabular-nums">
              {display.brightness}%
            </span>
          </div>
          <input
            id="brightness-slider"
            type="range"
            min={35}
            max={120}
            step={5}
            value={display.brightness}
            onChange={(e) => onChange({ brightness: Number(e.target.value) })}
            className="gallery-slider"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="warmth-slider" className="font-medium text-[#F4EFE6]">
              Độ ấm ánh sáng đèn rọi
            </label>
            <span className="font-mono text-xs text-[#C89B63] tabular-nums">
              {display.warmth}%
            </span>
          </div>
          <input
            id="warmth-slider"
            type="range"
            min={0}
            max={100}
            step={10}
            value={display.warmth}
            onChange={(e) => onChange({ warmth: Number(e.target.value) })}
            className="gallery-slider"
          />
        </div>
      </div>

      {/* Surface & Motion Toggles */}
      <div className="border-t border-[#F4EFE6]/10 pt-2 divide-y divide-[#F4EFE6]/8">
        <ToggleRow
          label="Vân vải toan tự nhiên"
          description="Tạo bề mặt sợi lanh nhẹ như tranh sơn dầu thật"
          checked={display.canvasTexture}
          onToggle={() => onChange({ canvasTexture: !display.canvasTexture })}
        />
        <ToggleRow
          label="Ánh đèn rọi bảo tàng"
          description="Hiệu ứng nguồn sáng dịu từ trần xuống khung tranh"
          checked={display.gallerySpotlight}
          onToggle={() => onChange({ gallerySpotlight: !display.gallerySpotlight })}
        />
        <ToggleRow
          label="Chuyển động chậm (Ken Burns)"
          description="Thu phóng cực nhẹ giúp bức tranh sống động"
          checked={display.kenBurns}
          onToggle={() => onChange({ kenBurns: !display.kenBurns })}
        />
      </div>

      {/* Slideshow Interval */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
        <p className="text-sm font-medium text-[#F4EFE6]">Tự động chuyển tranh</p>
        <div className="grid grid-cols-5 gap-1.5">
          {SLIDESHOW_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ slideshowMinutes: opt.value })}
              className={`min-h-[44px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                display.slideshowMinutes === opt.value
                  ? 'bg-[#C89B63] text-[#0C0B0A] font-semibold'
                  : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#D6CFC4] hover:text-[#F4EFE6]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
