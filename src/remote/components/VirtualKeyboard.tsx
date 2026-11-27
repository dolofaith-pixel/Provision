import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowBigUp,
  CornerDownLeft,
  Delete,
  Loader2,
  Mic,
  MicOff,
  Search,
  Send,
  Space,
  Trash2,
} from 'lucide-react';
import { RemoteAction } from '../types';
import { useVietnameseDictation } from '../useVietnameseDictation';
import { applyTelexInput, applyVietnameseTone, ToneIndex } from '../vietnameseTelex';

const HISTORY_STORAGE_KEY = 'chieuviet_keyboard_history_v1';
const DEFAULT_SUGGESTIONS = [
  'Nhạc Trịnh Công Sơn 4K',
  'Phim hành động thuyết minh',
  'Thời sự VTV hôm nay',
  'youtube.com',
];

const QWERTY_ROW_1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const QWERTY_ROW_2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
const QWERTY_ROW_3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

const NUM_ROW_1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const NUM_ROW_2 = ['@', '#', '$', '%', '&', '-', '_', '+', '(', ')'];
const NUM_ROW_3 = ['/', ':', ';', '"', "'", '!', '?', '*'];

const VIET_SPECIAL_CHARS = ['ă', 'â', 'đ', 'ê', 'ô', 'ơ', 'ư'];
const VIET_TONES: { label: string; title: string; tone: ToneIndex }[] = [
  { label: '´', title: 'Dấu sắc', tone: 1 },
  { label: '`', title: 'Dấu huyền', tone: 2 },
  { label: '̉', title: 'Dấu hỏi', tone: 3 },
  { label: '~', title: 'Dấu ngã', tone: 4 },
  { label: '.', title: 'Dấu nặng', tone: 5 },
];

function loadRecentTexts(): string[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return DEFAULT_SUGGESTIONS;
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SUGGESTIONS;
  } catch {
    return DEFAULT_SUGGESTIONS;
  }
}

interface VirtualKeyboardProps {
  onAction: (action: RemoteAction, source?: 'keyboard' | 'voice') => void;
  onBeforeStartDictation?: () => void;
  stopSignal?: number;
}

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = ({
  onAction,
  onBeforeStartDictation,
  stopSignal = 0,
}) => {
  const [text, setText] = useState('');
  const [layer, setLayer] = useState<'abc' | 'num'>('abc');
  const [shiftMode, setShiftMode] = useState<'off' | 'once' | 'caps'>('off');
  const [telexEnabled, setTelexEnabled] = useState(true);
  const [liveSyncMode, setLiveSyncMode] = useState(true);
  const [recentTexts, setRecentTexts] = useState<string[]>(() => loadRecentTexts());

  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  }, [text]);

  const vibrate = (ms = 8) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(ms);
    }
  };

  const syncToProjector = useCallback(
    (nextText: string, source: 'keyboard' | 'voice' = 'keyboard') => {
      if (liveSyncMode) {
        onAction({ type: 'KEYBOARD_TEXT_SYNC', text: nextText }, source);
      }
    },
    [liveSyncMode, onAction]
  );

  const commitText = useCallback(
    (nextText: string, source: 'keyboard' | 'voice' = 'keyboard') => {
      textRef.current = nextText;
      setText(nextText);
      syncToProjector(nextText, source);
    },
    [syncToProjector]
  );

  const handleDictatedChunk = useCallback(
    (chunk: string) => {
      const cleaned = chunk.trim();
      if (!cleaned) return;
      const prev = textRef.current;
      const needsSpace = prev.length > 0 && !prev.endsWith(' ') && !prev.endsWith('\n');
      const next = prev + (needsSpace ? ' ' : '') + cleaned;
      commitText(next, 'voice');
    },
    [commitText]
  );

  const dictation = useVietnameseDictation({
    onFinalText: handleDictatedChunk,
    onBeforeStart: onBeforeStartDictation,
  });

  const { isDictating, stopDictation } = dictation;

  // Stop dictation cleanly when command voice starts elsewhere
  useEffect(() => {
    if (stopSignal > 0 && isDictating) {
      stopDictation();
    }
  }, [stopSignal, isDictating, stopDictation]);

  const recordHistory = (sentText: string) => {
    const trimmed = sentText.trim();
    if (!trimmed) return;
    setRecentTexts((prev) => {
      const next = [trimmed, ...prev.filter((item) => item !== trimmed)].slice(0, 6);
      try {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const handleCharPress = (rawChar: string, bypassTelex = false) => {
    vibrate(8);
    const isUpper = shiftMode !== 'off';
    const char = isUpper ? rawChar.toUpperCase() : rawChar;

    const prev = textRef.current;
    const next = bypassTelex ? prev + char : applyTelexInput(prev, char, telexEnabled);
    commitText(next, 'keyboard');

    if (liveSyncMode) {
      onAction({ type: 'KEYBOARD_KEY', key: char }, 'keyboard');
    }

    if (shiftMode === 'once') {
      setShiftMode('off');
    }
  };

  const handleTonePress = (tone: ToneIndex) => {
    vibrate(8);
    const next = applyVietnameseTone(textRef.current, tone);
    commitText(next, 'keyboard');
  };

  const handleBackspace = () => {
    vibrate(10);
    const chars = Array.from(textRef.current);
    chars.pop();
    const next = chars.join('');
    commitText(next, 'keyboard');
    if (liveSyncMode) {
      onAction({ type: 'KEYBOARD_KEY', key: 'BACKSPACE' }, 'keyboard');
    }
  };

  const handleDeleteLastWord = () => {
    vibrate(10);
    const next = textRef.current.replace(/\s*\S+\s*$/, '');
    commitText(next, 'keyboard');
  };

  const handleClearAll = () => {
    vibrate(12);
    textRef.current = '';
    setText('');
    onAction({ type: 'KEYBOARD_CLEAR' }, 'keyboard');
  };

  const handleSpace = () => {
    vibrate(8);
    const next = `${textRef.current} `;
    commitText(next, 'keyboard');
    if (liveSyncMode) {
      onAction({ type: 'KEYBOARD_KEY', key: 'SPACE' }, 'keyboard');
    }
  };

  const handleSendText = (submit: boolean) => {
    const trimmed = textRef.current.trim();
    if (!trimmed) {
      if (submit) {
        vibrate(12);
        onAction({ type: 'KEYBOARD_KEY', key: 'ENTER' }, 'keyboard');
      }
      return;
    }
    vibrate(16);
    onAction({ type: 'KEYBOARD_TEXT_SEND', text: trimmed, submit }, 'keyboard');
    recordHistory(trimmed);
    if (submit) {
      textRef.current = '';
      setText('');
    }
  };

  const handleShiftCycle = () => {
    vibrate(8);
    setShiftMode((prev) => (prev === 'off' ? 'once' : prev === 'once' ? 'caps' : 'off'));
  };

  const handleQuickInsert = (phrase: string) => {
    vibrate(12);
    textRef.current = phrase;
    setText(phrase);
    onAction({ type: 'KEYBOARD_TEXT_SEND', text: phrase, submit: true }, 'keyboard');
    recordHistory(phrase);
  };

  const displayUpper = shiftMode !== 'off';

  return (
    <section
      aria-label="Bàn phím ảo và nhập liệu giọng nói tiếng Việt"
      className="rounded-3xl bg-[#15171A] border border-white/[0.08] p-3.5 sm:p-5 flex flex-col gap-3.5"
    >
      {/* Header & Keyboard Settings */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="text-base font-semibold text-[#F3F4F6]">
            Bàn phím ảo &amp; Đọc tiếng Việt
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Gõ chữ hoặc nói tiếng Việt để nhập tìm kiếm, URL và mật khẩu lên máy chiếu
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dictation.browserSpeechSupported && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D0E11] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => dictation.setEngine('ai-audio')}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  dictation.engine === 'ai-audio'
                    ? 'bg-[#F59E0B] text-[#0B0C0E] font-semibold'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                AI Tiếng Việt
              </button>
              <button
                type="button"
                onClick={() => dictation.setEngine('browser')}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  dictation.engine === 'browser'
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
            onClick={() => setTelexEnabled((t) => !t)}
            aria-pressed={telexEnabled}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              telexEnabled
                ? 'bg-[#F59E0B]/16 text-[#FCD34D] border border-[#F59E0B]/40'
                : 'bg-[#1D2026] text-[#9CA3AF] border border-white/[0.07]'
            }`}
          >
            Telex: {telexEnabled ? 'Bật' : 'Tắt'}
          </button>

          <button
            type="button"
            onClick={() => setLiveSyncMode((m) => !m)}
            aria-pressed={liveSyncMode}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              liveSyncMode
                ? 'bg-[#1D2026] text-[#F3F4F6] border border-white/[0.12]'
                : 'bg-[#1D2026] text-[#9CA3AF] border border-white/[0.07]'
            }`}
          >
            {liveSyncMode ? 'Gõ trực tiếp' : 'Soạn rồi gửi'}
          </button>
        </div>
      </div>

      {/* Text Composition & Live Vietnamese Dictation Box */}
      <div className="rounded-2xl hardware-well p-3 flex flex-col gap-2.5">
        <div className="relative">
          <textarea
            rows={2}
            value={text}
            onChange={(e) => {
              commitText(e.target.value, 'keyboard');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendText(true);
              }
            }}
            placeholder='Chạm nút Micro để đọc tiếng Việt hoặc gõ bàn phím ảo bên dưới...'
            className="w-full resize-none bg-transparent text-sm sm:text-base text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none leading-relaxed pr-8"
          />
          {text && (
            <button
              type="button"
              onClick={handleClearAll}
              aria-label="Xóa toàn bộ nội dung"
              className="absolute top-0 right-0 w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#FCA5A5] hover:bg-white/[0.06] cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Interim / Processing Dictation Live Preview */}
        {dictation.isProcessing && (
          <div className="flex items-center gap-2 text-xs text-[#FCD34D] pt-1 border-t border-white/[0.06]">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>Đang chuyển giọng nói tiếng Việt thành văn bản...</span>
          </div>
        )}

        {dictation.isDictating && !dictation.isProcessing && (
          <div className="flex items-center gap-2 text-xs text-[#FCD34D] pt-1 border-t border-white/[0.06]">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B] animate-pulse shrink-0" />
            <span className="truncate">
              {dictation.interimText
                ? `Đang nghe: "${dictation.interimText}"`
                : 'Đang lắng nghe tiếng Việt · Nói xong tự chèn chữ (chạm nút để dừng ngay)'}
            </span>
          </div>
        )}

        {dictation.errorMessage && (
          <div className="flex items-center gap-1.5 text-xs text-[#FCA5A5] pt-1 border-t border-white/[0.06]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{dictation.errorMessage}</span>
          </div>
        )}

        {/* Primary Dictation + Action Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={dictation.toggleDictation}
            disabled={dictation.isProcessing}
            aria-pressed={dictation.isDictating}
            className={`flex-1 min-w-[175px] min-h-[46px] px-3.5 rounded-xl flex items-center justify-between gap-2.5 text-xs font-semibold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-80 ${
              dictation.isDictating
                ? 'bg-[#F59E0B] text-[#0B0C0E] shadow-[0_6px_22px_rgba(245,158,11,0.3)]'
                : dictation.isProcessing
                  ? 'bg-[#242830] text-[#FCD34D] border border-[#F59E0B]/50'
                  : 'bg-[#1F232A] text-[#F3F4F6] border border-[#F59E0B]/40 hover:border-[#F59E0B]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {dictation.isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : dictation.isDictating ? (
                <Mic className="w-4 h-4 shrink-0" />
              ) : (
                <MicOff className="w-4 h-4 text-[#F59E0B] shrink-0" />
              )}
              <span className="truncate">
                {dictation.isProcessing
                  ? 'Đang nhận diện tiếng Việt...'
                  : dictation.isDictating
                    ? 'Đang nghe · Chạm để dừng & nhập'
                    : 'Nói tiếng Việt để nhập'}
              </span>
            </span>

            <span className="flex items-center gap-0.5 h-4 shrink-0" aria-hidden="true">
              {[0.5, 1, 0.75, 0.9].map((w, idx) => {
                const h = dictation.isDictating
                  ? Math.max(25, Math.min(100, Math.round((0.3 + dictation.audioLevel) * w * 100)))
                  : 25;
                return (
                  <span
                    key={idx}
                    className={`w-1 rounded-full transition-all duration-100 ${
                      dictation.isDictating ? 'bg-[#0B0C0E]' : 'bg-[#F59E0B]/60'
                    }`}
                    style={{ height: `${h}%` }}
                  />
                );
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSendText(false)}
            disabled={!text.trim()}
            className="min-h-[46px] px-3.5 rounded-xl hardware-key text-xs font-medium text-[#E5E7EB] disabled:opacity-40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Gửi chữ</span>
          </button>

          <button
            type="button"
            onClick={() => handleSendText(true)}
            className="min-h-[46px] px-4 rounded-xl bg-[#F59E0B] text-[#0B0C0E] hover:bg-[#FBBF24] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tìm kiếm</span>
          </button>
        </div>
      </div>

      {/* Vietnamese Quick Special Letters & Tone Marks Strip */}
      {layer === 'abc' && (
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {VIET_SPECIAL_CHARS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => handleCharPress(ch, true)}
              className="min-w-[38px] flex-1 min-h-[40px] rounded-xl bg-[#1D2026] border border-white/[0.07] hover:border-[#F59E0B]/50 active:scale-95 text-sm font-medium text-[#F3F4F6] transition-all cursor-pointer shrink-0"
            >
              {displayUpper ? ch.toUpperCase() : ch}
            </button>
          ))}
          <span className="w-px h-6 bg-white/10 mx-0.5 shrink-0" aria-hidden="true" />
          {VIET_TONES.map((t) => (
            <button
              key={t.title}
              type="button"
              title={t.title}
              aria-label={t.title}
              onClick={() => handleTonePress(t.tone)}
              className="min-w-[34px] min-h-[40px] px-1.5 rounded-xl bg-[#242830] border border-[#F59E0B]/25 hover:border-[#F59E0B] active:scale-95 text-sm font-semibold text-[#FCD34D] transition-all cursor-pointer shrink-0"
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Tactile On-Screen Virtual Keyboard */}
      <div className="rounded-2xl hardware-well p-2 sm:p-2.5 flex flex-col gap-1.5 select-none">
        {layer === 'abc' ? (
          <>
            {/* Row 1: Q - P */}
            <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
              {QWERTY_ROW_1.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCharPress(key)}
                  className="min-h-[46px] sm:min-h-[50px] rounded-xl hardware-key text-sm sm:text-base font-medium text-[#F3F4F6] flex items-center justify-center cursor-pointer"
                >
                  {displayUpper ? key.toUpperCase() : key}
                </button>
              ))}
            </div>

            {/* Row 2: A - L */}
            <div className="grid grid-cols-9 gap-1 sm:gap-1.5 px-2.5 sm:px-4">
              {QWERTY_ROW_2.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCharPress(key)}
                  className="min-h-[46px] sm:min-h-[50px] rounded-xl hardware-key text-sm sm:text-base font-medium text-[#F3F4F6] flex items-center justify-center cursor-pointer"
                >
                  {displayUpper ? key.toUpperCase() : key}
                </button>
              ))}
            </div>

            {/* Row 3: Shift + Z - M + Backspace */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={handleShiftCycle}
                aria-label="Chuyển chữ hoa chữ thường"
                className={`min-h-[46px] sm:min-h-[50px] w-[48px] sm:w-[60px] rounded-xl flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                  shiftMode === 'caps'
                    ? 'bg-[#F59E0B] text-[#0B0C0E]'
                    : shiftMode === 'once'
                      ? 'bg-[#F59E0B]/20 text-[#FCD34D] border border-[#F59E0B]/50'
                      : 'hardware-key text-[#D1D5DB]'
                }`}
              >
                <ArrowBigUp className="w-5 h-5" />
              </button>

              <div className="grid grid-cols-7 gap-1 sm:gap-1.5 flex-1">
                {QWERTY_ROW_3.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleCharPress(key)}
                    className="min-h-[46px] sm:min-h-[50px] rounded-xl hardware-key text-sm sm:text-base font-medium text-[#F3F4F6] flex items-center justify-center cursor-pointer"
                  >
                    {displayUpper ? key.toUpperCase() : key}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleBackspace}
                onDoubleClick={handleDeleteLastWord}
                aria-label="Xóa ký tự"
                title="Chạm để xóa ký tự · Chạm đúp để xóa từ"
                className="min-h-[46px] sm:min-h-[50px] w-[48px] sm:w-[60px] rounded-xl hardware-key text-[#FCA5A5] flex items-center justify-center cursor-pointer shrink-0"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            {/* Row 4: 123 + Comma + Space + Dot + Enter */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  vibrate(8);
                  setLayer('num');
                }}
                className="min-h-[46px] sm:min-h-[50px] px-3 sm:px-4 rounded-xl hardware-key text-xs font-mono font-semibold text-[#D1D5DB] cursor-pointer shrink-0"
              >
                123
              </button>

              <button
                type="button"
                onClick={() => handleCharPress(',', true)}
                className="min-h-[46px] sm:min-h-[50px] w-10 sm:w-12 rounded-xl hardware-key text-base font-medium text-[#F3F4F6] cursor-pointer shrink-0"
              >
                ,
              </button>

              <button
                type="button"
                onClick={handleSpace}
                className="flex-1 min-h-[46px] sm:min-h-[50px] rounded-xl hardware-key text-xs font-medium text-[#9CA3AF] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Space className="w-4 h-4" />
                <span>Khoảng trắng</span>
              </button>

              <button
                type="button"
                onClick={() => handleCharPress('.', true)}
                className="min-h-[46px] sm:min-h-[50px] w-10 sm:w-12 rounded-xl hardware-key text-base font-medium text-[#F3F4F6] cursor-pointer shrink-0"
              >
                .
              </button>

              <button
                type="button"
                onClick={() => handleSendText(true)}
                aria-label="Gửi và Enter"
                className="min-h-[46px] sm:min-h-[50px] px-3.5 sm:px-5 rounded-xl bg-[#F59E0B] text-[#0B0C0E] hover:bg-[#FBBF24] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <CornerDownLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Enter</span>
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Number Row 1 */}
            <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
              {NUM_ROW_1.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCharPress(key, true)}
                  className="min-h-[46px] sm:min-h-[50px] rounded-xl hardware-key font-mono text-sm sm:text-base font-medium text-[#F3F4F6] flex items-center justify-center cursor-pointer"
                >
                  {key}
                </button>
              ))}
            </div>

            {/* Symbols Row 2 */}
            <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
              {NUM_ROW_2.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCharPress(key, true)}
                  className="min-h-[46px] sm:min-h-[50px] rounded-xl hardware-key font-mono text-sm sm:text-base font-medium text-[#F3F4F6] flex items-center justify-center cursor-pointer"
                >
                  {key}
                </button>
              ))}
            </div>

            {/* Symbols Row 3 + Backspace */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <div className="grid grid-cols-8 gap-1 sm:gap-1.5 flex-1">
                {NUM_ROW_3.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleCharPress(key, true)}
                    className="min-h-[46px] sm:min-h-[50px] rounded-xl hardware-key font-mono text-sm sm:text-base font-medium text-[#F3F4F6] flex items-center justify-center cursor-pointer"
                  >
                    {key}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="Xóa ký tự"
                className="min-h-[46px] sm:min-h-[50px] w-[54px] sm:w-[66px] rounded-xl hardware-key text-[#FCA5A5] flex items-center justify-center cursor-pointer shrink-0"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            {/* Row 4: ABC + .com + Space + .vn + Enter */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  vibrate(8);
                  setLayer('abc');
                }}
                className="min-h-[46px] sm:min-h-[50px] px-3 sm:px-4 rounded-xl hardware-key text-xs font-semibold text-[#FCD34D] cursor-pointer shrink-0"
              >
                ABC
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrate(8);
                  commitText(`${textRef.current}.com`, 'keyboard');
                }}
                className="min-h-[46px] sm:min-h-[50px] px-2.5 rounded-xl hardware-key text-xs font-mono text-[#D1D5DB] cursor-pointer shrink-0"
              >
                .com
              </button>
              <button
                type="button"
                onClick={handleSpace}
                className="flex-1 min-h-[46px] sm:min-h-[50px] rounded-xl hardware-key text-xs font-medium text-[#9CA3AF] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Space className="w-4 h-4" />
                <span>Khoảng trắng</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrate(8);
                  commitText(`${textRef.current}.vn`, 'keyboard');
                }}
                className="min-h-[46px] sm:min-h-[50px] px-2.5 rounded-xl hardware-key text-xs font-mono text-[#D1D5DB] cursor-pointer shrink-0"
              >
                .vn
              </button>
              <button
                type="button"
                onClick={() => handleSendText(true)}
                aria-label="Gửi và Enter"
                className="min-h-[46px] sm:min-h-[50px] px-3.5 sm:px-5 rounded-xl bg-[#F59E0B] text-[#0B0C0E] hover:bg-[#FBBF24] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <CornerDownLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Enter</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Recent Typed / Dictated Queries */}
      <div className="flex flex-col gap-2 pt-1 border-t border-white/[0.06]">
        <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
          <span>Nội dung đã nhập gần đây · Chạm để gửi lại</span>
          {text && (
            <button
              type="button"
              onClick={handleDeleteLastWord}
              className="text-[#D1D5DB] hover:text-white cursor-pointer"
            >
              Xóa từ cuối
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {recentTexts.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleQuickInsert(item)}
              className="min-h-[38px] px-3 rounded-xl bg-[#1D2026] border border-white/[0.07] hover:border-[#F59E0B]/50 text-xs text-[#E5E7EB] hover:text-white transition-colors cursor-pointer max-w-full truncate"
            >
              {item}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
