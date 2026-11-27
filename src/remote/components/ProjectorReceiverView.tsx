import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Maximize2,
  Minimize2,
  Smartphone,
  Tv,
  X,
} from 'lucide-react';
import {
  createPairingRoom,
  subscribePairingRoom,
} from '../pairingService';
import {
  applyProjectorAction,
  INITIAL_PROJECTOR_STATE,
} from '../projectorReducer';
import { ProjectorState } from '../types';
import { ProjectorPreview } from './ProjectorPreview';

interface ProjectorReceiverViewProps {
  onExit: () => void;
}

export const ProjectorReceiverView: React.FC<ProjectorReceiverViewProps> = ({ onExit }) => {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [controllerName, setControllerName] = useState<string | null>(null);
  const [lastVoiceText, setLastVoiceText] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [state, setState] = useState<ProjectorState>(INITIAL_PROJECTOR_STATE);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    void createPairingRoom()
      .then((code) => {
        if (!active) return;
        setRoomCode(code);
        unsubscribe = subscribePairingRoom(code, (ev) => {
          if (ev.type === 'controller_joined') {
            setControllerName(ev.deviceName || 'Điện thoại đã kết nối');
          } else if (ev.type === 'command' && ev.action) {
            setState((prev) => applyProjectorAction(prev, ev.action!));
            if (ev.voiceText) {
              setLastVoiceText(ev.voiceText);
            }
          }
        });
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể mở chế độ màn chiếu.');
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen restriction
    }
  };

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const formattedCode = roomCode ? `${roomCode.slice(0, 3)} ${roomCode.slice(3)}` : '··· ···';

  return (
    <div className="min-h-dvh w-full bg-[#07080A] text-[#F3F4F6] flex flex-col">
      {/* Compact Top Control Bar for Receiver Screen */}
      <header className="px-4 sm:px-6 py-3 border-b border-white/[0.08] bg-[#0B0C0E]/92 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center shrink-0">
            <Tv className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-[#F3F4F6] truncate">
              Chế độ Màn chiếu Nhận Lệnh
            </h1>
            <p className="text-xs text-[#9CA3AF] truncate">
              {controllerName
                ? `Đã ghép đôi với ${controllerName}`
                : 'Đang chờ điện thoại nhập mã 6 số bên cạnh để điều khiển'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#191B20] border border-[#F59E0B]/45 flex items-center gap-2 cursor-pointer"
          >
            <span className="text-[11px] text-[#9CA3AF]">Mã ghép đôi:</span>
            <span className="font-mono text-base font-bold tracking-widest text-[#F59E0B] tabular-nums">
              {formattedCode}
            </span>
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#F59E0B]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#9CA3AF]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="min-h-[42px] px-3 rounded-xl hardware-key text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className="min-h-[42px] px-3 rounded-xl hardware-key text-xs font-medium text-[#FCA5A5] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span>Thoát</span>
          </button>
        </div>
      </header>

      {/* Main Live Projection Stage */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 flex flex-col justify-center gap-4">
        {error ? (
          <div className="rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 p-4 text-sm text-[#FCA5A5]">
            {error}
          </div>
        ) : (
          <>
            <ProjectorPreview
              state={state}
              deviceName={`Màn chiếu trực tiếp · Mã ${formattedCode}`}
              connectionLabel={controllerName ? `Đang nhận lệnh từ ${controllerName}` : 'Đang chờ điện thoại'}
            />

            <div className="rounded-2xl bg-[#15171A] border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9CA3AF]">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>
                  Mở ứng dụng này trên điện thoại → vào mục <strong className="text-[#F3F4F6]">Bluetooth / Ghép đôi</strong> → nhập mã{' '}
                  <strong className="font-mono text-[#F59E0B] tabular-nums">{formattedCode}</strong> để điều khiển, gõ bàn phím ảo và ra lệnh giọng nói tiếng Việt trực tiếp.
                </span>
              </div>
              {lastVoiceText && (
                <span className="text-[#FCD34D] font-medium">
                  Lệnh giọng nói vừa nhận: &ldquo;{lastVoiceText}&rdquo;
                </span>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
};
