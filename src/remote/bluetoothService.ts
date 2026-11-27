import {
  BluetoothDiagnostics,
  BluetoothProtocolId,
  BluetoothProtocolProfile,
  DiscoveredGattChar,
  PayloadFormatId,
  RemoteAction,
  SavedBluetoothDevice,
} from './types';

interface BleGattCharacteristicLike {
  uuid: string;
  properties?: {
    writeWithoutResponse?: boolean;
    write?: boolean;
    read?: boolean;
    notify?: boolean;
    indicate?: boolean;
  };
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValue?: (value: BufferSource) => Promise<void>;
  readValue?: () => Promise<DataView>;
  startNotifications?: () => Promise<BleGattCharacteristicLike>;
  addEventListener?: (event: string, cb: (ev: Event) => void) => void;
  value?: DataView;
}

interface BleGattServiceLike {
  uuid: string;
  getCharacteristic: (uuid: string) => Promise<BleGattCharacteristicLike>;
  getCharacteristics?: () => Promise<BleGattCharacteristicLike[]>;
}

interface BleGattServerLike {
  connected: boolean;
  connect: () => Promise<BleGattServerLike>;
  disconnect: () => void;
  getPrimaryService: (uuid: string) => Promise<BleGattServiceLike>;
  getPrimaryServices?: () => Promise<BleGattServiceLike[]>;
}

interface BleDeviceLike {
  id: string;
  name?: string;
  gatt?: BleGattServerLike;
  addEventListener: (event: string, cb: () => void) => void;
  removeEventListener: (event: string, cb: () => void) => void;
}

interface SerialPortLike {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  writable?: WritableStream<Uint8Array> | null;
  readable?: ReadableStream<Uint8Array> | null;
}

interface NavigatorWithHardware extends Navigator {
  bluetooth?: {
    requestDevice: (options: Record<string, unknown>) => Promise<BleDeviceLike>;
    getAvailability?: () => Promise<boolean>;
  };
  serial?: {
    requestPort: () => Promise<SerialPortLike>;
  };
}

// Note: HID service 0x1812 is intentionally excluded because Chrome Web Bluetooth blocklists it.
export const BLUETOOTH_PROTOCOLS: BluetoothProtocolProfile[] = [
  {
    id: 'uart-bridge',
    name: 'Nordic UART / Cầu nối BLE-IR (ESP32)',
    description: 'Chuẩn GATT UART (6E400001) cho bộ phát BLE-IR ESP32 / nRF52 điều khiển mọi máy chiếu',
    serviceUuid: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
    writeCharUuid: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
    notifyCharUuid: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',
  },
  {
    id: 'smart-projector',
    name: 'Kênh BLE 0xFFE0 (HM-10 / JDY / Máy chiếu mini)',
    description: 'Dịch vụ GATT 0xFFE0 / 0xFFE1 phổ biến trên module Bluetooth BLE & máy chiếu mini',
    serviceUuid: '0000ffe0-0000-1000-8000-00805f9b34fb',
    writeCharUuid: '0000ffe1-0000-1000-8000-00805f9b34fb',
  },
  {
    id: 'generic-fff0',
    name: 'Kênh BLE 0xFFF0 (Máy chiếu thông minh / Bridge)',
    description: 'Dịch vụ GATT 0xFFF0 / 0xFFF1 dùng cho các thiết bị chiếu thông minh & cầu nối không dây',
    serviceUuid: '0000fff0-0000-1000-8000-00805f9b34fb',
    writeCharUuid: '0000fff1-0000-1000-8000-00805f9b34fb',
  },
  {
    id: 'esp32-spp',
    name: 'Espressif BLE SPP (0xABF0)',
    description: 'Kênh truyền nối tiếp BLE SPP mặc định trên chip ESP32 / bộ chuyển BLE-RS232',
    serviceUuid: '0000abf0-0000-1000-8000-00805f9b34fb',
    writeCharUuid: '0000abf1-0000-1000-8000-00805f9b34fb',
  },
  {
    id: 'custom-gatt',
    name: 'Tùy chỉnh GATT UUID',
    description: 'Nhập UUID rút gọn (VD: FFE0, FFF0) hoặc đầy đủ 128-bit của máy chiếu bất kỳ',
    serviceUuid: '0000ff00-0000-1000-8000-00805f9b34fb',
    writeCharUuid: '0000ff01-0000-1000-8000-00805f9b34fb',
  },
];

// Broad list of non-blocklisted BLE GATT services commonly exposed by projectors, smart remotes & BLE bridges
const KNOWN_PROJECTOR_OPTIONAL_SERVICES = [
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / JDY / mini projectors
  '0000fff0-0000-1000-8000-00805f9b34fb', // Generic smart device control
  '0000ff00-0000-1000-8000-00805f9b34fb', // Custom Android mini projector BLE
  '0000abf0-0000-1000-8000-00805f9b34fb', // Espressif ESP32 BLE SPP
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // Microchip ISSC Transparent UART
  '0000fe95-0000-1000-8000-00805f9b34fb', // Xiaomi Mi BLE
  '0000fe00-0000-1000-8000-00805f9b34fb', // Generic FE00 vendor service
  '0000fee0-0000-1000-8000-00805f9b34fb', // Generic FEE0 vendor service
  '0000fd00-0000-1000-8000-00805f9b34fb', // Generic FD00 vendor service
  '0000180f-0000-1000-8000-00805f9b34fb', // Battery Service
  '0000180a-0000-1000-8000-00805f9b34fb', // Device Information
];

export const SIMULATOR_PROJECTORS: SavedBluetoothDevice[] = [
  {
    id: 'sim-xgimi-horizon',
    name: 'XGIMI Horizon Ultra 4K',
    model: 'Máy chiếu mô phỏng · Bluetooth 5.2',
    mode: 'simulator',
    protocolId: 'smart-projector',
    lastConnectedAt: Date.now(),
    batteryLevel: 94,
  },
  {
    id: 'sim-wanbo-x5',
    name: 'Wanbo X5 Pro Android TV',
    model: 'Máy chiếu mô phỏng · BLE 0xFFF0',
    mode: 'simulator',
    protocolId: 'generic-fff0',
    lastConnectedAt: Date.now() - 86400000,
    batteryLevel: 82,
  },
  {
    id: 'sim-epson-ble',
    name: 'Epson EH-TW7100 (BLE Bridge)',
    model: 'Máy chiếu mô phỏng · UART BLE',
    mode: 'simulator',
    protocolId: 'uart-bridge',
    lastConnectedAt: Date.now() - 172800000,
    batteryLevel: 100,
  },
];

const SAVED_DEVICES_KEY = 'chieuviet_saved_ble_devices_v2';

export function normalizeBleUuid(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase().replace(/^0x/, '');
  if (!cleaned) return null;
  // 16-bit short UUID (e.g. "ffe0") -> standard Bluetooth Base UUID
  if (/^[0-9a-f]{4}$/.test(cleaned)) {
    return `0000${cleaned}-0000-1000-8000-00805f9b34fb`;
  }
  // 32-bit UUID
  if (/^[0-9a-f]{8}$/.test(cleaned)) {
    return `${cleaned}-0000-1000-8000-00805f9b34fb`;
  }
  // Full 128-bit UUID
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function loadSavedDevices(): SavedBluetoothDevice[] {
  try {
    const raw = window.localStorage.getItem(SAVED_DEVICES_KEY);
    if (!raw) return SIMULATOR_PROJECTORS;
    const parsed = JSON.parse(raw) as SavedBluetoothDevice[];
    if (!Array.isArray(parsed) || parsed.length === 0) return SIMULATOR_PROJECTORS;
    return parsed;
  } catch {
    return SIMULATOR_PROJECTORS;
  }
}

export function persistSavedDevices(devices: SavedBluetoothDevice[]): void {
  try {
    window.localStorage.setItem(SAVED_DEVICES_KEY, JSON.stringify(devices.slice(0, 12)));
  } catch {
    // Ignore storage quota errors
  }
}

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithHardware;
  return Boolean(nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function');
}

export function isWebSerialSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithHardware;
  return Boolean(nav.serial && typeof nav.serial.requestPort === 'function');
}

export async function getBluetoothDiagnostics(): Promise<BluetoothDiagnostics> {
  const bleSupported = isWebBluetoothSupported();
  const serialSupported = isWebSerialSupported();
  const inIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
  const isSecureContext = typeof window !== 'undefined' ? window.isSecureContext : false;

  let adapterAvailable: boolean | null = null;
  if (bleSupported) {
    try {
      const nav = navigator as NavigatorWithHardware;
      if (nav.bluetooth?.getAvailability) {
        adapterAvailable = await nav.bluetooth.getAvailability();
      }
    } catch {
      adapterAvailable = null;
    }
  }

  return {
    bleSupported,
    serialSupported,
    inIframe,
    isIos,
    isSecureContext,
    adapterAvailable,
  };
}

export interface EncodedBlePacket {
  ascii: string;
  hex: string;
  bytes: Uint8Array;
}

function encodeAsciiFrame(cmd: string, terminator = '\n'): EncodedBlePacket {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(`${cmd}${terminator}`);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
  return { ascii: cmd, hex, bytes };
}

export function parseRawUserPacket(input: string, isHex: boolean): EncodedBlePacket | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (!isHex) {
    return encodeAsciiFrame(trimmed, '\r\n');
  }

  const tokens = trimmed
    .replace(/0x/gi, '')
    .split(/[\s,;:-]+/)
    .filter(Boolean);
  const values: number[] = [];
  for (const tok of tokens) {
    if (!/^[0-9a-fA-F]{1,2}$/.test(tok)) return null;
    values.push(parseInt(tok, 16));
  }
  if (values.length === 0) return null;
  const bytes = new Uint8Array(values);
  const hex = values.map((v) => v.toString(16).padStart(2, '0').toUpperCase()).join(' ');
  return { ascii: `HEX[${values.length}B]`, hex, bytes };
}

function encodePjLink(action: RemoteAction): EncodedBlePacket | null {
  switch (action.type) {
    case 'POWER_SET':
      return encodeAsciiFrame(action.value ? '%1POWR 1' : '%1POWR 0', '\r');
    case 'POWER_TOGGLE':
      return encodeAsciiFrame('%1POWR 1', '\r');
    case 'MUTE_SET':
      return encodeAsciiFrame(action.value ? '%1AVMT 21' : '%1AVMT 20', '\r');
    case 'MUTE_TOGGLE':
      return encodeAsciiFrame('%1AVMT 21', '\r');
    case 'BLANK_TOGGLE':
      return encodeAsciiFrame(action.value === false ? '%1AVMT 30' : '%1AVMT 31', '\r');
    case 'FREEZE_TOGGLE':
      return encodeAsciiFrame(action.value === false ? '%2FREZ 0' : '%2FREZ 1', '\r');
    case 'VOLUME_STEP':
      return encodeAsciiFrame(action.delta >= 0 ? '%2SVOL 1' : '%2SVOL 0', '\r');
    case 'INPUT_SET': {
      const map: Record<string, string> = {
        hdmi1: '%1INPT 31',
        hdmi2: '%1INPT 32',
        usbc: '%1INPT 33',
        usb: '%1INPT 41',
        wireless: '%1INPT 52',
        home: '%1INPT 51',
      };
      return encodeAsciiFrame(map[action.input] ?? '%1INPT 31', '\r');
    }
    default:
      return null;
  }
}

function encodeEscVp21(action: RemoteAction): EncodedBlePacket | null {
  switch (action.type) {
    case 'POWER_SET':
      return encodeAsciiFrame(action.value ? 'PWR ON' : 'PWR OFF', '\r');
    case 'POWER_TOGGLE':
      return encodeAsciiFrame('PWR ON', '\r');
    case 'MUTE_SET':
    case 'BLANK_TOGGLE':
      return encodeAsciiFrame(action.value === false ? 'MUTE OFF' : 'MUTE ON', '\r');
    case 'MUTE_TOGGLE':
      return encodeAsciiFrame('MUTE ON', '\r');
    case 'FREEZE_TOGGLE':
      return encodeAsciiFrame(action.value === false ? 'FREEZE OFF' : 'FREEZE ON', '\r');
    case 'VOLUME_STEP':
      return encodeAsciiFrame(action.delta >= 0 ? 'VOL INC' : 'VOL DEC', '\r');
    case 'BRIGHTNESS_STEP':
      return encodeAsciiFrame(action.delta >= 0 ? 'BRIGHT INC' : 'BRIGHT DEC', '\r');
    case 'KEYSTONE_V_STEP':
      return encodeAsciiFrame(action.delta >= 0 ? 'VKEYSTONE INC' : 'VKEYSTONE DEC', '\r');
    case 'KEYSTONE_H_STEP':
      return encodeAsciiFrame(action.delta >= 0 ? 'HKEYSTONE INC' : 'HKEYSTONE DEC', '\r');
    case 'INPUT_SET': {
      const map: Record<string, string> = {
        hdmi1: 'SOURCE 30',
        hdmi2: 'SOURCE A0',
        usbc: 'SOURCE 53',
        usb: 'SOURCE 52',
        wireless: 'SOURCE 53',
        home: 'SOURCE 53',
      };
      return encodeAsciiFrame(map[action.input] ?? 'SOURCE 30', '\r');
    }
    default:
      return null;
  }
}

function encodeAndroidKeyEvent(action: RemoteAction): EncodedBlePacket | null {
  switch (action.type) {
    case 'POWER_TOGGLE':
      return encodeAsciiFrame('KEYCODE:26', '\n');
    case 'POWER_SET':
      return encodeAsciiFrame(action.value ? 'KEYCODE:224' : 'KEYCODE:223', '\n'); // WAKEUP / SLEEP
    case 'VOLUME_STEP':
      return encodeAsciiFrame(action.delta >= 0 ? 'KEYCODE:24' : 'KEYCODE:25', '\n');
    case 'VOLUME_SET':
      return encodeAsciiFrame(`VOL:SET:${Math.round(action.value)}`, '\n');
    case 'MUTE_TOGGLE':
    case 'MUTE_SET':
      return encodeAsciiFrame('KEYCODE:164', '\n');
    case 'NAV_DIR': {
      const map: Record<string, string> = {
        up: 'KEYCODE:19',
        down: 'KEYCODE:20',
        left: 'KEYCODE:21',
        right: 'KEYCODE:22',
      };
      return encodeAsciiFrame(map[action.direction], '\n');
    }
    case 'NAV_OK':
      return encodeAsciiFrame('KEYCODE:23', '\n');
    case 'NAV_BACK':
      return encodeAsciiFrame('KEYCODE:4', '\n');
    case 'NAV_HOME':
      return encodeAsciiFrame('KEYCODE:3', '\n');
    case 'NAV_MENU':
      return encodeAsciiFrame('KEYCODE:82', '\n');
    case 'MEDIA_PLAY_PAUSE':
      return encodeAsciiFrame('KEYCODE:85', '\n');
    case 'MEDIA_SEEK':
      return encodeAsciiFrame(action.direction === 'forward' ? 'KEYCODE:90' : 'KEYCODE:89', '\n');
    case 'APP_OPEN': {
      const pkgMap: Record<string, string> = {
        youtube: 'com.google.android.youtube.tv',
        netflix: 'com.netflix.ninja',
        fptplay: 'com.fptplay.activity',
        kplus: 'com.vst.kplus',
        browser: 'com.android.chrome',
        gallery: 'com.google.android.apps.photos',
      };
      return encodeAsciiFrame(`LAUNCH:${pkgMap[action.app] ?? action.app}`, '\n');
    }
    case 'KEYBOARD_TEXT_SEND':
      return encodeAsciiFrame(
        action.submit ? `TEXT_SUBMIT:${action.text}` : `TEXT:${action.text}`,
        '\n'
      );
    case 'KEYBOARD_TEXT_SYNC':
      return encodeAsciiFrame(`TEXT_BUF:${action.text}`, '\n');
    case 'KEYBOARD_KEY': {
      const keyMap: Record<string, string> = {
        BACKSPACE: 'KEYCODE:67',
        ENTER: 'KEYCODE:66',
        SPACE: 'KEYCODE:62',
        HOME: 'KEYCODE:3',
        BACK: 'KEYCODE:4',
        TAB: 'KEYCODE:61',
        ESC: 'KEYCODE:111',
      };
      return encodeAsciiFrame(keyMap[action.key.toUpperCase()] ?? `KEY:${action.key}`, '\n');
    }
    case 'KEYBOARD_CLEAR':
      return encodeAsciiFrame('TEXT_CLEAR', '\n');
    default:
      return null;
  }
}

export function encodeProjectorAction(
  action: RemoteAction,
  format: PayloadFormatId = 'android-keyevent'
): EncodedBlePacket {
  if (format === 'android-keyevent') {
    const androidPkt = encodeAndroidKeyEvent(action);
    if (androidPkt) return androidPkt;
  } else if (format === 'pjlink') {
    const pj = encodePjLink(action);
    if (pj) return pj;
  } else if (format === 'escvp21') {
    const esc = encodeEscVp21(action);
    if (esc) return esc;
  }

  let cmd = 'CMD:PING';

  switch (action.type) {
    case 'POWER_TOGGLE':
      cmd = 'PWR:TOGGLE';
      break;
    case 'POWER_SET':
      cmd = action.value ? 'PWR:ON' : 'PWR:OFF';
      break;
    case 'VOLUME_STEP':
      cmd = action.delta >= 0 ? `VOL:+${action.delta}` : `VOL:${action.delta}`;
      break;
    case 'VOLUME_SET':
      cmd = `VOL:SET:${Math.round(action.value)}`;
      break;
    case 'MUTE_TOGGLE':
      cmd = 'AUD:MUTE_TOGGLE';
      break;
    case 'MUTE_SET':
      cmd = action.value ? 'AUD:MUTE_ON' : 'AUD:MUTE_OFF';
      break;
    case 'BRIGHTNESS_STEP':
      cmd = action.delta >= 0 ? `BRT:+${action.delta}` : `BRT:${action.delta}`;
      break;
    case 'BRIGHTNESS_SET':
      cmd = `BRT:SET:${Math.round(action.value)}`;
      break;
    case 'CONTRAST_SET':
      cmd = `CTR:SET:${Math.round(action.value)}`;
      break;
    case 'ZOOM_STEP':
      cmd = action.delta >= 0 ? `ZOM:+${action.delta}` : `ZOM:${action.delta}`;
      break;
    case 'ZOOM_SET':
      cmd = `ZOM:SET:${Math.round(action.value)}`;
      break;
    case 'FOCUS_STEP':
      cmd = action.delta >= 0 ? `FOC:+${action.delta}` : `FOC:${action.delta}`;
      break;
    case 'AUTO_FOCUS':
      cmd = 'FOC:AUTO';
      break;
    case 'KEYSTONE_V_STEP':
      cmd = `KST:V:${action.delta >= 0 ? '+' : ''}${action.delta}`;
      break;
    case 'KEYSTONE_H_STEP':
      cmd = `KST:H:${action.delta >= 0 ? '+' : ''}${action.delta}`;
      break;
    case 'KEYSTONE_SET':
      cmd = `KST:SET:${action.vertical},${action.horizontal}`;
      break;
    case 'AUTO_KEYSTONE':
      cmd = 'KST:AUTO';
      break;
    case 'PICTURE_MODE_SET':
      cmd = `PIC:${action.mode.toUpperCase()}`;
      break;
    case 'ORIENTATION_SET':
      cmd = `ORI:${action.orientation.toUpperCase()}`;
      break;
    case 'ECO_TOGGLE':
      cmd = action.value === undefined ? 'ECO:TOGGLE' : action.value ? 'ECO:ON' : 'ECO:OFF';
      break;
    case 'FREEZE_TOGGLE':
      cmd = action.value === undefined ? 'FRZ:TOGGLE' : action.value ? 'FRZ:ON' : 'FRZ:OFF';
      break;
    case 'BLANK_TOGGLE':
      cmd = action.value === undefined ? 'BLK:TOGGLE' : action.value ? 'BLK:ON' : 'BLK:OFF';
      break;
    case 'INPUT_SET':
      cmd = `SRC:${action.input.toUpperCase()}`;
      break;
    case 'APP_OPEN':
      cmd = `APP:${action.app.toUpperCase()}`;
      break;
    case 'NAV_DIR':
      cmd = `KEY:${action.direction.toUpperCase()}`;
      break;
    case 'NAV_OK':
      cmd = 'KEY:ENTER';
      break;
    case 'NAV_BACK':
      cmd = 'KEY:BACK';
      break;
    case 'NAV_HOME':
      cmd = 'KEY:HOME';
      break;
    case 'NAV_MENU':
      cmd = 'KEY:MENU';
      break;
    case 'MEDIA_PLAY_PAUSE':
      cmd =
        action.playing === undefined
          ? 'MED:PLAY_PAUSE'
          : action.playing
            ? 'MED:PLAY'
            : 'MED:PAUSE';
      break;
    case 'MEDIA_SEEK':
      cmd = action.direction === 'forward' ? 'MED:FFW' : 'MED:REW';
      break;
    case 'SLEEP_TIMER_SET':
      cmd = action.minutes ? `TMR:SET:${action.minutes}M` : 'TMR:CANCEL';
      break;
    case 'TOUCHPAD_MOVE':
      cmd = `PTR:MV:${Math.round(action.dx)},${Math.round(action.dy)}`;
      break;
    case 'TOUCHPAD_CLICK':
      cmd = 'PTR:CLICK';
      break;
    case 'SCENE_MACRO':
      cmd = `SCN:${action.scene.toUpperCase()}`;
      break;
    case 'KEYBOARD_TEXT_SYNC':
      cmd = `TXT:BUF:${action.text}`;
      break;
    case 'KEYBOARD_TEXT_SEND':
      cmd = action.submit ? `TXT:SUBMIT:${action.text}` : `TXT:SEND:${action.text}`;
      break;
    case 'KEYBOARD_KEY':
      cmd = `KEY:INPUT:${action.key}`;
      break;
    case 'KEYBOARD_CLEAR':
      cmd = 'TXT:CLEAR';
      break;
  }

  return encodeAsciiFrame(cmd, '\n');
}

class ProjectorBluetoothManager {
  private activeDevice: BleDeviceLike | null = null;
  private charMap = new Map<string, BleGattCharacteristicLike>();
  private writeCharacteristic: BleGattCharacteristicLike | null = null;
  private disconnectListener: (() => void) | null = null;
  private serialPort: SerialPortLike | null = null;

  public async connectRealBle(
    protocolId: BluetoothProtocolId,
    customServiceUuid: string,
    customWriteCharUuid: string,
    onDisconnect: () => void,
    onRxMessage?: (msg: string) => void,
    namePrefix?: string
  ): Promise<{
    device: SavedBluetoothDevice;
    discoveredChars: DiscoveredGattChar[];
    activeWriteCharUuid: string | null;
    warning?: string;
  }> {
    const nav = navigator as NavigatorWithHardware;
    if (!nav.bluetooth || typeof nav.bluetooth.requestDevice !== 'function') {
      throw new Error(
        'Trình duyệt hiện tại chưa hỗ trợ Web Bluetooth. Trên Android hãy dùng Chrome/Edge; trên iPhone hãy dùng trình duyệt Bluefy.'
      );
    }

    const profile =
      BLUETOOTH_PROTOCOLS.find((p) => p.id === protocolId) ?? BLUETOOTH_PROTOCOLS[0];

    const normalizedCustomService = normalizeBleUuid(customServiceUuid);
    const normalizedCustomChar = normalizeBleUuid(customWriteCharUuid);

    if (protocolId === 'custom-gatt' && !normalizedCustomService) {
      throw new Error(
        'Service UUID tùy chỉnh không đúng định dạng (VD hợp lệ: FFE0 hoặc 6e400001-b5a3-f393-e0a9-e50e24dcca9e).'
      );
    }

    const targetServiceUuid =
      protocolId === 'custom-gatt' ? normalizedCustomService! : profile.serviceUuid;
    const targetCharUuid =
      protocolId === 'custom-gatt'
        ? (normalizedCustomChar ?? profile.writeCharUuid)
        : profile.writeCharUuid;

    const optionalServices = Array.from(
      new Set([
        targetServiceUuid,
        ...KNOWN_PROJECTOR_OPTIONAL_SERVICES,
      ])
    ).filter(Boolean);

    const trimmedPrefix = namePrefix?.trim();
    const requestOptions: Record<string, unknown> = trimmedPrefix
      ? {
          filters: [{ namePrefix: trimmedPrefix }],
          optionalServices,
        }
      : {
          acceptAllDevices: true,
          optionalServices,
        };

    let bleDevice: BleDeviceLike;
    try {
      bleDevice = await nav.bluetooth.requestDevice(requestOptions);
    } catch (err) {
      if (err instanceof Error) {
        const lower = err.message.toLowerCase();
        if (err.name === 'SecurityError' || lower.includes('permissions policy')) {
          throw new Error(
            'Khung xem trước đang chặn quyền Web Bluetooth (Permissions Policy). Hãy sao chép đường link ứng dụng và mở trực tiếp ở một tab Chrome mới trên điện thoại Android.'
          );
        }
        if (err.name === 'NotFoundError') {
          throw new Error(
            'Chưa chọn được máy chiếu. Nếu máy chiếu không hiện trong danh sách, hãy chắc chắn máy chiếu hỗ trợ Bluetooth BLE (không phải chỉ loa Bluetooth Classic) và đã bật Bluetooth + Vị trí trên điện thoại.'
          );
        }
      }
      throw err;
    }

    await this.disconnect();

    this.activeDevice = bleDevice;
    this.disconnectListener = () => {
      this.writeCharacteristic = null;
      this.charMap.clear();
      onDisconnect();
    };
    bleDevice.addEventListener('gattserverdisconnected', this.disconnectListener);

    if (!bleDevice.gatt) {
      throw new Error('Thiết bị Bluetooth này không hỗ trợ GATT.');
    }

    let server: BleGattServerLike;
    try {
      server = await bleDevice.gatt.connect();
    } catch {
      throw new Error(
        'Không thể mở kết nối GATT tới máy chiếu. Hãy thử hủy ghép nối thiết bị này trong Cài đặt Bluetooth của điện thoại rồi quét lại, hoặc đưa điện thoại lại gần máy chiếu.'
      );
    }

    let batteryLevel: number | undefined;
    try {
      const battService = await server.getPrimaryService('0000180f-0000-1000-8000-00805f9b34fb');
      const battChar = await battService.getCharacteristic('00002a19-0000-1000-8000-00805f9b34fb');
      if (battChar.readValue) {
        const view = await battChar.readValue();
        batteryLevel = view.getUint8(0);
      }
    } catch {
      // Optional battery service
    }

    // Discover all accessible primary services & characteristics
    const discoveredChars: DiscoveredGattChar[] = [];
    this.charMap.clear();
    let selectedChar: BleGattCharacteristicLike | null = null;

    const servicesToInspect: BleGattServiceLike[] = [];
    if (server.getPrimaryServices) {
      try {
        const all = await server.getPrimaryServices();
        servicesToInspect.push(...all);
      } catch {
        // Fallback: probe individual optional services directly
      }
    }

    if (servicesToInspect.length === 0) {
      for (const svcUuid of optionalServices) {
        try {
          const svc = await server.getPrimaryService(svcUuid);
          servicesToInspect.push(svc);
        } catch {
          // Service not present on this device
        }
      }
    }

    for (const svc of servicesToInspect) {
      if (!svc.getCharacteristics) continue;
      try {
        const chars = await svc.getCharacteristics();
        for (const ch of chars) {
          const canWrite = Boolean(ch.properties?.write);
          const canWriteWithoutResponse = Boolean(ch.properties?.writeWithoutResponse);
          const canNotify = Boolean(ch.properties?.notify || ch.properties?.indicate);
          const canRead = Boolean(ch.properties?.read);

          const uuidLower = ch.uuid.toLowerCase();
          this.charMap.set(uuidLower, ch);

          discoveredChars.push({
            serviceUuid: svc.uuid.toLowerCase(),
            charUuid: uuidLower,
            canWrite,
            canWriteWithoutResponse,
            canNotify,
            canRead,
          });

          // Prefer exact target char match, otherwise pick first writable non-standard characteristic
          if (uuidLower === targetCharUuid.toLowerCase() && (canWrite || canWriteWithoutResponse)) {
            selectedChar = ch;
          } else if (!selectedChar && (canWrite || canWriteWithoutResponse)) {
            selectedChar = ch;
          }

          // Subscribe to incoming notifications if supported
          if (canNotify && ch.startNotifications && ch.addEventListener && onRxMessage) {
            try {
              await ch.startNotifications();
              ch.addEventListener('characteristicvaluechanged', (ev: Event) => {
                const target = ev.target as unknown as BleGattCharacteristicLike;
                if (!target?.value) return;
                const decoder = new TextDecoder();
                const rawBytes = new Uint8Array(
                  target.value.buffer,
                  target.value.byteOffset,
                  target.value.byteLength
                );
                const text = decoder.decode(rawBytes).replace(/\0/g, '').trim();
                const hex = Array.from(rawBytes)
                  .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
                  .join(' ');
                onRxMessage(text ? `${text} (${hex})` : hex);
              });
            } catch {
              // Ignore notification subscription error
            }
          }
        }
      } catch {
        // Ignore inaccessible service characteristics
      }
    }

    this.writeCharacteristic = selectedChar;

    let warning: string | undefined;
    if (!selectedChar) {
      warning =
        discoveredChars.length === 0
          ? 'Đã kết nối tới thiết bị nhưng không tìm thấy dịch vụ GATT điều khiển mở (máy chiếu này có thể chỉ dùng Bluetooth HID bị trình duyệt chặn hoặc loa Bluetooth Classic). Hãy nhập Service UUID riêng của thiết bị ở mục Tùy chỉnh GATT UUID hoặc dùng cầu nối BLE-IR (ESP32).'
          : 'Đã tìm thấy dịch vụ GATT nhưng chưa có kênh cho phép ghi lệnh (Write). Hãy kiểm tra danh sách GATT bên dưới hoặc nhập đúng Service UUID của máy chiếu.';
    }

    const saved: SavedBluetoothDevice = {
      id: bleDevice.id || `ble-${Date.now()}`,
      name: bleDevice.name || 'Máy chiếu Bluetooth',
      model: selectedChar ? `BLE GATT · ${profile.name}` : 'BLE GATT (Chỉ đọc)',
      mode: 'real-ble',
      protocolId,
      lastConnectedAt: Date.now(),
      batteryLevel,
    };

    return {
      device: saved,
      discoveredChars,
      activeWriteCharUuid: selectedChar ? selectedChar.uuid.toLowerCase() : null,
      warning,
    };
  }

  public selectWriteCharacteristic(charUuid: string): boolean {
    const found = this.charMap.get(charUuid.toLowerCase());
    if (!found) return false;
    this.writeCharacteristic = found;
    return true;
  }

  public async connectRealSerial(
    baudRate = 9600
  ): Promise<{ device: SavedBluetoothDevice }> {
    const nav = navigator as NavigatorWithHardware;
    if (!nav.serial || typeof nav.serial.requestPort !== 'function') {
      throw new Error(
        'Trình duyệt hiện tại không hỗ trợ Bluetooth Serial (Web Serial API). Tính năng này chạy trên Chrome / Edge máy tính.'
      );
    }

    let port: SerialPortLike;
    try {
      port = await nav.serial.requestPort();
    } catch (err) {
      if (err instanceof Error && err.name === 'NotFoundError') {
        throw new Error('Bạn đã hủy chọn cổng Bluetooth Serial (SPP).');
      }
      throw err;
    }

    await this.disconnect();
    await port.open({ baudRate });
    this.serialPort = port;

    return {
      device: {
        id: `serial-${Date.now()}`,
        name: `Bluetooth Serial SPP (${baudRate} baud)`,
        model: 'Cổng nối tiếp SPP / RS-232 thật',
        mode: 'real-serial',
        protocolId: 'uart-bridge',
        lastConnectedAt: Date.now(),
      },
    };
  }

  public async sendPacket(packet: EncodedBlePacket): Promise<boolean> {
    // 1. Web Serial SPP transport
    if (this.serialPort?.writable) {
      const writer = this.serialPort.writable.getWriter();
      try {
        await writer.write(packet.bytes);
        return true;
      } catch {
        return false;
      } finally {
        writer.releaseLock();
      }
    }

    // 2. Web Bluetooth BLE GATT transport (chunked to 20-byte safe MTU)
    if (!this.activeDevice?.gatt?.connected || !this.writeCharacteristic) {
      return false;
    }

    const char = this.writeCharacteristic;
    const MTU = 20;
    try {
      for (let offset = 0; offset < packet.bytes.length; offset += MTU) {
        const chunk = packet.bytes.slice(offset, offset + MTU);
        if (char.properties?.writeWithoutResponse && char.writeValueWithoutResponse) {
          await char.writeValueWithoutResponse(chunk);
        } else if (char.writeValueWithResponse) {
          await char.writeValueWithResponse(chunk);
        } else if (char.writeValue) {
          await char.writeValue(chunk);
        } else {
          return false;
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  public isConnected(): boolean {
    return Boolean(this.activeDevice?.gatt?.connected || this.serialPort?.writable);
  }

  public async disconnect(): Promise<void> {
    if (this.activeDevice && this.disconnectListener) {
      this.activeDevice.removeEventListener('gattserverdisconnected', this.disconnectListener);
    }
    if (this.activeDevice?.gatt?.connected) {
      this.activeDevice.gatt.disconnect();
    }
    this.activeDevice = null;
    this.writeCharacteristic = null;
    this.disconnectListener = null;
    this.charMap.clear();

    if (this.serialPort) {
      try {
        await this.serialPort.close();
      } catch {
        // Ignore close error
      }
      this.serialPort = null;
    }
  }
}

export const bluetoothManager = new ProjectorBluetoothManager();
