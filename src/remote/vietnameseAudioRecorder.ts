// Cross-browser audio recorder with live level metering, smart silence auto-stop,
// and server-side Vietnamese transcription via /api/transcribe-vi.

export interface AudioRecordingSession {
  stop: () => void;
  cancel: () => void;
}

export interface StartAudioCaptureOptions {
  mode: 'command' | 'dictation';
  maxDurationMs?: number;
  autoStopOnSilence?: boolean;
  onLevel?: (level: number) => void;
  onRecordingStart?: () => void;
  onProcessingStart?: () => void;
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
  onDone?: () => void;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Không thể mã hóa dữ liệu âm thanh.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ghi âm.'));
    reader.readAsDataURL(blob);
  });
}

export async function startVietnameseAudioCapture(
  options: StartAudioCaptureOptions
): Promise<AudioRecordingSession> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    throw new Error(
      'Trình duyệt không hỗ trợ truy cập micro. Hãy mở bằng Chrome/Safari qua HTTPS.'
    );
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      throw new Error(
        'Chưa được cấp quyền Micro. Hãy chạm biểu tượng ổ khóa trên thanh địa chỉ và chọn Cho phép Micro.'
      );
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      throw new Error('Không tìm thấy thiết bị Micro trên máy của bạn.');
    }
    throw new Error('Không thể mở Micro. Hãy kiểm tra ứng dụng khác có đang dùng Micro không.');
  }

  const mimeType = pickSupportedMimeType();
  const chunks: Blob[] = [];
  let cancelled = false;
  let stopped = false;
  let rafId: number | null = null;
  let maxTimerId: number | null = null;
  let audioCtx: AudioContext | null = null;

  let recorder: MediaRecorder;
  try {
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('Trình duyệt không hỗ trợ ghi âm MediaRecorder.');
  }

  const cleanupHardware = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (maxTimerId !== null) {
      window.clearTimeout(maxTimerId);
      maxTimerId = null;
    }
    stream.getTracks().forEach((t) => t.stop());
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    options.onLevel?.(0);
  };

  const stopRecording = () => {
    if (stopped) return;
    stopped = true;
    cleanupHardware();
    if (recorder.state === 'recording') {
      try {
        recorder.stop();
      } catch {
        // Ignore already stopped
      }
    }
  };

  const cancelRecording = () => {
    cancelled = true;
    stopRecording();
    options.onDone?.();
  };

  recorder.ondataavailable = (event: BlobEvent) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  recorder.onstop = async () => {
    cleanupHardware();
    if (cancelled) return;

    const finalMime = recorder.mimeType || mimeType || 'audio/webm';
    const blob = new Blob(chunks, { type: finalMime });
    if (blob.size < 400) {
      options.onError('Đoạn ghi âm quá ngắn. Hãy giữ nói rõ rồi thả hoặc chạm dừng.');
      options.onDone?.();
      return;
    }

    options.onProcessingStart?.();

    try {
      const audioBase64 = await blobToBase64(blob);
      const isApkOrigin =
        typeof window !== 'undefined' &&
        window.location.hostname === 'appassets.androidplatform.net';
      const configuredBase =
        (typeof window !== 'undefined' && window.localStorage.getItem('chieuviet_api_base')) ||
        (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
        '';
      const apiBase = isApkOrigin ? configuredBase.replace(/\/$/, '') : '';
      if (isApkOrigin && !apiBase) {
        options.onError(
          'APK đang chạy ngoại tuyến. Hãy chuyển chế độ giọng nói sang "Trình duyệt" hoặc nhập link máy chủ AI để dùng nhận diện AI.'
        );
        options.onDone?.();
        return;
      }
      const response = await fetch(`${apiBase}/api/transcribe-vi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: finalMime,
          mode: options.mode,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        text?: string;
        error?: string;
      };

      if (!response.ok) {
        options.onError(payload.error || 'Không thể nhận diện giọng nói từ máy chủ.');
        options.onDone?.();
        return;
      }

      const text = (payload.text ?? '').trim();
      if (!text) {
        options.onError('Chưa nghe rõ lời nói tiếng Việt. Hãy nói gần micro hơn và thử lại.');
      } else {
        options.onTranscript(text);
      }
    } catch {
      options.onError('Lỗi kết nối khi nhận diện giọng nói. Vui lòng thử lại.');
    } finally {
      options.onDone?.();
    }
  };

  // Real-time audio waveform meter + smart silence auto-stop (VAD)
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioCtx();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const timeData = new Uint8Array(analyser.fftSize);

    const startTime = performance.now();
    let speechDetectedAt: number | null = null;
    let silenceSince: number | null = null;
    const autoStop = options.autoStopOnSilence ?? true;
    const silenceTimeoutMs = options.mode === 'command' ? 1250 : 1800;

    const monitor = () => {
      if (stopped) return;
      analyser.getByteTimeDomainData(timeData);

      // Compute normalized RMS amplitude (0..1)
      let sumSq = 0;
      for (let i = 0; i < timeData.length; i++) {
        const centered = (timeData[i] - 128) / 128;
        sumSq += centered * centered;
      }
      const rms = Math.sqrt(sumSq / timeData.length);
      const level = Math.min(1, rms * 5.2);
      options.onLevel?.(level);

      const now = performance.now();
      if (autoStop) {
        if (rms > 0.028) {
          if (speechDetectedAt === null) {
            speechDetectedAt = now;
          }
          silenceSince = null;
        } else if (speechDetectedAt !== null && now - speechDetectedAt > 380) {
          if (silenceSince === null) {
            silenceSince = now;
          } else if (now - silenceSince >= silenceTimeoutMs) {
            stopRecording();
            return;
          }
        } else if (speechDetectedAt === null && now - startTime > 7500) {
          // No speech detected after 7.5s
          stopRecording();
          return;
        }
      }

      rafId = window.requestAnimationFrame(monitor);
    };
    monitor();
  } catch {
    // Recording still proceeds even if Web Audio analyser isn't available
  }

  recorder.start(200);
  options.onRecordingStart?.();

  const maxMs = options.maxDurationMs ?? (options.mode === 'command' ? 10000 : 22000);
  maxTimerId = window.setTimeout(() => {
    stopRecording();
  }, maxMs);

  return {
    stop: stopRecording,
    cancel: cancelRecording,
  };
}
