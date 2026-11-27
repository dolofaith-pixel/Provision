import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/aac',
  'audio/flac',
]);

function normalizeAudioMime(rawMime: string): string {
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/m4a') return 'audio/mp4';
  if (base === 'video/webm') return 'audio/webm';
  if (ALLOWED_AUDIO_MIMES.has(base)) return base;
  return 'audio/webm';
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '16mb' }));

  // Allow bundled Android APK (WebViewAssetLoader origin) to call voice transcription & pairing APIs
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin === 'https://appassets.androidplatform.net' ||
      origin === 'http://localhost' ||
      origin === 'capacitor://localhost'
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      transcribeReady: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Real-time 6-digit Phone <-> Projector wireless pairing relay (SSE)
  interface PairingRoom {
    code: string;
    createdAt: number;
    lastActivityAt: number;
    receivers: Set<express.Response>;
    controllerCount: number;
  }

  const pairingRooms = new Map<string, PairingRoom>();

  // Periodically prune idle rooms (> 2 hours)
  setInterval(() => {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const [code, room] of pairingRooms.entries()) {
      if (room.lastActivityAt < cutoff && room.receivers.size === 0) {
        pairingRooms.delete(code);
      }
    }
  }, 5 * 60 * 1000).unref();

  const generateRoomCode = (): string => {
    for (let i = 0; i < 20; i++) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      if (!pairingRooms.has(code)) return code;
    }
    return String(Date.now()).slice(-6);
  };

  const broadcastToReceivers = (room: PairingRoom, payload: Record<string, unknown>) => {
    const line = `data: ${JSON.stringify(payload)}\n\n`;
    for (const client of room.receivers) {
      try {
        client.write(line);
      } catch {
        room.receivers.delete(client);
      }
    }
  };

  app.post('/api/pair/create', (_req, res) => {
    const code = generateRoomCode();
    const now = Date.now();
    pairingRooms.set(code, {
      code,
      createdAt: now,
      lastActivityAt: now,
      receivers: new Set(),
      controllerCount: 0,
    });
    res.json({ code });
  });

  app.get('/api/pair/:code/stream', (req, res) => {
    const code = String(req.params.code || '').replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Mã ghép đôi phải gồm 6 chữ số.' });
      return;
    }

    let room = pairingRooms.get(code);
    if (!room) {
      const now = Date.now();
      room = {
        code,
        createdAt: now,
        lastActivityAt: now,
        receivers: new Set(),
        controllerCount: 0,
      };
      pairingRooms.set(code, room);
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    room.receivers.add(res);
    room.lastActivityAt = Date.now();
    res.write(`data: ${JSON.stringify({ type: 'ready', code })}\n\n`);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      room?.receivers.delete(res);
    });
  });

  app.post('/api/pair/:code/join', (req, res) => {
    const code = String(req.params.code || '').replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Mã ghép đôi không hợp lệ (cần đúng 6 chữ số).' });
      return;
    }

    const room = pairingRooms.get(code);
    if (!room || room.receivers.size === 0) {
      res.status(404).json({
        error:
          'Không tìm thấy màn chiếu nào đang mở mã này. Hãy mở chế độ "Màn chiếu nhận lệnh" trên máy chiếu/laptop trước.',
      });
      return;
    }

    room.controllerCount += 1;
    room.lastActivityAt = Date.now();
    const deviceLabel =
      typeof (req.body as { deviceName?: unknown })?.deviceName === 'string'
        ? (req.body as { deviceName: string }).deviceName.slice(0, 60)
        : 'Điện thoại điều khiển';

    broadcastToReceivers(room, {
      type: 'controller_joined',
      deviceName: deviceLabel,
      timestamp: Date.now(),
    });

    res.json({ ok: true, code, receiverCount: room.receivers.size });
  });

  app.post('/api/pair/:code/command', (req, res) => {
    const code = String(req.params.code || '').replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Mã ghép đôi không hợp lệ.' });
      return;
    }

    const room = pairingRooms.get(code);
    if (!room || room.receivers.size === 0) {
      res.status(404).json({ error: 'Màn chiếu đã ngắt kết nối.' });
      return;
    }

    const body = req.body as {
      action?: unknown;
      label?: unknown;
      voiceText?: unknown;
    };
    if (!body.action || typeof body.action !== 'object') {
      res.status(400).json({ error: 'Thiếu dữ liệu lệnh điều khiển.' });
      return;
    }

    room.lastActivityAt = Date.now();
    broadcastToReceivers(room, {
      type: 'command',
      action: body.action,
      label: typeof body.label === 'string' ? body.label.slice(0, 120) : '',
      voiceText: typeof body.voiceText === 'string' ? body.voiceText.slice(0, 200) : undefined,
      timestamp: Date.now(),
    });

    res.json({ ok: true, delivered: room.receivers.size });
  });

  app.post('/api/transcribe-vi', async (req, res) => {
    const body = req.body as {
      audioBase64?: unknown;
      mimeType?: unknown;
      mode?: unknown;
    };

    if (typeof body.audioBase64 !== 'string' || body.audioBase64.trim().length < 64) {
      res.status(400).json({ error: 'Dữ liệu âm thanh quá ngắn hoặc không hợp lệ.' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chưa cấu hình khóa API nhận diện giọng nói trên máy chủ.',
      });
      return;
    }

    const mimeType = normalizeAudioMime(
      typeof body.mimeType === 'string' ? body.mimeType : 'audio/webm'
    );
    const mode = body.mode === 'command' ? 'command' : 'dictation';

    const promptText =
      mode === 'command'
        ? 'Hãy chuyển đoạn ghi âm tiếng Việt này thành văn bản tiếng Việt chính xác có đầy đủ dấu. Đây là câu lệnh điều khiển máy chiếu (ví dụ: bật máy chiếu, tắt máy chiếu, tăng âm lượng, đặt độ sáng 80%, lấy nét tự động, chuyển HDMI 1, mở YouTube, mở Netflix, hẹn giờ tắt 30 phút). Chỉ trả về đúng nội dung lời nói, không thêm ngoặc kép, không giải thích. Nếu không có tiếng người nói, trả về chuỗi rỗng.'
        : 'Hãy chuyển đoạn ghi âm tiếng Việt này thành văn bản tiếng Việt chính xác có đầy đủ dấu thanh để nhập liệu trên bàn phím (giữ nguyên tên ứng dụng hoặc từ tiếng Anh như YouTube, Netflix, FPT Play, HDMI nếu người nói đọc). Chỉ trả về đúng văn bản đã nghe, không thêm ngoặc kép, không giải thích. Nếu không có tiếng người nói, trả về chuỗi rỗng.';

    const audioPart = {
      inlineData: {
        mimeType,
        data: body.audioBase64.trim(),
      },
    };

    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [audioPart, { text: promptText }],
          },
        });

        const rawText = (response.text ?? '').trim();
        // Clean stray surrounding quotes or trailing periods on short commands
        const cleaned = rawText
          .replace(/^["'“”]+|["'“”]+$/g, '')
          .replace(/\s+/g, ' ')
          .trim();

        res.json({ text: cleaned });
        return;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        // Do not retry auth / invalid key / quota errors
        if (
          msg.includes('403') ||
          msg.includes('400') ||
          msg.includes('429') ||
          msg.includes('API_KEY')
        ) {
          break;
        }
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    const errMsg = lastError instanceof Error ? lastError.message : 'Lỗi máy chủ nhận diện.';
    if (errMsg.includes('403') || errMsg.includes('API_KEY_INVALID')) {
      res.status(403).json({
        error: 'Khóa Gemini API chưa hợp lệ. Hãy kiểm tra trong mục Settings > Secrets.',
      });
      return;
    }
    if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'Đã chạm giới hạn nhận diện giọng nói tạm thời. Hãy thử lại sau ít giây.',
      });
      return;
    }

    res.status(502).json({
      error: 'Không thể chuyển giọng nói thành văn bản lúc này. Vui lòng thử lại.',
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
