import React from 'react';
import {
  Airplay,
  Cable,
  Clapperboard,
  Film,
  Globe,
  Home,
  Images,
  Moon,
  Play,
  Presentation,
  Timer,
  Tv,
  Usb,
} from 'lucide-react';
import { APP_LABELS, INPUT_LABELS } from '../projectorReducer';
import { InputSource, ProjectorState, RemoteAction, SmartAppId } from '../types';

interface SourcesAppsPanelProps {
  state: ProjectorState;
  onAction: (action: RemoteAction, source?: 'button' | 'macro') => void;
}

const INPUTS: { id: InputSource; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'hdmi1', subtitle: '4K 60Hz · ARC', icon: Cable },
  { id: 'hdmi2', subtitle: 'Console / Laptop', icon: Cable },
  { id: 'usbc', subtitle: 'DisplayPort Alt', icon: Usb },
  { id: 'wireless', subtitle: 'AirPlay / Miracast', icon: Airplay },
  { id: 'usb', subtitle: 'Ổ đĩa ngoài', icon: Usb },
  { id: 'home', subtitle: 'Smart Android OS', icon: Home },
];

const APPS: { id: SmartAppId; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'youtube', subtitle: 'Video 4K', icon: Play },
  { id: 'netflix', subtitle: 'Phim rạp', icon: Film },
  { id: 'fptplay', subtitle: 'Truyền hình & Phim', icon: Tv },
  { id: 'kplus', subtitle: 'Thể thao trực tiếp', icon: Tv },
  { id: 'browser', subtitle: 'Trình duyệt web', icon: Globe },
  { id: 'gallery', subtitle: 'Trình chiếu ảnh', icon: Images },
];

const TIMER_PRESETS = [15, 30, 45, 60, 90];

export const SourcesAppsPanel: React.FC<SourcesAppsPanelProps> = ({ state, onAction }) => {
  return (
    <section
      aria-label="Nguồn tín hiệu, ứng dụng và hẹn giờ"
      className="rounded-3xl bg-[#15171A] border border-white/[0.08] p-4 sm:p-5 flex flex-col gap-5"
    >
      {/* Smart One-Tap Scene Macros */}
      <div>
        <h2 className="text-base font-semibold text-[#F3F4F6]">Kịch bản nhanh một chạm</h2>
        <p className="text-xs text-[#9CA3AF] mt-0.5 mb-3">
          Tự động kết hợp độ sáng, chế độ hình ảnh, âm lượng và nguồn phát
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onAction({ type: 'SCENE_MACRO', scene: 'cinema' }, 'macro')}
            className="min-h-[68px] p-3.5 rounded-2xl hardware-key text-left flex items-start gap-3 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Clapperboard className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F3F4F6]">Rạp phim tại gia</div>
              <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                Phim · Sáng 65% · Loa 70%
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onAction({ type: 'SCENE_MACRO', scene: 'presentation' }, 'macro')}
            className="min-h-[68px] p-3.5 rounded-2xl hardware-key text-left flex items-start gap-3 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Presentation className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F3F4F6]">Thuyết trình rõ nét</div>
              <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                HDMI 1 · Sáng 100%
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onAction({ type: 'SCENE_MACRO', scene: 'bedtime' }, 'macro')}
            className="min-h-[68px] p-3.5 rounded-2xl hardware-key text-left flex items-start gap-3 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Moon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F3F4F6]">Thư giãn trước ngủ</div>
              <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                Ban đêm · Hẹn tắt 30p
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Input Sources */}
      <div className="pt-3 border-t border-white/[0.06]">
        <div className="text-xs font-medium text-[#9CA3AF] mb-2.5">Cổng tín hiệu đầu vào</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {INPUTS.map((item) => {
            const Icon = item.icon;
            const active = state.input === item.id && !state.activeApp;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onAction({ type: 'INPUT_SET', input: item.id })}
                className={`min-h-[58px] p-3 rounded-2xl text-left flex items-center gap-3 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#F59E0B] text-[#0B0C0E]'
                    : 'hardware-key text-[#F3F4F6]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0B0C0E]' : 'text-[#F59E0B]'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{INPUT_LABELS[item.id]}</div>
                  <div className={`text-[11px] truncate ${active ? 'text-[#0B0C0E]/75' : 'text-[#9CA3AF]'}`}>
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Smart Projector Apps */}
      <div className="pt-3 border-t border-white/[0.06]">
        <div className="text-xs font-medium text-[#9CA3AF] mb-2.5">Mở nhanh ứng dụng máy chiếu</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {APPS.map((item) => {
            const Icon = item.icon;
            const active = state.activeApp === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onAction({ type: 'APP_OPEN', app: item.id })}
                className={`min-h-[54px] p-3 rounded-2xl text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#F59E0B]/18 text-[#FCD34D] border border-[#F59E0B]/45'
                    : 'hardware-key text-[#E5E7EB]'
                }`}
              >
                <Icon className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{APP_LABELS[item.id]}</div>
                  <div className="text-[11px] text-[#9CA3AF] truncate">{item.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sleep Timer */}
      <div className="pt-3 border-t border-white/[0.06]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#E5E7EB]">
            <Timer className="w-4 h-4 text-[#F59E0B]" />
            <span>Hẹn giờ tự động tắt máy chiếu</span>
          </div>
          {state.sleepTimerMinutes && (
            <button
              type="button"
              onClick={() => onAction({ type: 'SLEEP_TIMER_SET', minutes: null })}
              className="text-xs font-medium text-[#FCA5A5] hover:underline cursor-pointer"
            >
              Hủy hẹn giờ
            </button>
          )}
        </div>

        <div className="grid grid-cols-5 gap-2">
          {TIMER_PRESETS.map((mins) => {
            const active = state.sleepTimerMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => onAction({ type: 'SLEEP_TIMER_SET', minutes: mins })}
                className={`min-h-[44px] rounded-xl text-xs font-mono font-medium tabular-nums transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#F59E0B] text-[#0B0C0E] font-semibold'
                    : 'hardware-key text-[#D1D5DB]'
                }`}
              >
                {mins}p
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
