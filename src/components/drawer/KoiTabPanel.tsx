import React from 'react';
import { Check, Fish, Flower2, Hand, Sparkles, Volume2 } from 'lucide-react';
import {
  AquariumTapMode,
  DogConfig,
  FishDensity,
  KoiFlowerStyle,
  KoiPondConfig,
  KoiPondThemeId,
  KoiVarietyId,
} from '../../types';
import { DogControlCard } from './DogControlCard';

interface KoiTabPanelProps {
  koi: KoiPondConfig;
  dog: DogConfig;
  dogCatchCount: number;
  isKoiActive: boolean;
  onActivateKoi: () => void;
  onChange: (patch: Partial<KoiPondConfig>) => void;
  onDogChange: (patch: Partial<DogConfig>) => void;
  onTriggerDog: (mode: 'scare' | 'eat') => void;
  onFeedKoi: () => void;
  onPlayZenAudio: () => void;
}

const FLOWER_OPTIONS: {
  id: KoiFlowerStyle;
  label: string;
  note: string;
  swatchClass: string;
}[] = [
  {
    id: 'mixed',
    label: 'Sen trắng & hồng',
    note: 'Hoa súng trắng nhụy vàng & sen hồng',
    swatchClass: 'bg-gradient-to-r from-[#FFFFFF] via-[#FFD34D] to-[#F7A2C4]',
  },
  {
    id: 'white-lotus',
    label: 'Hoa súng trắng',
    note: 'Cánh trắng nhụy vàng thanh tao',
    swatchClass: 'bg-gradient-to-r from-[#F4F2FA] via-[#FFFFFF] to-[#FFCA28]',
  },
  {
    id: 'pink-lotus',
    label: 'Hoa sen hồng',
    note: 'Sen hồng phớt đậm chất Á Đông',
    swatchClass: 'bg-gradient-to-r from-[#F48FB1] via-[#FBC4D8] to-[#FFD54F]',
  },
  {
    id: 'gold-lotus',
    label: 'Hoa súng vàng',
    note: 'Sắc vàng kem ấm áp rực rỡ',
    swatchClass: 'bg-gradient-to-r from-[#F5C542] via-[#FFF0B3] to-[#F59E18]',
  },
  {
    id: 'sakura',
    label: 'Hoa anh đào',
    note: 'Cánh hoa anh đào thả trôi mặt hồ',
    swatchClass: 'bg-gradient-to-r from-[#FFB7D0] via-[#FFE0EB] to-[#F06292]',
  },
  {
    id: 'pads-only',
    label: 'Chỉ lá sen xanh',
    note: 'Tối giản lá sen xanh mướt tự nhiên',
    swatchClass: 'bg-gradient-to-r from-[#3A8C2A] via-[#6DC044] to-[#A2DC5A]',
  },
];

const KOI_VARIETY_OPTIONS: {
  id: KoiVarietyId;
  name: string;
  note: string;
  swatchClass: string;
}[] = [
  {
    id: 'kohaku',
    name: 'Koi Kohaku',
    note: 'Trắng sứ điểm khoang đỏ son',
    swatchClass: 'bg-gradient-to-r from-[#FFFFFF] via-[#E83A14] to-[#FFFFFF]',
  },
  {
    id: 'yamabuki',
    name: 'Koi Yamabuki',
    note: 'Vàng kim rực rỡ ánh vảy',
    swatchClass: 'bg-gradient-to-r from-[#E69A12] via-[#FFE13D] to-[#D9880C]',
  },
  {
    id: 'sanke',
    name: 'Koi Sanke tam sắc',
    note: 'Trắng · đỏ · khoang mực đen',
    swatchClass: 'bg-gradient-to-r from-[#FFFFFF] via-[#E63914] to-[#14161D]',
  },
  {
    id: 'tancho',
    name: 'Koi Tancho',
    note: 'Trắng bạch ngọc chấm đỏ đỉnh đầu',
    swatchClass: 'bg-gradient-to-r from-[#F5F8FA] via-[#D9210D] to-[#F5F8FA]',
  },
  {
    id: 'benigoi',
    name: 'Koi Benigoi đỏ',
    note: 'Sắc cam đỏ thẫm nổi bật',
    swatchClass: 'bg-gradient-to-r from-[#C82E0A] via-[#FF6818] to-[#B8280A]',
  },
  {
    id: 'platinum',
    name: 'Koi Bạch kim',
    note: 'Trắng ánh bạc thanh khiết',
    swatchClass: 'bg-gradient-to-r from-[#C6D2DC] via-[#FFFFFF] to-[#C6D2DC]',
  },
];

const POND_THEME_OPTIONS: {
  id: KoiPondThemeId;
  label: string;
  swatchClass: string;
}[] = [
  {
    id: 'zen-slate',
    label: 'Đá đen gương',
    swatchClass: 'bg-gradient-to-b from-[#4A595E] to-[#1F2628]',
  },
  {
    id: 'emerald-garden',
    label: 'Ngọc bích thiền',
    swatchClass: 'bg-gradient-to-b from-[#2F6E57] to-[#10261F]',
  },
  {
    id: 'moonlight',
    label: 'Ánh trăng đêm',
    swatchClass: 'bg-gradient-to-b from-[#284E7D] to-[#0A1424]',
  },
  {
    id: 'autumn-amber',
    label: 'Hổ phách thu',
    swatchClass: 'bg-gradient-to-b from-[#6E533A] to-[#261D15]',
  },
];

const TAP_MODE_OPTIONS: { id: AquariumTapMode; label: string; hint: string }[] = [
  {
    id: 'smart',
    label: 'Thông minh',
    hint: 'Chạm vào cá Koi để chọc cá bơi nhanh · Chạm mặt nước để thả thức ăn tại chỗ',
  },
  {
    id: 'feed',
    label: 'Thả mồi',
    hint: 'Chạm bất kỳ vị trí nào trên mặt hồ để rắc thức ăn cho đàn cá Koi bơi lại ăn',
  },
  {
    id: 'poke',
    label: 'Chọc cá',
    hint: 'Chạm mặt hồ tạo vòng gợn sóng và làm đàn cá Koi giật mình lượn né',
  },
  {
    id: 'dog',
    label: 'Gọi cún',
    hint: 'Chạm bất kỳ vị trí nào trên mặt hồ để cún Phốc Sóc lặn xuống bơi dọa hoặc ăn cá tại chỗ',
  },
];

const DENSITY_OPTIONS: { id: FishDensity; label: string }[] = [
  { id: 'calm', label: 'Thư thái' },
  { id: 'balanced', label: 'Cân bằng' },
  { id: 'lively', label: 'Nhộn nhịp' },
];

const FLOWER_DENSITY_OPTIONS: { id: KoiPondConfig['flowerDensity']; label: string }[] = [
  { id: 'minimal', label: 'Thoáng đãng' },
  { id: 'balanced', label: 'Hài hòa' },
  { id: 'lush', label: 'Sum suê' },
];

const SwitchRow: React.FC<{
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
    className="w-full min-h-[52px] flex items-center justify-between gap-4 py-2 text-left cursor-pointer"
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

export const KoiTabPanel: React.FC<KoiTabPanelProps> = ({
  koi,
  dog,
  dogCatchCount,
  isKoiActive,
  onActivateKoi,
  onChange,
  onDogChange,
  onTriggerDog,
  onFeedKoi,
  onPlayZenAudio,
}) => {
  const toggleVariety = (id: KoiVarietyId) => {
    const exists = koi.varieties.includes(id);
    const next = exists
      ? koi.varieties.filter((v) => v !== id)
      : [...koi.varieties, id];
    onChange({ varieties: next });
    if (!isKoiActive) onActivateKoi();
  };

  return (
    <div className="space-y-6">
      {/* Pomeranian Dog Dip Controls */}
      <DogControlCard
        dog={dog}
        catchCount={dogCatchCount}
        onDogChange={onDogChange}
        onTriggerDog={(mode) => {
          if (!isKoiActive) onActivateKoi();
          onTriggerDog(mode);
        }}
      />

      {/* Quick Actions + Tap Mode */}
      <div className="rounded-2xl bg-[#0C0B0A] border border-[#F4EFE6]/12 p-4 space-y-3.5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              if (!isKoiActive) onActivateKoi();
              onFeedKoi();
            }}
            className="min-h-[44px] rounded-xl bg-[#C89B63] text-[#0C0B0A] hover:bg-[#D5AA74] text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Rắc thức ăn Koi</span>
          </button>
          <button
            type="button"
            onClick={onPlayZenAudio}
            className="min-h-[44px] rounded-xl bg-[#1A1714] border border-[#F4EFE6]/12 hover:border-[#C89B63]/60 text-xs font-medium text-[#F4EFE6] flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#C89B63] shrink-0" />
            <span>Nhạc thiền hồ Koi</span>
          </button>
        </div>

        <div className="pt-2 border-t border-[#F4EFE6]/8 space-y-2">
          <p className="text-xs font-medium text-[#F4EFE6] flex items-center gap-1.5">
            <Hand className="w-3.5 h-3.5 text-[#C89B63] shrink-0" />
            <span>Chạm màn hình tương tác</span>
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {TAP_MODE_OPTIONS.map((opt) => {
              const active = (koi.tapMode ?? 'smart') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChange({ tapMode: opt.id });
                    if (!isKoiActive) onActivateKoi();
                  }}
                  className={`min-h-[40px] rounded-xl px-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#C89B63] text-[#0C0B0A] font-semibold'
                      : 'bg-[#1A1714] border border-[#F4EFE6]/10 text-[#D6CFC4] hover:text-[#F4EFE6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#A39B8F] leading-relaxed">
            {TAP_MODE_OPTIONS.find((o) => o.id === (koi.tapMode ?? 'smart'))?.hint}
          </p>
        </div>
      </div>

      {/* Selectable Lotus / Water-Lily / Sakura Flowers */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-[#F4EFE6] flex items-center gap-2">
          <Flower2 className="w-4 h-4 text-[#C89B63]" />
          <span>Chọn hoa &amp; lá sen mặt hồ</span>
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {FLOWER_OPTIONS.map((fl) => {
            const active = koi.flowerStyle === fl.id;
            return (
              <button
                key={fl.id}
                type="button"
                onClick={() => {
                  onChange({ flowerStyle: fl.id });
                  if (!isKoiActive) onActivateKoi();
                }}
                className={`min-h-[60px] rounded-xl p-3 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-[#25211C] ring-1 ring-[#C89B63] text-[#F4EFE6]'
                    : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#A39B8F] hover:text-[#F4EFE6]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className={`h-2.5 w-9 rounded-full ${fl.swatchClass}`} />
                  {active && <Check className="w-3.5 h-3.5 text-[#C89B63] shrink-0" />}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#F4EFE6] leading-tight">{fl.label}</p>
                  <p className="text-[11px] text-[#A39B8F] mt-0.5 line-clamp-1">{fl.note}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Flower & Lotus Pad Density */}
        <div className="pt-1 space-y-2">
          <p className="text-xs text-[#A39B8F]">Mật độ hoa &amp; lá sen</p>
          <div className="grid grid-cols-3 gap-2">
            {FLOWER_DENSITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({ flowerDensity: opt.id });
                  if (!isKoiActive) onActivateKoi();
                }}
                className={`min-h-[42px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  koi.flowerDensity === opt.id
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

      {/* Koi Varieties Multi-Selector */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-[#F4EFE6] flex items-center gap-2">
            <Fish className="w-4 h-4 text-[#C89B63]" />
            <span>Chọn giống cá Koi Nhật</span>
          </p>
          <span className="text-xs text-[#A39B8F] tabular-nums">
            {koi.varieties.length} giống đang bơi
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {KOI_VARIETY_OPTIONS.map((v) => {
            const active = koi.varieties.includes(v.id);
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => toggleVariety(v.id)}
                className={`min-h-[60px] rounded-xl p-3 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-[#25211C] ring-1 ring-[#C89B63] text-[#F4EFE6]'
                    : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#A39B8F] hover:text-[#F4EFE6]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className={`h-2.5 w-9 rounded-full ${v.swatchClass}`} />
                  {active && <Check className="w-3.5 h-3.5 text-[#C89B63] shrink-0" />}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#F4EFE6] leading-tight">{v.name}</p>
                  <p className="text-[11px] text-[#A39B8F] mt-0.5 line-clamp-1">{v.note}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Koi Density */}
        <div className="pt-1 space-y-2">
          <p className="text-xs text-[#A39B8F]">Số lượng đàn cá Koi</p>
          <div className="grid grid-cols-3 gap-2">
            {DENSITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({ fishDensity: opt.id });
                  if (!isKoiActive) onActivateKoi();
                }}
                className={`min-h-[42px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  koi.fishDensity === opt.id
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

      {/* Pond Water Color & Atmosphere */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
        <p className="text-sm font-medium text-[#F4EFE6]">Màu nước &amp; cảnh quan hồ</p>
        <div className="grid grid-cols-2 gap-2.5">
          {POND_THEME_OPTIONS.map((opt) => {
            const active = koi.pondTheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({ pondTheme: opt.id });
                  if (!isKoiActive) onActivateKoi();
                }}
                className={`min-h-[52px] rounded-xl p-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#25211C] ring-1 ring-[#C89B63] text-[#F4EFE6]'
                    : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#D6CFC4] hover:text-[#F4EFE6]'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-lg border border-[#F4EFE6]/15 shrink-0 ${opt.swatchClass}`}
                />
                <span className="text-xs font-medium leading-tight">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-[#F4EFE6]/8 pt-1">
          <SwitchRow
            label="Gợn sóng mặt nước"
            description="Vòng sóng lăn tăn khi cá lượn sát mặt hồ và khi thả mồi"
            checked={koi.ripples}
            onToggle={() => onChange({ ripples: !koi.ripples })}
          />
          <SwitchRow
            label="Đá cuội tự nhiên ven hồ"
            description="Những viên đá cuội tròn xếp quanh viền hồ và dưới đáy"
            checked={koi.pebbles}
            onToggle={() => onChange({ pebbles: !koi.pebbles })}
          />
        </div>
      </div>
    </div>
  );
};
