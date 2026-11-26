import React, { useEffect, useState } from 'react';
import { ClockConfig } from '../types';

interface ClockOverlayProps {
  config: ClockConfig;
  hasFrame: boolean;
}

const WEEKDAYS_VI = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

function formatVietnameseDate(date: Date): string {
  const weekday = WEEKDAYS_VI[date.getDay()];
  const day = date.getDate();
  const month = date.getMonth() + 1;
  return `${weekday}, ${day} Tháng ${month}`;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

const POSITION_CLASSES: Record<ClockConfig['position'], string> = {
  'top-left': 'top-8 left-8 md:top-12 md:left-12 items-start text-left',
  'top-right': 'top-8 right-8 md:top-12 md:right-12 items-end text-right',
  center: 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 items-center text-center',
  'bottom-left': 'bottom-24 left-8 md:bottom-16 md:left-12 items-start text-left',
  'bottom-right': 'bottom-24 right-8 md:bottom-16 md:right-12 items-end text-right',
};

const FRAMED_POSITION_CLASSES: Record<ClockConfig['position'], string> = {
  'top-left': 'top-6 left-6 md:top-10 md:left-10 items-start text-left',
  'top-right': 'top-6 right-6 md:top-10 md:right-10 items-end text-right',
  center: 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 items-center text-center',
  'bottom-left': 'bottom-6 left-6 md:bottom-10 md:left-10 items-start text-left',
  'bottom-right': 'bottom-6 right-6 md:bottom-10 md:right-10 items-end text-right',
};

export const ClockOverlay: React.FC<ClockOverlayProps> = ({ config, hasFrame }) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!config.enabled) return;
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [config.enabled]);

  if (!config.enabled) return null;

  const hours24 = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const ampm = hours24 >= 12 ? 'CH' : 'SA';
  const displayHour = config.use24Hour ? hours24 : hours24 % 12 || 12;

  const timeMain = `${pad2(displayHour)}:${pad2(minutes)}`;
  const dateText = formatVietnameseDate(now);

  const posClass = hasFrame
    ? FRAMED_POSITION_CLASSES[config.position]
    : POSITION_CLASSES[config.position];

  const scrimClass = config.scrim
    ? 'bg-[#0C0B0A]/45 backdrop-blur-md px-6 py-4 rounded-2xl border border-[#F4EFE6]/12 shadow-2xl'
    : 'drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)]';

  if (config.style === 'analog') {
    const analogSizeClass =
      config.scale === 'sm'
        ? 'w-28 h-28 md:w-32 md:h-32'
        : config.scale === 'lg'
          ? 'w-44 h-44 md:w-56 md:h-56'
          : 'w-36 h-36 md:w-44 md:h-44';

    const hourDeg = ((hours24 % 12) + minutes / 60) * 30;
    const minuteDeg = (minutes + seconds / 60) * 6;
    const secondDeg = seconds * 6;

    return (
      <div
        className={`pointer-events-none absolute z-20 flex flex-col gap-3 select-none transition-all duration-300 ${posClass}`}
        aria-label={`Đồng hồ ${timeMain}`}
      >
        <div
          className={`flex flex-col items-center gap-2.5 ${
            config.scrim
              ? 'bg-[#0C0B0A]/45 backdrop-blur-md p-5 rounded-3xl border border-[#F4EFE6]/12 shadow-2xl'
              : ''
          }`}
        >
          <svg
            viewBox="0 0 120 120"
            className={`${analogSizeClass} drop-shadow-[0_6px_24px_rgba(0,0,0,0.65)]`}
            role="img"
            aria-label={`Đồng hồ kim ${timeMain}`}
          >
            <circle
              cx="60"
              cy="60"
              r="56"
              fill="#0C0B0A"
              fillOpacity="0.48"
              stroke="#F4EFE6"
              strokeOpacity="0.4"
              strokeWidth="1.2"
            />
            <circle
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke="#C89B63"
              strokeOpacity="0.22"
              strokeWidth="0.7"
            />
            {Array.from({ length: 12 }).map((_, i) => {
              const angle = i * 30;
              const isQuarter = i % 3 === 0;
              return (
                <line
                  key={i}
                  x1="60"
                  y1={isQuarter ? '9' : '11'}
                  x2="60"
                  y2={isQuarter ? '17' : '15'}
                  stroke={isQuarter ? '#F4EFE6' : '#F4EFE6'}
                  strokeOpacity={isQuarter ? '0.9' : '0.45'}
                  strokeWidth={isQuarter ? '1.8' : '1'}
                  strokeLinecap="round"
                  transform={`rotate(${angle} 60 60)`}
                />
              );
            })}
            {/* Hour hand */}
            <line
              x1="60"
              y1="65"
              x2="60"
              y2="30"
              stroke="#F4EFE6"
              strokeWidth="2.8"
              strokeLinecap="round"
              transform={`rotate(${hourDeg} 60 60)`}
            />
            {/* Minute hand */}
            <line
              x1="60"
              y1="68"
              x2="60"
              y2="20"
              stroke="#F4EFE6"
              strokeOpacity="0.92"
              strokeWidth="1.9"
              strokeLinecap="round"
              transform={`rotate(${minuteDeg} 60 60)`}
            />
            {/* Second hand */}
            {config.showSeconds && (
              <line
                x1="60"
                y1="70"
                x2="60"
                y2="16"
                stroke="#C89B63"
                strokeWidth="1"
                strokeLinecap="round"
                transform={`rotate(${secondDeg} 60 60)`}
              />
            )}
            <circle cx="60" cy="60" r="2.8" fill="#C89B63" />
          </svg>
          {config.showDate && (
            <span className="text-xs md:text-sm tracking-wide text-[#F4EFE6]/85 font-sans">
              {dateText}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (config.style === 'architectural') {
    const sizeClass =
      config.scale === 'sm'
        ? 'text-4xl md:text-5xl'
        : config.scale === 'lg'
          ? 'text-7xl md:text-9xl'
          : 'text-5xl md:text-7xl';

    return (
      <div
        className={`pointer-events-none absolute z-20 flex flex-col select-none transition-all duration-300 ${posClass}`}
        aria-label={`Đồng hồ ${timeMain}`}
      >
        <div className={scrimClass}>
          <div className="flex items-baseline gap-2.5">
            <span
              className={`font-sans font-light tracking-[-0.04em] leading-none text-[#F4EFE6] tabular-nums ${sizeClass}`}
            >
              {timeMain}
            </span>
            {config.showSeconds && (
              <span className="font-mono text-lg md:text-2xl text-[#C89B63] tabular-nums">
                :{pad2(seconds)}
              </span>
            )}
            {!config.use24Hour && (
              <span className="font-sans text-sm md:text-base tracking-widest text-[#F4EFE6]/75">
                {ampm}
              </span>
            )}
          </div>
          {config.showDate && (
            <p className="mt-2 text-xs md:text-sm tracking-wide text-[#F4EFE6]/80 font-sans">
              {dateText}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Default: Minimal Editorial Serif
  const serifSizeClass =
    config.scale === 'sm'
      ? 'text-4xl md:text-5xl'
      : config.scale === 'lg'
        ? 'text-7xl md:text-9xl'
        : 'text-6xl md:text-8xl';

  return (
    <div
      className={`pointer-events-none absolute z-20 flex flex-col select-none transition-all duration-300 ${posClass}`}
      aria-label={`Đồng hồ ${timeMain}`}
    >
      <div className={scrimClass}>
        <div className="flex items-baseline gap-2">
          <span
            className={`font-serif font-normal tracking-tight leading-none text-[#F4EFE6] tabular-nums ${serifSizeClass}`}
          >
            {timeMain}
          </span>
          {config.showSeconds && (
            <span className="font-mono text-base md:text-xl text-[#C89B63] tabular-nums">
              :{pad2(seconds)}
            </span>
          )}
          {!config.use24Hour && (
            <span className="font-serif italic text-lg md:text-xl text-[#F4EFE6]/80 ml-1">
              {ampm}
            </span>
          )}
        </div>
        {config.showDate && (
          <p className="mt-1.5 text-sm md:text-base font-serif italic tracking-wide text-[#F4EFE6]/85">
            {dateText}
          </p>
        )}
      </div>
    </div>
  );
};
