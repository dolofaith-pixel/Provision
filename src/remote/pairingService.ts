import { RemoteAction } from './types';

export interface PairingStreamEvent {
  type: 'ready' | 'controller_joined' | 'command';
  code?: string;
  deviceName?: string;
  action?: RemoteAction;
  label?: string;
  voiceText?: string;
  timestamp?: number;
}

export async function createPairingRoom(): Promise<string> {
  const res = await fetch('/api/pair/create', { method: 'POST' });
  const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
  if (!res.ok || !data.code) {
    throw new Error(data.error || 'Không thể tạo mã ghép đôi màn chiếu.');
  }
  return data.code;
}

export async function joinPairingRoom(code: string, deviceName = 'Điện thoại điều khiển'): Promise<void> {
  const clean = code.replace(/\D/g, '').slice(0, 6);
  if (clean.length !== 6) {
    throw new Error('Vui lòng nhập đủ 6 chữ số mã ghép đôi hiển thị trên màn chiếu.');
  }
  const res = await fetch(`/api/pair/${clean}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceName }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Không thể kết nối tới mã ghép đôi này.');
  }
}

export async function sendPairedCommand(
  code: string,
  action: RemoteAction,
  label: string,
  voiceText?: string
): Promise<boolean> {
  const clean = code.replace(/\D/g, '').slice(0, 6);
  if (clean.length !== 6) return false;
  try {
    const res = await fetch(`/api/pair/${clean}/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, label, voiceText }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function subscribePairingRoom(
  code: string,
  onEvent: (event: PairingStreamEvent) => void,
  onError?: () => void
): () => void {
  const clean = code.replace(/\D/g, '').slice(0, 6);
  const es = new EventSource(`/api/pair/${clean}/stream`);

  es.onmessage = (ev) => {
    try {
      const parsed = JSON.parse(ev.data) as PairingStreamEvent;
      onEvent(parsed);
    } catch {
      // Ignore malformed event
    }
  };

  es.onerror = () => {
    onError?.();
  };

  return () => {
    es.close();
  };
}
