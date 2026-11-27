export type AppTab = 'remote' | 'keyboard' | 'optics' | 'sources' | 'bluetooth';

export type InputSource = 'hdmi1' | 'hdmi2' | 'usbc' | 'wireless' | 'usb' | 'home';

export type PictureMode = 'cinema' | 'bright' | 'sport' | 'presentation' | 'night';

export type MountOrientation = 'front-desk' | 'front-ceiling' | 'rear-desk' | 'rear-ceiling';

export type SmartAppId = 'youtube' | 'netflix' | 'fptplay' | 'kplus' | 'browser' | 'gallery';

export type ControlPadMode = 'dpad' | 'touchpad' | 'keyboard';

export type BluetoothProtocolId =
  | 'uart-bridge'
  | 'smart-projector'
  | 'generic-fff0'
  | 'esp32-spp'
  | 'custom-gatt';

export type PayloadFormatId = 'android-keyevent' | 'ascii-standard' | 'pjlink' | 'escvp21';

export interface BluetoothProtocolProfile {
  id: BluetoothProtocolId;
  name: string;
  description: string;
  serviceUuid: string;
  writeCharUuid: string;
  notifyCharUuid?: string;
}

export interface DiscoveredGattChar {
  serviceUuid: string;
  charUuid: string;
  canWrite: boolean;
  canWriteWithoutResponse: boolean;
  canNotify: boolean;
  canRead: boolean;
}

export interface BluetoothDiagnostics {
  bleSupported: boolean;
  serialSupported: boolean;
  inIframe: boolean;
  isIos: boolean;
  isSecureContext: boolean;
  adapterAvailable: boolean | null;
}

export interface NativeBluetoothDeviceInfo {
  name: string;
  address: string;
  bonded: boolean;
  deviceClass?: number;
}

export interface SavedBluetoothDevice {
  id: string;
  name: string;
  model: string;
  mode: 'native-hid' | 'real-ble' | 'real-serial' | 'wifi-pair' | 'simulator';
  protocolId: BluetoothProtocolId;
  lastConnectedAt: number;
  batteryLevel?: number;
}

export interface BluetoothConnectionState {
  status: 'disconnected' | 'scanning' | 'connecting' | 'connected' | 'error';
  mode: 'none' | 'native-hid' | 'real-ble' | 'real-serial' | 'wifi-pair' | 'simulator';
  device: SavedBluetoothDevice | null;
  errorMessage: string | null;
  warningMessage: string | null;
  protocolId: BluetoothProtocolId;
  payloadFormat: PayloadFormatId;
  customServiceUuid: string;
  customWriteCharUuid: string;
  bleSupported: boolean;
  discoveredChars: DiscoveredGattChar[];
  activeWriteCharUuid: string | null;
  lastRxMessage: string | null;
  pairingCode: string | null;
}

export interface ProjectorState {
  power: boolean;
  warmingUp: boolean;
  volume: number; // 0 - 100
  muted: boolean;
  brightness: number; // 10 - 100
  contrast: number; // 20 - 100
  zoom: number; // 60 - 100 (%)
  focus: number; // 0 - 100 (50 is sharp optimum in simulator)
  autoFocusing: boolean;
  keystoneV: number; // -30 to +30 deg
  keystoneH: number; // -30 to +30 deg
  pictureMode: PictureMode;
  orientation: MountOrientation;
  ecoMode: boolean;
  frozen: boolean;
  blankScreen: boolean;
  input: InputSource;
  activeApp: SmartAppId | null;
  mediaPlaying: boolean;
  sleepTimerMinutes: number | null;
  sleepTimerEndsAt: number | null;
  cursorX: number; // 0 - 100 (%)
  cursorY: number; // 0 - 100 (%)
  menuOpen: boolean;
  focusedTileIndex: number;
  typedText: string;
  lastSubmittedQuery: string | null;
  keyboardActiveOnScreen: boolean;
  lastOsdMessage: string | null;
  lastOsdTimestamp: number;
}

export type RemoteAction =
  | { type: 'POWER_TOGGLE' }
  | { type: 'POWER_SET'; value: boolean }
  | { type: 'VOLUME_STEP'; delta: number }
  | { type: 'VOLUME_SET'; value: number }
  | { type: 'MUTE_TOGGLE' }
  | { type: 'MUTE_SET'; value: boolean }
  | { type: 'BRIGHTNESS_STEP'; delta: number }
  | { type: 'BRIGHTNESS_SET'; value: number }
  | { type: 'CONTRAST_SET'; value: number }
  | { type: 'ZOOM_STEP'; delta: number }
  | { type: 'ZOOM_SET'; value: number }
  | { type: 'FOCUS_STEP'; delta: number }
  | { type: 'AUTO_FOCUS' }
  | { type: 'KEYSTONE_V_STEP'; delta: number }
  | { type: 'KEYSTONE_H_STEP'; delta: number }
  | { type: 'KEYSTONE_SET'; vertical: number; horizontal: number }
  | { type: 'AUTO_KEYSTONE' }
  | { type: 'PICTURE_MODE_SET'; mode: PictureMode }
  | { type: 'ORIENTATION_SET'; orientation: MountOrientation }
  | { type: 'ECO_TOGGLE'; value?: boolean }
  | { type: 'FREEZE_TOGGLE'; value?: boolean }
  | { type: 'BLANK_TOGGLE'; value?: boolean }
  | { type: 'INPUT_SET'; input: InputSource }
  | { type: 'APP_OPEN'; app: SmartAppId }
  | { type: 'NAV_DIR'; direction: 'up' | 'down' | 'left' | 'right' }
  | { type: 'NAV_OK' }
  | { type: 'NAV_BACK' }
  | { type: 'NAV_HOME' }
  | { type: 'NAV_MENU' }
  | { type: 'MEDIA_PLAY_PAUSE'; playing?: boolean }
  | { type: 'MEDIA_SEEK'; direction: 'forward' | 'backward' }
  | { type: 'SLEEP_TIMER_SET'; minutes: number | null }
  | { type: 'TOUCHPAD_MOVE'; dx: number; dy: number }
  | { type: 'TOUCHPAD_CLICK' }
  | { type: 'SCENE_MACRO'; scene: 'cinema' | 'presentation' | 'bedtime' }
  | { type: 'KEYBOARD_TEXT_SYNC'; text: string }
  | { type: 'KEYBOARD_TEXT_SEND'; text: string; submit?: boolean }
  | { type: 'KEYBOARD_KEY'; key: string }
  | { type: 'KEYBOARD_CLEAR' };

export interface ParsedVoiceCommand {
  matched: boolean;
  rawText: string;
  normalizedText: string;
  action?: RemoteAction;
  label: string;
  speechReply: string;
}

export interface CommandLogEntry {
  id: string;
  timestamp: number;
  source: 'button' | 'voice' | 'touchpad' | 'macro' | 'keyboard';
  label: string;
  voiceText?: string;
  packetAscii: string;
  packetHex: string;
  transport: 'native-hid' | 'real-ble' | 'wifi-pair' | 'simulator' | 'offline';
  delivered: boolean;
}
