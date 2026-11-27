import { NativeBluetoothDeviceInfo, RemoteAction } from './types';

interface AndroidBluetoothHidNativeBridge {
  isAvailable?: () => boolean;
  isBluetoothEnabled?: () => boolean;
  requestBluetoothPermissions?: () => void;
  getBondedDevicesJson?: () => string;
  startDiscovery?: () => boolean;
  stopDiscovery?: () => void;
  makeDiscoverable?: (seconds: number) => void;
  openBluetoothSettings?: () => void;
  connectDevice?: (address: string) => boolean;
  disconnectDevice?: () => void;
  sendAction?: (actionJson: string) => boolean;
}

export interface NativeHidEvent {
  type:
    | 'hid_ready'
    | 'device_found'
    | 'discovery_finished'
    | 'bonding'
    | 'connecting'
    | 'connected'
    | 'disconnected'
    | 'error';
  registered?: boolean;
  device?: NativeBluetoothDeviceInfo;
  address?: string;
  message?: string;
}

declare global {
  interface Window {
    AndroidBluetoothHid?: AndroidBluetoothHidNativeBridge;
    __onAndroidHidEvent?: (jsonPayload: string) => void;
  }
}

export function isNativeApkRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.AndroidBluetoothHid && typeof window.AndroidBluetoothHid.connectDevice === 'function');
}

export function getNativeBondedDevices(): NativeBluetoothDeviceInfo[] {
  if (!isNativeApkRuntime()) return [];
  try {
    const raw = window.AndroidBluetoothHid?.getBondedDevicesJson?.() ?? '[]';
    const parsed = JSON.parse(raw) as NativeBluetoothDeviceInfo[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function requestNativeBluetoothPermissions(): void {
  window.AndroidBluetoothHid?.requestBluetoothPermissions?.();
}

export function startNativeBluetoothDiscovery(): boolean {
  if (!isNativeApkRuntime()) return false;
  return Boolean(window.AndroidBluetoothHid?.startDiscovery?.());
}

export function stopNativeBluetoothDiscovery(): void {
  window.AndroidBluetoothHid?.stopDiscovery?.();
}

export function makeNativePhoneDiscoverable(seconds = 120): void {
  window.AndroidBluetoothHid?.makeDiscoverable?.(seconds);
}

export function openNativeBluetoothSettings(): void {
  window.AndroidBluetoothHid?.openBluetoothSettings?.();
}

export function connectNativeHidDevice(address: string): boolean {
  if (!isNativeApkRuntime()) return false;
  return Boolean(window.AndroidBluetoothHid?.connectDevice?.(address));
}

export function disconnectNativeHidDevice(): void {
  window.AndroidBluetoothHid?.disconnectDevice?.();
}

export function sendNativeHidAction(action: RemoteAction): boolean {
  if (!isNativeApkRuntime()) return false;
  try {
    return Boolean(window.AndroidBluetoothHid?.sendAction?.(JSON.stringify(action)));
  } catch {
    return false;
  }
}

export function subscribeNativeHidEvents(listener: (event: NativeHidEvent) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (jsonPayload: string) => {
    try {
      const parsed = JSON.parse(jsonPayload) as NativeHidEvent;
      listener(parsed);
    } catch {
      // Ignore malformed native payload
    }
  };
  window.__onAndroidHidEvent = handler;
  return () => {
    if (window.__onAndroidHidEvent === handler) {
      delete window.__onAndroidHidEvent;
    }
  };
}
