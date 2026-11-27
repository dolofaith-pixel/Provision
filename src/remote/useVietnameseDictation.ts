import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioRecordingSession,
  startVietnameseAudioCapture,
} from './vietnameseAudioRecorder';
import { VoiceRecognitionEngine } from './useVietnameseVoice';

interface DictationAlternative {
  transcript: string;
}

interface DictationResult {
  isFinal: boolean;
  length: number;
  [index: number]: DictationAlternative;
}

interface DictationEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: DictationResult;
  };
}

interface DictationErrorEvent {
  error: string;
}

interface DictationRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: DictationEvent) => void) | null;
  onerror: ((event: DictationErrorEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type DictationCtor = new () => DictationRecognition;

function getDictationCtor(): DictationCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: DictationCtor;
    webkitSpeechRecognition?: DictationCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface UseVietnameseDictationOptions {
  onFinalText: (chunk: string) => void;
  onBeforeStart?: () => void;
}

export function useVietnameseDictation({
  onFinalText,
  onBeforeStart,
}: UseVietnameseDictationOptions) {
  const [browserSpeechSupported] = useState<boolean>(() => Boolean(getDictationCtor()));
  const [engine, setEngine] = useState<VoiceRecognitionEngine>('ai-audio');
  const [isDictating, setIsDictating] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  const recognitionRef = useRef<DictationRecognition | null>(null);
  const audioSessionRef = useRef<AudioRecordingSession | null>(null);
  const syntheticMeterRef = useRef<number | null>(null);

  const engineRef = useRef(engine);
  const latestInterimRef = useRef('');
  const committedFinalRef = useRef(false);
  const onFinalTextRef = useRef(onFinalText);
  const onBeforeStartRef = useRef(onBeforeStart);

  useEffect(() => {
    engineRef.current = engine;
  }, [engine]);

  useEffect(() => {
    onFinalTextRef.current = onFinalText;
  }, [onFinalText]);

  useEffect(() => {
    onBeforeStartRef.current = onBeforeStart;
  }, [onBeforeStart]);

  const stopSyntheticMeter = useCallback(() => {
    if (syntheticMeterRef.current !== null) {
      window.clearInterval(syntheticMeterRef.current);
      syntheticMeterRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startSyntheticMeter = useCallback(() => {
    stopSyntheticMeter();
    syntheticMeterRef.current = window.setInterval(() => {
      setAudioLevel(0.28 + Math.random() * 0.45);
    }, 140);
  }, [stopSyntheticMeter]);

  const stopDictation = useCallback(() => {
    if (audioSessionRef.current) {
      const session = audioSessionRef.current;
      audioSessionRef.current = null;
      session.stop();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    stopSyntheticMeter();
    setIsDictating(false);
  }, [stopSyntheticMeter]);

  const startAiDictation = useCallback(async () => {
    onBeforeStartRef.current?.();
    setErrorMessage(null);
    setInterimText('');

    try {
      const session = await startVietnameseAudioCapture({
        mode: 'dictation',
        autoStopOnSilence: true,
        maxDurationMs: 22000,
        onLevel: (lvl) => setAudioLevel(lvl),
        onRecordingStart: () => {
          setIsDictating(true);
          setIsProcessing(false);
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate?.(16);
          }
        },
        onProcessingStart: () => {
          setIsDictating(false);
          setIsProcessing(true);
          setAudioLevel(0);
          audioSessionRef.current = null;
        },
        onTranscript: (text) => {
          setIsProcessing(false);
          onFinalTextRef.current(text);
        },
        onError: (msg) => {
          setIsDictating(false);
          setIsProcessing(false);
          setAudioLevel(0);
          setErrorMessage(msg);
        },
        onDone: () => {
          setIsDictating(false);
          setIsProcessing(false);
          setAudioLevel(0);
          audioSessionRef.current = null;
        },
      });
      audioSessionRef.current = session;
    } catch (err) {
      setIsDictating(false);
      setIsProcessing(false);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Không thể bật micro đọc nhập liệu tiếng Việt.'
      );
    }
  }, []);

  const startBrowserDictation = useCallback(() => {
    const Ctor = getDictationCtor();
    if (!Ctor) {
      setEngine('ai-audio');
      void startAiDictation();
      return;
    }

    onBeforeStartRef.current?.();
    setErrorMessage(null);
    setInterimText('');
    latestInterimRef.current = '';
    committedFinalRef.current = false;

    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore
    }

    // Never open getUserMedia while SpeechRecognition is running (prevents Android mic steal)
    const rec = new Ctor();
    rec.lang = 'vi-VN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setIsDictating(true);
      setIsProcessing(false);
      startSyntheticMeter();
    };

    rec.onresult = (event: DictationEvent) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += `${txt} `;
        } else {
          interim += txt;
        }
      }

      if (interim.trim()) {
        latestInterimRef.current = interim.trim();
        setInterimText(interim.trim());
      }
      if (finalChunk.trim()) {
        committedFinalRef.current = true;
        latestInterimRef.current = '';
        setInterimText('');
        onFinalTextRef.current(finalChunk.trim());
      }
    };

    rec.onerror = (event: DictationErrorEvent) => {
      stopSyntheticMeter();
      setIsDictating(false);

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorMessage(
          'Trình duyệt chặn SpeechRecognition. Hãy chuyển sang chế độ AI Tiếng Việt.'
        );
      } else if (event.error === 'network') {
        setErrorMessage(
          'Dịch vụ giọng nói trình duyệt không khả dụng. Hãy chuyển sang AI Tiếng Việt.'
        );
      } else if (event.error === 'no-speech') {
        setErrorMessage('Chưa nghe thấy giọng nói. Hãy chạm nút Micro và nói gần hơn.');
      } else if (event.error !== 'aborted') {
        setErrorMessage(`Lỗi nhận diện trình duyệt (${event.error}). Hãy dùng AI Tiếng Việt.`);
      }
    };

    rec.onend = () => {
      stopSyntheticMeter();
      setIsDictating(false);

      // Commit interim result if mobile browser closed without isFinal=true
      if (!committedFinalRef.current && latestInterimRef.current) {
        const fallback = latestInterimRef.current;
        latestInterimRef.current = '';
        setInterimText('');
        onFinalTextRef.current(fallback);
      } else {
        setInterimText('');
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate?.(16);
      }
    } catch {
      setErrorMessage('Không thể bật micro trình duyệt. Hãy thử chế độ AI Tiếng Việt.');
      setIsDictating(false);
    }
  }, [startAiDictation, startSyntheticMeter, stopSyntheticMeter]);

  const startDictation = useCallback(() => {
    if (isProcessing) return;
    if (engineRef.current === 'ai-audio') {
      void startAiDictation();
    } else {
      startBrowserDictation();
    }
  }, [isProcessing, startAiDictation, startBrowserDictation]);

  const toggleDictation = useCallback(() => {
    if (isProcessing) return;
    if (isDictating) {
      stopDictation();
    } else {
      startDictation();
    }
  }, [isDictating, isProcessing, startDictation, stopDictation]);

  const switchEngine = useCallback(
    (nextEngine: VoiceRecognitionEngine) => {
      if (isDictating) {
        audioSessionRef.current?.cancel();
        audioSessionRef.current = null;
        try {
          recognitionRef.current?.abort();
        } catch {
          // Ignore
        }
        stopSyntheticMeter();
        setIsDictating(false);
      }
      setErrorMessage(null);
      setEngine(nextEngine);
    },
    [isDictating, stopSyntheticMeter]
  );

  useEffect(() => {
    return () => {
      audioSessionRef.current?.cancel();
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore
      }
      stopSyntheticMeter();
    };
  }, [stopSyntheticMeter]);

  return {
    isSupported: true,
    browserSpeechSupported,
    engine,
    setEngine: switchEngine,
    isDictating,
    isProcessing,
    interimText,
    errorMessage,
    audioLevel,
    startDictation,
    stopDictation,
    toggleDictation,
  };
}
