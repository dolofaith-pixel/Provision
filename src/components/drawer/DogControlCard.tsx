import React from 'react';
import { Sparkles, Volume2, Zap } from 'lucide-react';
import { DogActionMode, DogConfig } from '../../types';
import { POMERANIAN_CURIOUS_URL } from '../../dog3d/pomeranianDip';

interface DogControlCardProps {
  dog: DogConfig;
  catchCount: number;
  onDogChange: (patch: Partial<DogConfig>) => void;
  onTriggerDog: (mode: 'scare' | 'eat') => void;
}

const DOG_MODE_OPTIONS: { id: DogActionMode; label: string }[] = [
  { id: 'scare', label: 'Dọa cá' },
  { id: 'eat', label: 'Đớp ăn cá' },
  { id: 'mixed', label: 'Xen kẽ' },
];

export const DogControlCard: React.FC<DogControlCardProps> = ({
  dog,
  catchCount,
  onDogChange,
  onTriggerDog,
}) => {
  return (
    <div className="rounded-2xl bg-[#0C0B0A] border border-[#C89B63]/28 p-4 space-y-3.5">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#C89B63]/45 bg-[#1B1815] shrink-0">
          <img
            src={POMERANIAN_CURIOUS_URL}
            alt="Cún Phốc Sóc bơi dưới nước trong hồ cá"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center scale-110"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[#F4EFE6] truncate">
              Cún Phốc Sóc lặn bơi
            </p>
            {catchCount > 0 && (
              <span className="text-[11px] font-mono text-[#C89B63] tabular-nums whitespace-nowrap shrink-0">
                Đã đớp {catchCount} cá
              </span>
            )}
          </div>
          <p className="text-xs text-[#A39B8F] mt-0.5 leading-snug">
            Lặn bơi dưới nước đuổi dọa đàn cá hoặc đớp ăn cá ngay trong hồ
          </p>
        </div>
      </div>

      {/* Instant Trigger Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            if (!dog.enabled) onDogChange({ enabled: true });
            onTriggerDog('scare');
          }}
          className="min-h-[44px] rounded-xl bg-[#C89B63] text-[#0C0B0A] hover:bg-[#D5AA74] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Zap className="w-4 h-4 shrink-0" />
          <span>Bơi dọa cá</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!dog.enabled) onDogChange({ enabled: true });
            onTriggerDog('eat');
          }}
          className="min-h-[44px] rounded-xl bg-[#25211C] border border-[#C89B63]/45 hover:bg-[#2F2A24] text-xs font-semibold text-[#F4EFE6] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[#C89B63] shrink-0" />
          <span>Bơi ăn cá</span>
        </button>
      </div>

      {/* Default Auto Behavior Selector */}
      <div className="space-y-2 pt-1">
        <p className="text-xs text-[#A39B8F]">Kiểu nghịch khi tự ghé / chạm gọi cún</p>
        <div className="grid grid-cols-3 gap-1.5">
          {DOG_MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onDogChange({ enabled: true, actionMode: opt.id })}
              className={`min-h-[40px] rounded-xl px-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                dog.actionMode === opt.id
                  ? 'bg-[#C89B63] text-[#0C0B0A] font-semibold'
                  : 'bg-[#1A1714] border border-[#F4EFE6]/10 text-[#D6CFC4] hover:text-[#F4EFE6]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Auto-Visit & Splash Sound Toggles */}
      <div className="divide-y divide-[#F4EFE6]/8 pt-1">
        <button
          type="button"
          role="switch"
          aria-checked={dog.enabled && dog.autoVisit}
          onClick={() =>
            onDogChange({
              enabled: true,
              autoVisit: !(dog.enabled && dog.autoVisit),
            })
          }
          className="w-full min-h-[48px] flex items-center justify-between gap-3 py-2 text-left cursor-pointer"
        >
          <div>
            <p className="text-xs font-medium text-[#F4EFE6]">Cún tự lặn xuống bơi định kỳ</p>
            <p className="text-[11px] text-[#A39B8F] mt-0.5">
              Cứ mỗi ~{dog.visitIntervalSec} giây cún tự lặn bơi vào hồ đuổi nghịch đàn cá
            </p>
          </div>
          <span
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              dog.enabled && dog.autoVisit ? 'bg-[#C89B63]' : 'bg-[#2C2824]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-[#F4EFE6] transition-transform ${
                dog.enabled && dog.autoVisit ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={dog.soundEffects}
          onClick={() => onDogChange({ soundEffects: !dog.soundEffects })}
          className="w-full min-h-[46px] flex items-center justify-between gap-3 py-2 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Volume2 className="w-3.5 h-3.5 text-[#C89B63] shrink-0" />
            <p className="text-xs font-medium text-[#F4EFE6]">
              Tiếng nước bắn &amp; tiếng cún gâu nhỏ
            </p>
          </div>
          <span
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              dog.soundEffects ? 'bg-[#C89B63]' : 'bg-[#2C2824]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-[#F4EFE6] transition-transform ${
                dog.soundEffects ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
        </button>
      </div>
    </div>
  );
};
