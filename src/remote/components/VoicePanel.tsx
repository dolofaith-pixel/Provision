import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Mic,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ParsedVoiceCommand } from '../types';
import { VoiceRecognitionEngine } from '../useVietnameseVoice';
import { QUICK_VOICE_CHIPS, VOICE_COMMAND_EXAMPLES } from '../vietnameseVoiceParser';

interface VoicePanelProps {
  browserSpeechSupported: boolean;
  engine: VoiceRecognitionEngine;
  onChangeEngine: (engine: VoiceRecognitionEngine) => void;
  isListening: boolean;
  isProcessing: boolean;
  continuousMode: boolean;
  onToggleContinuous: () => void;
  voiceFeedbackEnabled: boolean;
  onToggleVoiceFeedback: () => void;
  interimTranscript: string;
  lastResult: ParsedVoiceCommand | null;
  errorMessage: string | null;
  onToggleVoice: () => void;
  onSubmitTextCommand: (text: string) => void;
}

export const VoicePanel: React.FC<VoicePanelProps> = ({
  browserSpeechSupported,
  engine,
  onChangeEngine,
  isListening,
  isProcessing,
  continuousMode,
  onToggleContinuous,
  voiceFeedbackEnabled,
  onToggleVoiceFeedback,
  interimTranscript,
  lastResult,
  errorMessage,
  onToggleVoice,
  onSubmitTextCommand,
}) => {
  const [textInput, setTextInput] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    onSubmitTextCommand(textInput.trim());
    setTextInput('');
  };

  return (
    <section
      aria-label="Điều khiển giọng nói tiếng Việt"
      className="rounded-3xl bg-[#15171A] border border-white/[0.08] p-4 sm:p-5 flex flex-col gap-4"
    >
      {/* Header + Voice Mode Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#F3F4F6]">
            Ra lệnh giọng nói Tiếng Việt
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            {engine === 'ai-audio'
              ? 'Nhận diện giọng nói AI Tiếng Việt · Tương thích mọi điện thoại & trình duyệt'
              : 'Nhận diện trực tiếp vi-VN của trình duyệt · Không cần gửi âm thanh'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {browserSpeechSupported && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D0E11] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => onChangeEngine('ai-audio')}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  engine === 'ai-audio'
                    ? 'bg-[#F59E0B] text-[#0B0C0E] font-semibold'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                AI Tiếng Việt
              </button>
              <button
                type="button"
                onClick={() => onChangeEngine('browser')}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  engine === 'browser'
                    ? 'bg-[#22252C] text-[#F3F4F6]'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                Trình duyệt
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleContinuous}
            aria-pressed={continuousMode}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              continuousMode
                ? 'bg-[#F59E0B]/18 text-[#FCD34D] border border-[#F59E0B]/40'
                : 'bg-[#1D2026] text-[#9CA3AF] border border-white/[0.07] hover:text-[#F3F4F6]'
            }`}
          >
            {continuousMode ? 'Nghe liên tục: Bật' : 'Nghe liên tục: Tắt'}
          </button>

          <button
            type="button"
            onClick={onToggleVoiceFeedback}
            aria-pressed={voiceFeedbackEnabled}
            aria-label={voiceFeedbackEnabled ? 'Tắt giọng đọc phản hồi' : 'Bật giọng đọc phản hồi'}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              voiceFeedbackEnabled
                ? 'bg-[#1D2026] text-[#F3F4F6] border border-white/[0.12]'
                : 'bg-[#1D2026] text-[#9CA3AF] border border-white/[0.07]'
            }`}
          >
            {voiceFeedbackEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#F59E0B]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>Phản hồi giọng</span>
          </button>
        </div>
      </div>

      {/* Live Transcript & Command Result Readout */}
      <div className="rounded-2xl hardware-well p-3.5 min-h-[76px] flex flex-col justify-center gap-1.5">
        {isProcessing ? (
          <div className="flex items-center gap-2.5 text-sm font-medium text-[#FCD34D]">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Đang nhận diện giọng nói tiếng Việt...</span>
          </div>
        ) : isListening ? (
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] animate-pulse shrink-0" />
            <p className="text-sm font-medium text-[#F3F4F6]">
              {interimTranscript ||
                'Đang nghe tiếng Việt... Hãy nói lệnh (tự nhận sau khi dừng nói hoặc chạm Micro để dừng ngay)'}
            </p>
          </div>
        ) : lastResult ? (
          <>
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
              <span>Bạn vừa nói:</span>
              <span className="text-[#F3F4F6] font-medium">&ldquo;{lastResult.rawText}&rdquo;</span>
            </div>
            <div className="flex items-center gap-2 text-sm font-medium">
              {lastResult.matched ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  <span className="text-[#F3F4F6]">{lastResult.label}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0" />
                  <span className="text-[#FCA5A5]">{lastResult.label}</span>
                </>
              )}
            </div>
          </>
        ) : (
          <p className="text-xs text-[#9CA3AF]">
            Chạm nút micro để nói tiếng Việt, hoặc chọn nhanh một câu lệnh mẫu bên dưới để gửi qua Bluetooth.
          </p>
        )}

        {errorMessage && (
          <p className="text-xs text-[#FCA5A5] flex items-center gap-1.5 mt-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </p>
        )}
      </div>

      {/* Direct Vietnamese Text Command Input */}
      <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder='Nhập lệnh tiếng Việt, ví dụ: "Đặt độ sáng 80%"'
          className="flex-1 min-h-[44px] rounded-xl bg-[#0D0E11] border border-white/[0.08] px-3.5 text-sm text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-[#F59E0B]/70"
        />
        <button
          type="button"
          onClick={onToggleVoice}
          disabled={isProcessing}
          aria-label={isListening ? 'Dừng ghi âm' : 'Nói lệnh tiếng Việt'}
          className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-70 ${
            isListening
              ? 'bg-[#F59E0B] text-[#0B0C0E]'
              : 'hardware-key text-[#F59E0B]'
          }`}
        >
          {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
        </button>
        <button
          type="submit"
          aria-label="Gửi lệnh tiếng Việt"
          className="min-w-[44px] min-h-[44px] px-3.5 rounded-xl bg-[#F59E0B] text-[#0B0C0E] font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#FBBF24] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Gửi lệnh</span>
        </button>
      </form>

      {/* One-Tap Vietnamese Command Buttons */}
      <div>
        <div className="text-xs font-medium text-[#9CA3AF] mb-2">
          Chạm nhanh để gửi lệnh mẫu
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_VOICE_CHIPS.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => onSubmitTextCommand(phrase)}
              className="min-h-[40px] px-3 rounded-xl bg-[#1D2026] border border-white/[0.07] text-xs font-medium text-[#E5E7EB] hover:border-[#F59E0B]/50 hover:text-white active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
            >
              &ldquo;{phrase}&rdquo;
            </button>
          ))}
        </div>
      </div>

      {/* Expandable Full Vietnamese Command Reference */}
      <div className="border-t border-white/[0.06] pt-3">
        <button
          type="button"
          onClick={() => setGuideOpen((o) => !o)}
          className="w-full min-h-[40px] flex items-center justify-between text-xs font-medium text-[#D1D5DB] hover:text-white cursor-pointer"
        >
          <span>Danh sách 30+ câu lệnh giọng nói tiếng Việt hỗ trợ</span>
          {guideOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {guideOpen && (
          <div className="mt-3 space-y-4">
            {VOICE_COMMAND_EXAMPLES.map((group) => (
              <div key={group.category}>
                <h3 className="text-xs font-semibold text-[#F59E0B] mb-2">{group.category}</h3>
                <div className="divide-y divide-white/[0.05] border-t border-b border-white/[0.05]">
                  {group.commands.map((cmd) => (
                    <button
                      key={cmd.phrase}
                      type="button"
                      onClick={() => onSubmitTextCommand(cmd.phrase)}
                      className="w-full py-2.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] px-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-medium text-[#F3F4F6]">
                        &ldquo;{cmd.phrase}&rdquo;
                      </span>
                      <span className="text-[11px] text-[#9CA3AF] text-right">
                        {cmd.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
