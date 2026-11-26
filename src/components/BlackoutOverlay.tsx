import React, { useEffect, useState } from 'react';
import { Power } from 'lucide-react';

interface BlackoutOverlayProps {
  active: boolean;
  onWake: () => void;
}

export const BlackoutOverlay: React.FC<BlackoutOverlayProps> = ({ active, onWake }) => {
  const [hintVisible, setHintVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setHintVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setHintVisible(false), 3200);
    return () => window.clearTimeout(timer);
  }, [active, hintVisible]);

  if (!active) return null;

  const handleSurfaceTap = () => {
    if (!hintVisible) {
      setHintVisible(true);
    } else {
      onWake();
    }
  };

  return (
    <div
      onClick={handleSurfaceTap}
      role="dialog"
      aria-label="Chế độ nghỉ máy chiếu"
      className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center cursor-pointer select-none"
    >
      <div
        className={`flex flex-col items-center gap-4 text-center px-6 transition-opacity duration-500 ${
          hintVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onWake();
          }}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1C1A18] border border-[#F4EFE6]/15 text-[#F4EFE6] text-sm font-medium flex items-center gap-2.5 hover:bg-[#272420] transition-colors whitespace-nowrap"
        >
          <Power className="w-4 h-4 text-[#C89B63]" />
          Bật lại khung tranh
        </button>
        <p className="text-xs text-[#A39B8F]">
          Máy chiếu đang ở chế độ màn hình đen tiết kiệm sáng
        </p>
      </div>
    </div>
  );
};
