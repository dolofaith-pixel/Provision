import React from 'react';
import {
  EyeOff,
  Focus,
  Leaf,
  Maximize,
  RotateCcw,
  Snowflake,
} from 'lucide-react';
import { ORIENTATION_LABELS, PICTURE_MODE_LABELS } from '../projectorReducer';
import { MountOrientation, PictureMode, ProjectorState, RemoteAction } from '../types';

interface OpticsPanelProps {
  state: ProjectorState;
  onAction: (action: RemoteAction) => void;
}

const PICTURE_MODES: PictureMode[] = ['cinema', 'bright', 'sport', 'presentation', 'night'];
const ORIENTATIONS: MountOrientation[] = [
  'front-desk',
  'front-ceiling',
  'rear-desk',
  'rear-ceiling',
];

export const OpticsPanel: React.FC<OpticsPanelProps> = ({ state, onAction }) => {
  return (
    <section
      aria-label="Cân chỉnh hình ảnh và quang học"
      className="rounded-3xl bg-[#15171A] border border-white/[0.08] p-4 sm:p-5 flex flex-col gap-5"
    >
      <div>
        <h2 className="text-base font-semibold text-[#F3F4F6]">
          Hình ảnh &amp; Quang học
        </h2>
        <p className="text-xs text-[#9CA3AF] mt-0.5">
          Chỉnh độ sáng, lấy nét điện tử, keystone 2 trục và hướng lắp đặt máy chiếu
        </p>
      </div>

      {/* Picture Mode Presets */}
      <div>
        <div className="text-xs font-medium text-[#9CA3AF] mb-2">Chế độ hình ảnh</div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {PICTURE_MODES.map((mode) => {
            const active = state.pictureMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onAction({ type: 'PICTURE_MODE_SET', mode })}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#F59E0B] text-[#0B0C0E] font-semibold'
                    : 'hardware-key text-[#D1D5DB] hover:text-white'
                }`}
              >
                {PICTURE_MODE_LABELS[mode]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sliders: Brightness, Contrast, Digital Zoom */}
      <div className="space-y-4 pt-1 border-t border-white/[0.06]">
        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <label htmlFor="slider-brightness" className="font-medium text-[#E5E7EB]">
              Độ sáng đèn chiếu
            </label>
            <span className="font-mono font-semibold text-[#F59E0B] tabular-nums">
              {state.brightness}%
            </span>
          </div>
          <input
            id="slider-brightness"
            type="range"
            min={10}
            max={100}
            value={state.brightness}
            onChange={(e) =>
              onAction({ type: 'BRIGHTNESS_SET', value: Number(e.target.value) })
            }
            className="remote-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <label htmlFor="slider-contrast" className="font-medium text-[#E5E7EB]">
              Độ tương phản
            </label>
            <span className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
              {state.contrast}%
            </span>
          </div>
          <input
            id="slider-contrast"
            type="range"
            min={20}
            max={100}
            value={state.contrast}
            onChange={(e) =>
              onAction({ type: 'CONTRAST_SET', value: Number(e.target.value) })
            }
            className="remote-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <label htmlFor="slider-zoom" className="font-medium text-[#E5E7EB]">
              Thu phóng khung chiếu (Digital Zoom)
            </label>
            <span className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
              {state.zoom}%
            </span>
          </div>
          <input
            id="slider-zoom"
            type="range"
            min={60}
            max={100}
            value={state.zoom}
            onChange={(e) => onAction({ type: 'ZOOM_SET', value: Number(e.target.value) })}
            className="remote-slider"
          />
        </div>
      </div>

      {/* Electronic Focus & Auto-Keystone */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.06]">
        {/* Electronic Focus */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#E5E7EB]">Lấy nét điện tử</span>
            <span className="font-mono text-[#9CA3AF] tabular-nums">
              {state.focus === 50 ? 'Chuẩn nét (50)' : `Mức ${state.focus}`}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onAction({ type: 'FOCUS_STEP', delta: -5 })}
              className="min-h-[44px] rounded-xl hardware-key text-xs font-medium text-[#E5E7EB] cursor-pointer whitespace-nowrap"
            >
              Gần −
            </button>
            <button
              type="button"
              onClick={() => onAction({ type: 'AUTO_FOCUS' })}
              className="min-h-[44px] rounded-xl bg-[#F59E0B]/16 border border-[#F59E0B]/40 text-xs font-semibold text-[#FCD34D] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Focus className="w-3.5 h-3.5 shrink-0" />
              <span>Tự động</span>
            </button>
            <button
              type="button"
              onClick={() => onAction({ type: 'FOCUS_STEP', delta: 5 })}
              className="min-h-[44px] rounded-xl hardware-key text-xs font-medium text-[#E5E7EB] cursor-pointer whitespace-nowrap"
            >
              Xa +
            </button>
          </div>
        </div>

        {/* Keystone 2-Axis */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#E5E7EB]">Chỉnh méo hình (Keystone)</span>
            <button
              type="button"
              onClick={() => onAction({ type: 'AUTO_KEYSTONE' })}
              className="text-[#F59E0B] hover:underline flex items-center gap-1 font-medium cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Đặt lại 0°</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl hardware-well p-1.5 flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => onAction({ type: 'KEYSTONE_V_STEP', delta: -3 })}
                aria-label="Giảm Keystone dọc"
                className="min-w-[36px] min-h-[36px] rounded-lg hardware-key text-sm font-semibold cursor-pointer"
              >
                −
              </button>
              <div className="text-center">
                <div className="text-[10px] text-[#9CA3AF]">Dọc</div>
                <div className="text-xs font-mono tabular-nums">{state.keystoneV}°</div>
              </div>
              <button
                type="button"
                onClick={() => onAction({ type: 'KEYSTONE_V_STEP', delta: 3 })}
                aria-label="Tăng Keystone dọc"
                className="min-w-[36px] min-h-[36px] rounded-lg hardware-key text-sm font-semibold cursor-pointer"
              >
                +
              </button>
            </div>

            <div className="rounded-xl hardware-well p-1.5 flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => onAction({ type: 'KEYSTONE_H_STEP', delta: -3 })}
                aria-label="Giảm Keystone ngang"
                className="min-w-[36px] min-h-[36px] rounded-lg hardware-key text-sm font-semibold cursor-pointer"
              >
                −
              </button>
              <div className="text-center">
                <div className="text-[10px] text-[#9CA3AF]">Ngang</div>
                <div className="text-xs font-mono tabular-nums">{state.keystoneH}°</div>
              </div>
              <button
                type="button"
                onClick={() => onAction({ type: 'KEYSTONE_H_STEP', delta: 3 })}
                aria-label="Tăng Keystone ngang"
                className="min-w-[36px] min-h-[36px] rounded-lg hardware-key text-sm font-semibold cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mount Orientation */}
      <div className="pt-2 border-t border-white/[0.06]">
        <div className="text-xs font-medium text-[#9CA3AF] mb-2">
          Hướng lắp đặt máy chiếu
        </div>
        <div className="grid grid-cols-2 gap-2">
          {ORIENTATIONS.map((ori) => {
            const active = state.orientation === ori;
            return (
              <button
                key={ori}
                type="button"
                onClick={() => onAction({ type: 'ORIENTATION_SET', orientation: ori })}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-medium text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#F59E0B]/16 text-[#FCD34D] border border-[#F59E0B]/45'
                    : 'hardware-key text-[#D1D5DB] hover:text-white'
                }`}
              >
                <span className="truncate">{ORIENTATION_LABELS[ori]}</span>
                <Maximize className="w-3.5 h-3.5 shrink-0 opacity-70" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Optical Utility Toggles */}
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={() => onAction({ type: 'ECO_TOGGLE' })}
          className={`min-h-[48px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
            state.ecoMode
              ? 'bg-[#F59E0B]/18 text-[#FCD34D] border border-[#F59E0B]/40'
              : 'hardware-key text-[#D1D5DB]'
          }`}
        >
          <Leaf className="w-4 h-4 shrink-0" />
          <span>Đèn Eco</span>
        </button>

        <button
          type="button"
          onClick={() => onAction({ type: 'FREEZE_TOGGLE' })}
          className={`min-h-[48px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
            state.frozen
              ? 'bg-[#F59E0B]/18 text-[#FCD34D] border border-[#F59E0B]/40'
              : 'hardware-key text-[#D1D5DB]'
          }`}
        >
          <Snowflake className="w-4 h-4 shrink-0" />
          <span>Đóng băng</span>
        </button>

        <button
          type="button"
          onClick={() => onAction({ type: 'BLANK_TOGGLE' })}
          className={`min-h-[48px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
            state.blankScreen
              ? 'bg-[#F59E0B]/18 text-[#FCD34D] border border-[#F59E0B]/40'
              : 'hardware-key text-[#D1D5DB]'
          }`}
        >
          <EyeOff className="w-4 h-4 shrink-0" />
          <span>Màn đen</span>
        </button>
      </div>
    </section>
  );
};
