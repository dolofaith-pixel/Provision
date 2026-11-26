import React from 'react';
import { ClockConfig, ClockPosition, ClockScale, ClockStyle } from '../../types';

interface ClockTabProps {
  clock: ClockConfig;
  onChange: (patch: Partial<ClockConfig>) => void;
}

const STYLE_OPTIONS: { id: ClockStyle; label: string; sample: string }[] = [
  { id: 'minimal', label: 'Cổ điển Serif', sample: '21:45' },
  { id: 'architectural', label: 'Hiện đại', sample: '21:45' },
  { id: 'analog', label: 'Đồng hồ kim', sample: 'Kim' },
];

const POSITION_OPTIONS: { id: ClockPosition; label: string }[] = [
  { id: 'top-left', label: 'Trên trái' },
  { id: 'top-right', label: 'Trên phải' },
  { id: 'center', label: 'Giữa tranh' },
  { id: 'bottom-left', label: 'Dưới trái' },
  { id: 'bottom-right', label: 'Dưới phải' },
];

const SCALE_OPTIONS: { id: ClockScale; label: string }[] = [
  { id: 'sm', label: 'Nhỏ' },
  { id: 'md', label: 'Vừa' },
  { id: 'lg', label: 'Lớn' },
];

const ClockSwitchRow: React.FC<{
  label: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, checked, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    role="switch"
    aria-checked={checked}
    className="w-full min-h-[48px] flex items-center justify-between gap-4 py-2.5 text-left cursor-pointer"
  >
    <span className="text-sm text-[#F4EFE6]">{label}</span>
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

export const ClockTab: React.FC<ClockTabProps> = ({ clock, onChange }) => {
  return (
    <div className="space-y-6">
      {/* Master Toggle */}
      <button
        type="button"
        onClick={() => onChange({ enabled: !clock.enabled })}
        role="switch"
        aria-checked={clock.enabled}
        className="w-full min-h-[56px] rounded-2xl bg-[#0C0B0A] border border-[#F4EFE6]/12 px-4 py-3 flex items-center justify-between gap-4 cursor-pointer"
      >
        <div className="text-left">
          <p className="text-sm font-medium text-[#F4EFE6]">Hiển thị đồng hồ trên tranh</p>
          <p className="text-xs text-[#A39B8F] mt-0.5">
            {clock.enabled ? 'Đang bật lớp đồng hồ nghệ thuật' : 'Đang ẩn đồng hồ'}
          </p>
        </div>
        <span
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
            clock.enabled ? 'bg-[#C89B63]' : 'bg-[#2C2824]'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-[#F4EFE6] transition-transform ${
              clock.enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </span>
      </button>

      {clock.enabled && (
        <>
          {/* Clock Style */}
          <div className="space-y-3">
            <p className="text-sm font-medium text-[#F4EFE6]">Kiểu đồng hồ</p>
            <div className="grid grid-cols-3 gap-2.5">
              {STYLE_OPTIONS.map((opt) => {
                const active = clock.style === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ style: opt.id })}
                    className={`min-h-[78px] rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#25211C] ring-1 ring-[#C89B63] text-[#F4EFE6]'
                        : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#A39B8F] hover:text-[#F4EFE6]'
                    }`}
                  >
                    <span
                      className={`text-lg leading-none ${
                        opt.id === 'minimal'
                          ? 'font-serif'
                          : opt.id === 'architectural'
                            ? 'font-sans font-light tracking-tight'
                            : 'font-serif italic'
                      }`}
                    >
                      {opt.sample}
                    </span>
                    <span className="text-xs whitespace-nowrap">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clock Position */}
          <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
            <p className="text-sm font-medium text-[#F4EFE6]">Vị trí đặt đồng hồ</p>
            <div className="grid grid-cols-3 gap-2">
              {POSITION_OPTIONS.map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => onChange({ position: pos.id })}
                  className={`min-h-[44px] rounded-xl px-2.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    clock.position === pos.id
                      ? 'bg-[#C89B63] text-[#0C0B0A] font-semibold'
                      : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#D6CFC4] hover:text-[#F4EFE6]'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>

          {/* Clock Scale */}
          <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
            <p className="text-sm font-medium text-[#F4EFE6]">Kích thước</p>
            <div className="grid grid-cols-3 gap-2">
              {SCALE_OPTIONS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onChange({ scale: sc.id })}
                  className={`min-h-[44px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    clock.scale === sc.id
                      ? 'bg-[#C89B63] text-[#0C0B0A] font-semibold'
                      : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#D6CFC4] hover:text-[#F4EFE6]'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          {/* Fine Options */}
          <div className="border-t border-[#F4EFE6]/10 pt-2 divide-y divide-[#F4EFE6]/8">
            {clock.style !== 'analog' && (
              <ClockSwitchRow
                label="Định dạng 24 giờ"
                checked={clock.use24Hour}
                onToggle={() => onChange({ use24Hour: !clock.use24Hour })}
              />
            )}
            <ClockSwitchRow
              label="Hiển thị thứ, ngày tháng"
              checked={clock.showDate}
              onToggle={() => onChange({ showDate: !clock.showDate })}
            />
            <ClockSwitchRow
              label={clock.style === 'analog' ? 'Hiển thị kim giây' : 'Hiển thị số giây'}
              checked={clock.showSeconds}
              onToggle={() => onChange({ showSeconds: !clock.showSeconds })}
            />
            <ClockSwitchRow
              label="Nền mờ nhẹ tăng độ dễ đọc"
              checked={clock.scrim}
              onToggle={() => onChange({ scrim: !clock.scrim })}
            />
          </div>
        </>
      )}
    </div>
  );
};
