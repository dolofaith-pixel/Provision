import { useCallback, useEffect, useRef, useState } from 'react';
import { ParsedVoiceCommand } from './types';
import {
  AudioRecordingSession,
  startVietnameseAudioCapture,
} from './vietnameseAudioRecorder';
import { parseVietnameseVoiceCommand } from './vietnameseVoiceParser';

export type VoiceRecognitionEngine = 'ai-audio' | 'browser';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface UseVietnameseVoiceOptions {
  onCommand: (parsed: ParsedVoiceCommand) => void;
  voiceFeedbackEnabled: boolean;
}

export function useVietnameseVoice({
  onCommand,
  voiceFeedbackEnabled,
}: UseVietnameseVoiceOptions) {
  const [browserSpeechSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [engine, setEngine] = useState<VoiceRecognitionEngine>('ai-audio');
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [continuousMode, setContinuousMode] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastResult, setLastResult] = useState<ParsedVoiceCommand | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioSessionRef = useRef<AudioRecordingSession | null>(null);
  const syntheticMeterRef = useRef<number | null>(null);
  const continuousTimerRef = useRef<number | null>(null);

  const engineRef = useRef(engine);
  const continuousRef = useRef(continuousMode);
  const manualStopRef = useRef(false);
  const latestInterimRef = useRef('');
  const committedFinalRef = useRef(false);
  const onCommandRef = useRef(onCommand);
  const voiceFeedbackRef = useRef(voiceFeedbackEnabled);

  useEffect(() => {
    engineRef.current = engine;
  }, [engine]);

  useEffect(() => {
    continuousRef.current = continuousMode;
  }, [continuousMode]);

  useEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    voiceFeedbackRef.current = voiceFeedbackEnabled;
  }, [voiceFeedbackEnabled]);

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

  const speakVietnamese = useCallback((text: string) => {
    if (!voiceFeedbackRef.current || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'vi-VN';
      utter.rate = 1.05;
      const voices = window.speechSynthesis.getVoices();
      const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
      if (viVoice) {
        utter.voice = viVoice;
      }
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis restrictions
    }
  }, []);

  const processVietnameseText = useCallback(
    (rawText: string) => {
      const parsed = parseVietnameseVoiceCommand(rawText);
      setLastResult(parsed);
      setErrorMessage(null);
      onCommandRef.current(parsed);
      speakVietnamese(parsed.speechReply);
      return parsed;
    },
    [speakVietnamese]
  );

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    if (continuousTimerRef.current !== null) {
      window.clearTimeout(continuousTimerRef.current);
      continuousTimerRef.current = null;
    }
    if (audioSessionRef.current) {
      // Stopping an active AI recording triggers transcription of what was already spoken
      const session = audioSessionRef.current;
      audioSessionRef.current = null;
      session.stop();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already stopped
      }
    }
    stopSyntheticMeter();
    setIsListening(false);
  }, [stopSyntheticMeter]);

  const startListeningRef = useRef<() => void>(() => {});

  const startAiAudioListening = useCallback(async () => {
    setErrorMessage(null);
    setInterimTranscript('');
    manualStopRef.current = false;

    try {
      const session = await startVietnameseAudioCapture({
        mode: 'command',
        autoStopOnSilence: true,
        maxDurationMs: 10000,
        onLevel: (lvl) => setAudioLevel(lvl),
        onRecordingStart: () => {
          setIsListening(true);
          setIsProcessing(false);
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate?.(16);
          }
        },
        onProcessingStart: () => {
          setIsListening(false);
          setIsProcessing(true);
          setAudioLevel(0);
          audioSessionRef.current = null;
        },
        onTranscript: (transcript) => {
          setIsProcessing(false);
          processVietnameseText(transcript);
        },
        onError: (msg) => {
          setIsListening(false);
          setIsProcessing(false);
          setAudioLevel(0);
          setErrorMessage(msg);
        },
        onDone: () => {
          setIsListening(false);
          setIsProcessing(false);
          setAudioLevel(0);
          audioSessionRef.current = null;
          if (continuousRef.current && !manualStopRef.current) {
            continuousTimerRef.current = window.setTimeout(() => {
              if (continuousRef.current && !manualStopRef.current) {
                startListeningRef.current();
              }
            }, 650);
          }
        },
      });
      audioSessionRef.current = session;
    } catch (err) {
      setIsListening(false);
      setIsProcessing(false);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Không thể khởi động micro ghi âm tiếng Việt.'
      );
    }
  }, [processVietnameseText]);

  const startBrowserSpeechListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMessage(
        'Trình duyệt không hỗ trợ SpeechRecognition trực tiếp. Đang chuyển sang chế độ AI Tiếng Việt.'
      );
      setEngine('ai-audio');
      void startAiAudioListening();
      return;
    }

    setErrorMessage(null);
    setInterimTranscript('');
    latestInterimRef.current = '';
    committedFinalRef.current = false;
    manualStopRef.current = false;

    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore
    }

    // IMPORTANT: Never call getUserMedia concurrently with SpeechRecognition
    // (steals microphone hardware on Android Chrome and Safari).
    const recognition = new Ctor();
    recognition.lang = 'vi-VN';
    recognition.continuous = false; // Single-utterance is far more reliable on Android Chrome
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setIsProcessing(false);
      startSyntheticMeter();
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interim += transcript;
        }
      }

      if (interim.trim()) {
        latestInterimRef.current = interim.trim();
        setInterimTranscript(interim.trim());
      }

      if (finalChunk.trim()) {
        committedFinalRef.current = true;
        latestInterimRef.current = '';
        setInterimTranscript('');
        processVietnameseText(finalChunk.trim());
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      stopSyntheticMeter();
      setIsListening(false);

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorMessage(
          'Trình duyệt chặn SpeechRecognition. Hãy dùng chế độ AI Tiếng Việt (nhấn nút đổi chế độ).'
        );
      } else if (event.error === 'network') {
        setErrorMessage(
          'Dịch vụ giọng nói mặc định của trình duyệt bị chặn. Hãy chuyển sang chế độ AI Tiếng Việt.'
        );
      } else if (event.error === 'no-speech') {
        setErrorMessage('Chưa nghe thấy giọng nói. Hãy nhấn Micro và nói gần hơn.');
      } else if (event.error !== 'aborted') {
        setErrorMessage(`Lỗi nhận diện trình duyệt (${event.error}). Hãy thử chế độ AI Tiếng Việt.`);
      }
    };

    recognition.onend = () => {
      stopSyntheticMeter();
      setIsListening(false);

      // Commit interim transcript if mobile browser ended without emitting isFinal=true
      if (!committedFinalRef.current && latestInterimRef.current) {
        const fallbackText = latestInterimRef.current;
        latestInterimRef.current = '';
        setInterimTranscript('');
        processVietnameseText(fallbackText);
      } else {
        setInterimTranscript('');
      }

      if (continuousRef.current && !manualStopRef.current) {
        continuousTimerRef.current = window.setTimeout(() => {
          if (continuousRef.current && !manualStopRef.current) {
            startListeningRef.current();
          }
        }, 450);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate?.(16);
      }
    } catch {
      setErrorMessage('Không thể bật nhận diện trình duyệt. Hãy chuyển sang AI Tiếng Việt.');
      setIsListening(false);
    }
  }, [processVietnameseText, startAiAudioListening, startSyntheticMeter, stopSyntheticMeter]);

  const startListening = useCallback(() => {
    if (isProcessing) return;
    if (engineRef.current === 'ai-audio') {
      void startAiAudioListening();
    } else {
      startBrowserSpeechListening();
    }
  }, [isProcessing, startAiAudioListening, startBrowserSpeechListening]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const toggleListening = useCallback(() => {
    if (isProcessing) return;
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, isProcessing, startListening, stopListening]);

  const switchEngine = useCallback(
    (nextEngine: VoiceRecognitionEngine) => {
      if (isListening) {
        manualStopRef.current = true;
        audioSessionRef.current?.cancel();
        audioSessionRef.current = null;
        try {
          recognitionRef.current?.abort();
        } catch {
          // Ignore
        }
        stopSyntheticMeter();
        setIsListening(false);
      }
      setErrorMessage(null);
      setEngine(nextEngine);
    },
    [isListening, stopSyntheticMeter]
  );

  useEffect(() => {
    return () => {
      manualStopRef.current = true;
      if (continuousTimerRef.current !== null) {
        window.clearTimeout(continuousTimerRef.current);
      }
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
    isListening,
    isProcessing,
    continuousMode,
    setContinuousMode,
    interimTranscript,
    lastResult,
    errorMessage,
    audioLevel,
    startListening,
    stopListening,
    toggleListening,
    submitTextCommand: processVietnameseText,
  };
}
