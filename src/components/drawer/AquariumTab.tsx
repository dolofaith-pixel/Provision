import React, { useEffect, useState } from 'react';
import { Check, Fish, Hand, Sparkles, Volume2, Waves } from 'lucide-react';
import {
  AquariumConfig,
  AquariumTapMode,
  AquaticPlantStyle,
  CoralTypeId,
  CurrentDirection,
  DogConfig,
  FishDensity,
  FishSpeciesId,
  KoiPondConfig,
  ProjectionMode,
  WaterThemeId,
} from '../../types';
import { KoiTabPanel } from './KoiTabPanel';
import { DogControlCard } from './DogControlCard';

interface AquariumTabProps {
  projectionMode: ProjectionMode;
  aquarium: AquariumConfig;
  koi: KoiPondConfig;
  dog: DogConfig;
  dogCatchCount: number;
  onSetProjectionMode: (mode: ProjectionMode) => void;
  onChange: (patch: Partial<AquariumConfig>) => void;
  onKoiChange: (patch: Partial<KoiPondConfig>) => void;
  onDogChange: (patch: Partial<DogConfig>) => void;
  onTriggerDog: (mode: 'scare' | 'eat') => void;
  onFeedFish: () => void;
  onPlayReefAudio: () => void;
  onPlayZenAudio: () => void;
}

const WATER_THEME_OPTIONS: {
  id: WaterThemeId;
  label: string;
  swatchClass: string;
}[] = [
  {
    id: 'deep-reef',
    label: 'Rạn biển sâu',
    swatchClass: 'bg-gradient-to-b from-[#0E4A73] to-[#041326]',
  },
  {
    id: 'lagoon',
    label: 'Vịnh san hô',
    swatchClass: 'bg-gradient-to-b from-[#1E8CAE] to-[#08304C]',
  },
  {
    id: 'twilight',
    label: 'Hoàng hôn biển',
    swatchClass: 'bg-gradient-to-b from-[#3A5F78] to-[#0D182A]',
  },
  {
    id: 'bioluminescent',
    label: 'Phát quang đêm',
    swatchClass: 'bg-gradient-to-b from-[#092C44] to-[#030A14]',
  },
];

const FISH_SPECIES_OPTIONS: {
  id: FishSpeciesId;
  name: string;
  note: string;
  swatchClass: string;
}[] = [
  {
    id: 'clownfish',
    name: 'Cá hề',
    note: 'Cam sọc trắng',
    swatchClass: 'bg-gradient-to-r from-[#F06322] via-[#FAF6F0] to-[#F06322]',
  },
  {
    id: 'blue-tang',
    name: 'Cá đuôi gai xanh',
    note: 'Xanh lam đuôi vàng',
    swatchClass: 'bg-gradient-to-r from-[#195CD6] via-[#0F1B33] to-[#FAD337]',
  },
  {
    id: 'yellow-tang',
    name: 'Cá bắp nẻ vàng',
    note: 'Vàng rực rỡ',
    swatchClass: 'bg-gradient-to-r from-[#FFF078] to-[#DFA018]',
  },
  {
    id: 'moorish-idol',
    name: 'Cá thần tượng',
    note: 'Vây dài sọc đen vàng',
    swatchClass: 'bg-gradient-to-r from-[#141519] via-[#F7F3EA] to-[#F0C445]',
  },
  {
    id: 'emperor-angel',
    name: 'Cá thiên thần hoàng đế',
    note: 'Sọc lam ánh vàng vương giả',
    swatchClass: 'bg-gradient-to-r from-[#183898] via-[#2B7CF6] to-[#F6C844]',
  },
  {
    id: 'copperband',
    name: 'Cá bướm vằn đồng',
    note: 'Mỏ dài vằn đồng ánh ngọc',
    swatchClass: 'bg-gradient-to-r from-[#F6F2EA] via-[#E38B32] to-[#F6F2EA]',
  },
  {
    id: 'anthias',
    name: 'Đàn cá hồng rạn',
    note: 'Bơi theo đàn nhỏ',
    swatchClass: 'bg-gradient-to-r from-[#FF9466] to-[#E64D79]',
  },
  {
    id: 'manta',
    name: 'Cá đuối biển',
    note: 'Lướt chậm tầng sâu',
    swatchClass: 'bg-gradient-to-r from-[#21415E] to-[#5E8BB2]',
  },
];

const CORAL_OPTIONS: { id: CoralTypeId; label: string; note: string }[] = [
  { id: 'staghorn', label: 'San hô sừng hươu', note: 'Nhánh san hô hồng đỏ' },
  { id: 'brain', label: 'San hô não & đá', note: 'Khối tròn vân uốn lượn' },
  { id: 'seafan', label: 'San hô quạt biển', note: 'Nhánh quạt đung đưa' },
  { id: 'anemone', label: 'Hải quỳ phát sáng', note: 'Xúc tu mềm theo dòng' },
];

const PLANT_OPTIONS: { id: AquaticPlantStyle; label: string }[] = [
  { id: 'mixed', label: 'Tảo & Cỏ biển' },
  { id: 'kelp', label: 'Rừng tảo bẹ' },
  { id: 'seagrass', label: 'Cỏ biển' },
  { id: 'none', label: 'Không thủy sinh' },
];

const DIRECTION_OPTIONS: { id: CurrentDirection; label: string }[] = [
  { id: 'gentle-swirl', label: 'Sóng nhẹ qua lại' },
  { id: 'right', label: 'Chảy sang phải' },
  { id: 'left', label: 'Chảy sang trái' },
];

const DENSITY_OPTIONS: { id: FishDensity; label: string }[] = [
  { id: 'calm', label: 'Thư thái' },
  { id: 'balanced', label: 'Cân bằng' },
  { id: 'lively', label: 'Nhộn nhịp' },
];

const TAP_MODE_OPTIONS: { id: AquariumTapMode; label: string; hint: string }[] = [
  {
    id: 'smart',
    label: 'Thông minh',
    hint: 'Chạm vào cá để chọc cá chạy · Chạm vào nước để thả thức ăn tại chỗ',
  },
  {
    id: 'feed',
    label: 'Thả mồi',
    hint: 'Chạm bất kỳ vị trí nào trên hồ để thả hạt thức ăn cho cá bơi tới ăn',
  },
  {
    id: 'poke',
    label: 'Chọc cá',
    hint: 'Chạm lên mặt kính tạo gợn sóng và làm cá giật mình bơi né',
  },
  {
    id: 'dog',
    label: 'Gọi cún',
    hint: 'Chạm bất kỳ vị trí nào trên hồ để cún Phốc Sóc lặn xuống bơi dọa hoặc ăn cá',
  },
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
    className="w-full min-h-[54px] flex items-center justify-between gap-4 py-2.5 text-left cursor-pointer"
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

export const AquariumTab: React.FC<AquariumTabProps> = ({
  projectionMode,
  aquarium,
  koi,
  dog,
  dogCatchCount,
  onSetProjectionMode,
  onChange,
  onKoiChange,
  onDogChange,
  onTriggerDog,
  onFeedFish,
  onPlayReefAudio,
  onPlayZenAudio,
}) => {
  const [subView, setSubView] = useState<'aquarium' | 'koi'>(() =>
    projectionMode === 'koi' ? 'koi' : 'aquarium'
  );

  useEffect(() => {
    if (projectionMode === 'koi' || projectionMode === 'aquarium') {
      setSubView(projectionMode);
    }
  }, [projectionMode]);

  const isAquariumActive = projectionMode === 'aquarium';
  const isKoiActive = projectionMode === 'koi';
  const isWaterActive = isAquariumActive || isKoiActive;

  const toggleSpecies = (id: FishSpeciesId) => {
    const exists = aquarium.species.includes(id);
    const next = exists
      ? aquarium.species.filter((s) => s !== id)
      : [...aquarium.species, id];
    onChange({ species: next });
    if (!isAquariumActive) onSetProjectionMode('aquarium');
  };

  const toggleCoral = (id: CoralTypeId) => {
    const exists = aquarium.corals.includes(id);
    const next = exists
      ? aquarium.corals.filter((c) => c !== id)
      : [...aquarium.corals, id];
    onChange({ corals: next });
    if (!isAquariumActive) onSetProjectionMode('aquarium');
  };

  return (
    <div className="space-y-6">
      {/* Top 2-Mode Water Scene Selector: 3D Marine Aquarium vs 3D Zen Koi Pond */}
      <div className="rounded-2xl bg-[#0C0B0A] border border-[#F4EFE6]/12 p-3 space-y-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSubView('aquarium');
              onSetProjectionMode('aquarium');
            }}
            className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'aquarium' && isAquariumActive
                ? 'bg-[#C89B63] text-[#0C0B0A]'
                : subView === 'aquarium'
                  ? 'bg-[#26221D] text-[#F4EFE6] ring-1 ring-[#C89B63]/60'
                  : 'bg-[#1A1714] text-[#D6CFC4] hover:text-[#F4EFE6]'
            }`}
          >
            Hồ cá thủy sinh 3D
          </button>
          <button
            type="button"
            onClick={() => {
              setSubView('koi');
              onSetProjectionMode('koi');
            }}
            className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'koi' && isKoiActive
                ? 'bg-[#C89B63] text-[#0C0B0A]'
                : subView === 'koi'
                  ? 'bg-[#26221D] text-[#F4EFE6] ring-1 ring-[#C89B63]/60'
                  : 'bg-[#1A1714] text-[#D6CFC4] hover:text-[#F4EFE6]'
            }`}
          >
            Hồ cá Koi 3D
          </button>
        </div>

        {isWaterActive && (
          <button
            type="button"
            onClick={() => onSetProjectionMode('art')}
            className="w-full min-h-[40px] rounded-xl bg-[#1A1714] border border-[#F4EFE6]/10 hover:border-[#F4EFE6]/25 text-xs font-medium text-[#D6CFC4] hover:text-[#F4EFE6] transition-colors cursor-pointer"
          >
            Chuyển về tranh treo tường
          </button>
        )}
      </div>

      {subView === 'koi' ? (
        <KoiTabPanel
          koi={koi}
          dog={dog}
          dogCatchCount={dogCatchCount}
          isKoiActive={isKoiActive}
          onActivateKoi={() => onSetProjectionMode('koi')}
          onChange={onKoiChange}
          onDogChange={onDogChange}
          onTriggerDog={onTriggerDog}
          onFeedKoi={onFeedFish}
          onPlayZenAudio={onPlayZenAudio}
        />
      ) : (
        <>
          {/* Pomeranian Dog Dip Controls */}
          <DogControlCard
            dog={dog}
            catchCount={dogCatchCount}
            onDogChange={onDogChange}
            onTriggerDog={(mode) => {
              if (!isAquariumActive) onSetProjectionMode('aquarium');
              onTriggerDog(mode);
            }}
          />

          {/* Quick Actions + Tap Mode */}
          <div className="rounded-2xl bg-[#0C0B0A] border border-[#F4EFE6]/12 p-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!isAquariumActive) onSetProjectionMode('aquarium');
                  onFeedFish();
                }}
                className="min-h-[44px] rounded-xl bg-[#C89B63] text-[#0C0B0A] hover:bg-[#D5AA74] text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Thả thức ăn cho cá</span>
              </button>
              <button
                type="button"
                onClick={onPlayReefAudio}
                className="min-h-[44px] rounded-xl bg-[#1A1714] border border-[#F4EFE6]/12 hover:border-[#C89B63]/60 text-xs font-medium text-[#F4EFE6] flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-[#C89B63] shrink-0" />
                <span>Âm thanh đáy biển</span>
              </button>
            </div>

            {/* Screen Tap Interaction Mode */}
            <div className="pt-2 border-t border-[#F4EFE6]/8 space-y-2">
              <p className="text-xs font-medium text-[#F4EFE6] flex items-center gap-1.5">
                <Hand className="w-3.5 h-3.5 text-[#C89B63] shrink-0" />
                <span>Chạm màn hình tương tác</span>
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {TAP_MODE_OPTIONS.map((opt) => {
                  const active = (aquarium.tapMode ?? 'smart') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onChange({ tapMode: opt.id });
                        if (!isAquariumActive) onSetProjectionMode('aquarium');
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
                {TAP_MODE_OPTIONS.find((o) => o.id === (aquarium.tapMode ?? 'smart'))?.hint}
              </p>
            </div>
          </div>

      {/* Water Lighting Theme */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-[#F4EFE6]">Ánh sáng &amp; màu nước biển</p>
        <div className="grid grid-cols-2 gap-2.5">
          {WATER_THEME_OPTIONS.map((opt) => {
            const active = aquarium.waterTheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({ waterTheme: opt.id });
                  if (!isAquariumActive) onSetProjectionMode('aquarium');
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
      </div>

      {/* Fish Species Multi-Selector */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-[#F4EFE6] flex items-center gap-2">
            <Fish className="w-4 h-4 text-[#C89B63]" />
            <span>Chọn mẫu cá biển</span>
          </p>
          <span className="text-xs text-[#A39B8F] tabular-nums">
            {aquarium.species.length} loài đang bơi
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {FISH_SPECIES_OPTIONS.map((sp) => {
            const active = aquarium.species.includes(sp.id);
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => toggleSpecies(sp.id)}
                className={`min-h-[60px] rounded-xl p-3 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-[#25211C] ring-1 ring-[#C89B63] text-[#F4EFE6]'
                    : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#A39B8F] hover:text-[#F4EFE6]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className={`h-2.5 w-9 rounded-full ${sp.swatchClass}`} />
                  {active && <Check className="w-3.5 h-3.5 text-[#C89B63] shrink-0" />}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#F4EFE6] leading-tight">{sp.name}</p>
                  <p className="text-[11px] text-[#A39B8F] mt-0.5">{sp.note}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Fish Density */}
        <div className="pt-2 space-y-2">
          <p className="text-xs text-[#A39B8F]">Mật độ đàn cá</p>
          <div className="grid grid-cols-3 gap-2">
            {DENSITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({ fishDensity: opt.id });
                  if (!isAquariumActive) onSetProjectionMode('aquarium');
                }}
                className={`min-h-[42px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  aquarium.fishDensity === opt.id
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

      {/* Corals Multi-Selector */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-[#F4EFE6]">Rạn san hô</p>
          <span className="text-xs text-[#A39B8F] tabular-nums">
            {aquarium.corals.length}/4 loại
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {CORAL_OPTIONS.map((coral) => {
            const active = aquarium.corals.includes(coral.id);
            return (
              <button
                key={coral.id}
                type="button"
                onClick={() => toggleCoral(coral.id)}
                className={`min-h-[56px] rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                  active
                    ? 'bg-[#25211C] ring-1 ring-[#C89B63] text-[#F4EFE6]'
                    : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#A39B8F] hover:text-[#F4EFE6]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4EFE6] truncate">{coral.label}</p>
                  <p className="text-[11px] text-[#A39B8F] mt-0.5 truncate">{coral.note}</p>
                </div>
                {active && <Check className="w-3.5 h-3.5 text-[#C89B63] shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Aquatic Plants */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-3">
        <p className="text-sm font-medium text-[#F4EFE6]">Thủy sinh &amp; tảo biển</p>
        <div className="grid grid-cols-2 gap-2">
          {PLANT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onChange({ plantStyle: opt.id });
                if (!isAquariumActive) onSetProjectionMode('aquarium');
              }}
              className={`min-h-[44px] rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                aquarium.plantStyle === opt.id
                  ? 'bg-[#C89B63] text-[#0C0B0A] font-semibold'
                  : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#D6CFC4] hover:text-[#F4EFE6]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Water Current Movement */}
      <div className="border-t border-[#F4EFE6]/10 pt-5 space-y-4">
        <div className="flex items-center justify-between text-sm">
          <label
            htmlFor="current-speed-slider"
            className="font-medium text-[#F4EFE6] flex items-center gap-2"
          >
            <Waves className="w-4 h-4 text-[#C89B63]" />
            <span>Chuyển động dòng nước</span>
          </label>
          <span className="font-mono text-xs text-[#C89B63] tabular-nums">
            {aquarium.currentSpeed}%
          </span>
        </div>
        <input
          id="current-speed-slider"
          type="range"
          min={0}
          max={100}
          step={5}
          value={aquarium.currentSpeed}
          onChange={(e) => {
            onChange({ currentSpeed: Number(e.target.value) });
            if (!isAquariumActive) onSetProjectionMode('aquarium');
          }}
          className="gallery-slider"
        />

        <div className="space-y-2">
          <p className="text-xs text-[#A39B8F]">Hướng dòng chảy</p>
          <div className="grid grid-cols-3 gap-1.5">
            {DIRECTION_OPTIONS.map((dir) => (
              <button
                key={dir.id}
                type="button"
                onClick={() => {
                  onChange({ currentDirection: dir.id });
                  if (!isAquariumActive) onSetProjectionMode('aquarium');
                }}
                className={`min-h-[42px] rounded-xl px-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  aquarium.currentDirection === dir.id
                    ? 'bg-[#C89B63] text-[#0C0B0A] font-semibold'
                    : 'bg-[#0C0B0A] border border-[#F4EFE6]/10 text-[#D6CFC4] hover:text-[#F4EFE6]'
                }`}
              >
                {dir.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#F4EFE6]/8 pt-1">
          <SwitchRow
            label="Bọt khí oxy nổi lên"
            description="Các chuỗi bọt khí nhẹ từ khe rạn san hô"
            checked={aquarium.bubbles}
            onToggle={() => onChange({ bubbles: !aquarium.bubbles })}
          />
          <SwitchRow
            label="Tia nắng xuyên mặt nước"
            description="Ánh sáng gợn sóng lung linh chiếu xuống đáy cát"
            checked={aquarium.caustics}
            onToggle={() => onChange({ caustics: !aquarium.caustics })}
          />
        </div>
      </div>
        </>
      )}
    </div>
  );
};
