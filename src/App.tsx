import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bluetooth,
  BluetoothConnected,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Keyboard,
  SlidersHorizontal,
  Tv,
} from 'lucide-react';
import {
  bluetoothManager,
  encodeProjectorAction,
  isWebBluetoothSupported,
  loadSavedDevices,
  parseRawUserPacket,
  persistSavedDevices,
  SIMULATOR_PROJECTORS,
} from './remote/bluetoothService';
import {
  applyProjectorAction,
  describeRemoteAction,
  INITIAL_PROJECTOR_STATE,
} from './remote/projectorReducer';
import {
  AppTab,
  BluetoothConnectionState,
  BluetoothProtocolId,
  CommandLogEntry,
  NativeBluetoothDeviceInfo,
  ParsedVoiceCommand,
  PayloadFormatId,
  ProjectorState,
  RemoteAction,
  SavedBluetoothDevice,
} from './remote/types';
import { useVietnameseVoice } from './remote/useVietnameseVoice';
import { RemotePad } from './remote/components/RemotePad';
import { ProjectorPreview } from './remote/components/ProjectorPreview';
import { VoicePanel } from './remote/components/VoicePanel';
import { OpticsPanel } from './remote/components/OpticsPanel';
import { SourcesAppsPanel } from './remote/components/SourcesAppsPanel';
import { BluetoothPanel } from './remote/components/BluetoothPanel';
import { VirtualKeyboard } from './remote/components/VirtualKeyboard';
import { ProjectorReceiverView } from './remote/components/ProjectorReceiverView';
import { joinPairingRoom, sendPairedCommand } from './remote/pairingService';
import {
  connectNativeHidDevice,
  disconnectNativeHidDevice,
  getNativeBondedDevices,
  isNativeApkRuntime,
  makeNativePhoneDiscoverable,
  openNativeBluetoothSettings,
  sendNativeHidAction,
  startNativeBluetoothDiscovery,
  subscribeNativeHidEvents,
} from './remote/nativeAndroidHid';

const NAV_TABS: {
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'remote', label: 'Điều khiển', shortLabel: 'Điều khiển', icon: Gamepad2 },
  { id: 'keyboard', label: 'Bàn phím', shortLabel: 'Bàn phím', icon: Keyboard },
  { id: 'optics', label: 'Hình ảnh', shortLabel: 'Hình ảnh', icon: SlidersHorizontal },
  { id: 'sources', label: 'Nguồn & Ứng dụng', shortLabel: 'Nguồn phát', icon: Tv },
  { id: 'bluetooth', label: 'Bluetooth', shortLabel: 'Bluetooth', icon: Bluetooth },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('remote');
  const [receiverMode, setReceiverMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('receiver') === '1';
  });
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [voiceFeedbackEnabled, setVoiceFeedbackEnabled] = useState(true);
  const [dictationStopSignal, setDictationStopSignal] = useState(0);
  const [savedDevices, setSavedDevices] = useState<SavedBluetoothDevice[]>(() =>
    loadSavedDevices()
  );
  const [isNativeApk] = useState<boolean>(() => isNativeApkRuntime());
  const [nativeDevices, setNativeDevices] = useState<NativeBluetoothDeviceInfo[]>(() =>
    isNativeApkRuntime() ? getNativeBondedDevices() : []
  );
  const [isNativeScanning, setIsNativeScanning] = useState(false);

  const [connection, setConnection] = useState<BluetoothConnectionState>(() => {
    const initialList = loadSavedDevices();
    const defaultDevice = initialList[0] ?? SIMULATOR_PROJECTORS[0];
    return {
      status: 'connected',
      mode: 'simulator',
      device: defaultDevice,
      errorMessage: null,
      warningMessage: null,
      protocolId: defaultDevice.protocolId,
      payloadFormat: 'android-keyevent',
      customServiceUuid: '0000ffe0-0000-1000-8000-00805f9b34fb',
      customWriteCharUuid: '0000ffe1-0000-1000-8000-00805f9b34fb',
      bleSupported: isWebBluetoothSupported(),
      discoveredChars: [],
      activeWriteCharUuid: null,
      lastRxMessage: null,
      pairingCode: null,
    };
  });

  const [projector, setProjector] = useState<ProjectorState>(INITIAL_PROJECTOR_STATE);
  const [commandLog, setCommandLog] = useState<CommandLogEntry[]>([]);

  const warmupTimerRef = useRef<number | null>(null);
  const autofocusTimerRef = useRef<number | null>(null);
  const connectionRef = useRef(connection);

  useEffect(() => {
    connectionRef.current = connection;
  }, [connection]);

  // Complete lamp warm-up animation after turning on
  useEffect(() => {
    if (!projector.warmingUp) return;
    if (warmupTimerRef.current) window.clearTimeout(warmupTimerRef.current);
    warmupTimerRef.current = window.setTimeout(() => {
      setProjector((prev) =>
        prev.warmingUp
          ? {
              ...prev,
              warmingUp: false,
              lastOsdMessage: 'Máy chiếu đã sẵn sàng',
              lastOsdTimestamp: Date.now(),
            }
          : prev
      );
    }, 1100);
    return () => {
      if (warmupTimerRef.current) window.clearTimeout(warmupTimerRef.current);
    };
  }, [projector.warmingUp]);

  // Complete autofocus calibration reticle after 1.1s
  useEffect(() => {
    if (!projector.autoFocusing) return;
    if (autofocusTimerRef.current) window.clearTimeout(autofocusTimerRef.current);
    autofocusTimerRef.current = window.setTimeout(() => {
      setProjector((prev) =>
        prev.autoFocusing
          ? {
              ...prev,
              autoFocusing: false,
              focus: 50,
              lastOsdMessage: 'Đã lấy nét tự động sắc nét',
              lastOsdTimestamp: Date.now(),
            }
          : prev
      );
    }, 1100);
    return () => {
      if (autofocusTimerRef.current) window.clearTimeout(autofocusTimerRef.current);
    };
  }, [projector.autoFocusing]);

  // Sleep timer auto-power-off watcher
  useEffect(() => {
    if (!projector.sleepTimerEndsAt || !projector.power) return;
    const id = window.setInterval(() => {
      if (projector.sleepTimerEndsAt && Date.now() >= projector.sleepTimerEndsAt) {
        setProjector((prev) => ({
          ...prev,
          power: false,
          warmingUp: false,
          sleepTimerMinutes: null,
          sleepTimerEndsAt: null,
          lastOsdMessage: 'Đã tự động tắt máy chiếu theo hẹn giờ',
          lastOsdTimestamp: Date.now(),
        }));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [projector.sleepTimerEndsAt, projector.power]);

  // Cleanup BLE & native HID connection on unmount
  useEffect(() => {
    return () => {
      bluetoothManager.disconnect();
      disconnectNativeHidDevice();
    };
  }, []);

  // Subscribe to native Android APK BluetoothHidDevice events when running inside APK
  useEffect(() => {
    if (!isNativeApk) return;
    setNativeDevices(getNativeBondedDevices());
    const unsubscribe = subscribeNativeHidEvents((ev) => {
      if (ev.type === 'device_found' && ev.device) {
        setNativeDevices((prev) => {
          const exists = prev.some((d) => d.address === ev.device!.address);
          return exists
            ? prev.map((d) => (d.address === ev.device!.address ? ev.device! : d))
            : [ev.device!, ...prev];
        });
      } else if (ev.type === 'discovery_finished') {
        setIsNativeScanning(false);
      } else if (ev.type === 'bonding' || ev.type === 'connecting') {
        setConnection((prev) => ({
          ...prev,
          status: 'connecting',
          errorMessage: null,
          warningMessage:
            ev.type === 'bonding'
              ? 'Đang ghép đôi Bluetooth với máy chiếu — hãy chọn Chấp nhận / Pair trên màn hình máy chiếu.'
              : null,
        }));
      } else if (ev.type === 'connected' && ev.device) {
        const hidSaved: SavedBluetoothDevice = {
          id: `hid-${ev.device.address}`,
          name: ev.device.name,
          model: `Bluetooth HID · ${ev.device.address}`,
          mode: 'native-hid',
          protocolId: connectionRef.current.protocolId,
          lastConnectedAt: Date.now(),
        };
        setSavedDevices((prev) => {
          const next = [hidSaved, ...prev.filter((d) => d.id !== hidSaved.id)];
          persistSavedDevices(next);
          return next;
        });
        setConnection((prev) => ({
          ...prev,
          status: 'connected',
          mode: 'native-hid',
          device: hidSaved,
          pairingCode: null,
          errorMessage: null,
          warningMessage: null,
        }));
      } else if (ev.type === 'disconnected') {
        setConnection((prev) =>
          prev.mode === 'native-hid'
            ? {
                ...prev,
                status: 'disconnected',
                mode: 'none',
                errorMessage: 'Máy chiếu Bluetooth HID đã ngắt kết nối.',
              }
            : prev
        );
      } else if (ev.type === 'error' && ev.message) {
        setIsNativeScanning(false);
        setConnection((prev) => ({
          ...prev,
          status: prev.device ? 'connected' : 'error',
          errorMessage: ev.message ?? null,
        }));
      }
    });
    return unsubscribe;
  }, [isNativeApk]);

  const dispatchRemoteAction = useCallback(
    (
      action: RemoteAction,
      source: 'button' | 'voice' | 'touchpad' | 'macro' | 'keyboard' = 'button',
      voiceText?: string
    ) => {
      setProjector((prev) => applyProjectorAction(prev, action));

      const payloadFormat = connectionRef.current.payloadFormat;
      const activeMode = connectionRef.current.mode;
      const activePairingCode = connectionRef.current.pairingCode;
      const isNativeHid = activeMode === 'native-hid';
      const isReal = activeMode === 'real-ble' || activeMode === 'real-serial';
      const isWifiPair = activeMode === 'wifi-pair' && Boolean(activePairingCode);

      // Avoid flooding packet log on continuous pointer drag or live keystroke buffer sync
      if (action.type === 'TOUCHPAD_MOVE' || action.type === 'KEYBOARD_TEXT_SYNC') {
        const packet = encodeProjectorAction(action, payloadFormat);
        if (isNativeHid && action.type === 'TOUCHPAD_MOVE') {
          sendNativeHidAction(action);
        } else if (isReal) {
          void bluetoothManager.sendPacket(packet);
        } else if (isWifiPair && activePairingCode) {
          void sendPairedCommand(activePairingCode, action, describeRemoteAction(action));
        }
        return;
      }

      const packet = encodeProjectorAction(action, payloadFormat);
      const label = describeRemoteAction(action);

      const appendEntry = (delivered: boolean) => {
        const entry: CommandLogEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
          source,
          label,
          voiceText,
          packetAscii: packet.ascii,
          packetHex: packet.hex,
          transport: isNativeHid
            ? 'native-hid'
            : isReal
              ? 'real-ble'
              : isWifiPair
                ? 'wifi-pair'
                : activeMode === 'simulator'
                  ? 'simulator'
                  : 'offline',
          delivered,
        };
        setCommandLog((prev) => [entry, ...prev].slice(0, 40));
      };

      if (isNativeHid) {
        const ok = sendNativeHidAction(action);
        appendEntry(ok);
      } else if (isReal) {
        void bluetoothManager.sendPacket(packet).then((ok) => appendEntry(ok));
      } else if (isWifiPair && activePairingCode) {
        void sendPairedCommand(activePairingCode, action, label, voiceText).then((ok) =>
          appendEntry(ok)
        );
      } else {
        appendEntry(activeMode === 'simulator');
      }
    },
    []
  );

  const handleParsedVoiceCommand = useCallback(
    (parsed: ParsedVoiceCommand) => {
      if (parsed.matched && parsed.action) {
        dispatchRemoteAction(parsed.action, 'voice', parsed.rawText);
      } else {
        setProjector((prev) => ({
          ...prev,
          lastOsdMessage: parsed.label,
          lastOsdTimestamp: Date.now(),
        }));
      }
    },
    [dispatchRemoteAction]
  );

  const voice = useVietnameseVoice({
    onCommand: handleParsedVoiceCommand,
    voiceFeedbackEnabled,
  });

  const handleToggleCommandVoice = useCallback(() => {
    if (!voice.isListening) {
      setDictationStopSignal((n) => n + 1);
    }
    voice.toggleListening();
  }, [voice]);

  // Real Web Bluetooth GATT Scan & Pair
  const handleScanRealBluetooth = useCallback(async (namePrefix?: string) => {
    setConnection((prev) => ({
      ...prev,
      status: 'scanning',
      errorMessage: null,
      warningMessage: null,
    }));

    try {
      const { device, discoveredChars, activeWriteCharUuid, warning } =
        await bluetoothManager.connectRealBle(
          connectionRef.current.protocolId,
          connectionRef.current.customServiceUuid,
          connectionRef.current.customWriteCharUuid,
          () => {
            setConnection((prev) => ({
              ...prev,
              status: 'disconnected',
              mode: 'none',
              discoveredChars: [],
              activeWriteCharUuid: null,
              errorMessage: 'Thiết bị Bluetooth đã ngắt kết nối.',
            }));
          },
          (rxMsg) => {
            setConnection((prev) => ({ ...prev, lastRxMessage: rxMsg }));
          },
          namePrefix
        );

      setSavedDevices((prev) => {
        const next = [device, ...prev.filter((d) => d.id !== device.id)];
        persistSavedDevices(next);
        return next;
      });

      setConnection((prev) => ({
        ...prev,
        status: 'connected',
        mode: 'real-ble',
        device,
        discoveredChars,
        activeWriteCharUuid,
        errorMessage: null,
        warningMessage: warning ?? null,
        lastRxMessage: null,
        pairingCode: null,
      }));
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối Bluetooth. Vui lòng kiểm tra Bluetooth trên điện thoại.';
      setConnection((prev) => ({
        ...prev,
        status: prev.device ? 'connected' : 'error',
        errorMessage: msg,
      }));
    }
  }, []);

  const handleConnectSerialSpp = useCallback(async () => {
    setConnection((prev) => ({
      ...prev,
      status: 'scanning',
      errorMessage: null,
      warningMessage: null,
    }));
    try {
      const { device } = await bluetoothManager.connectRealSerial(9600);
      setSavedDevices((prev) => {
        const next = [device, ...prev.filter((d) => d.id !== device.id)];
        persistSavedDevices(next);
        return next;
      });
      setConnection((prev) => ({
        ...prev,
        status: 'connected',
        mode: 'real-serial',
        device,
        discoveredChars: [],
        activeWriteCharUuid: null,
        errorMessage: null,
        warningMessage: null,
        pairingCode: null,
      }));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể mở cổng Bluetooth Serial (SPP).';
      setConnection((prev) => ({
        ...prev,
        status: prev.device ? 'connected' : 'error',
        errorMessage: msg,
      }));
    }
  }, []);

  const handleJoinPairingCode = useCallback(async (rawCode: string) => {
    const cleanCode = rawCode.replace(/\D/g, '').slice(0, 6);
    setConnection((prev) => ({
      ...prev,
      status: 'connecting',
      errorMessage: null,
      warningMessage: null,
    }));

    try {
      await joinPairingRoom(cleanCode, 'Điện thoại điều khiển');
      void bluetoothManager.disconnect();

      const pairedDevice: SavedBluetoothDevice = {
        id: `pair-${cleanCode}`,
        name: `Màn chiếu ${cleanCode.slice(0, 3)} ${cleanCode.slice(3)}`,
        model: 'Ghép đôi không dây trực tiếp',
        mode: 'wifi-pair',
        protocolId: connectionRef.current.protocolId,
        lastConnectedAt: Date.now(),
      };

      setSavedDevices((prev) => {
        const next = [pairedDevice, ...prev.filter((d) => d.id !== pairedDevice.id)];
        persistSavedDevices(next);
        return next;
      });

      setConnection((prev) => ({
        ...prev,
        status: 'connected',
        mode: 'wifi-pair',
        device: pairedDevice,
        pairingCode: cleanCode,
        discoveredChars: [],
        activeWriteCharUuid: null,
        errorMessage: null,
        warningMessage: null,
        lastRxMessage: null,
      }));
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối tới mã ghép đôi. Hãy kiểm tra màn chiếu vẫn đang mở.';
      setConnection((prev) => ({
        ...prev,
        status: prev.device ? 'connected' : 'error',
        errorMessage: msg,
      }));
    }
  }, []);

  const handleRefreshNativeBonded = useCallback(() => {
    setNativeDevices(getNativeBondedDevices());
  }, []);

  const handleScanNativeHid = useCallback(() => {
    setConnection((prev) => ({ ...prev, errorMessage: null, warningMessage: null }));
    setNativeDevices(getNativeBondedDevices());
    const started = startNativeBluetoothDiscovery();
    setIsNativeScanning(started);
  }, []);

  const handleConnectNativeHid = useCallback((device: NativeBluetoothDeviceInfo) => {
    void bluetoothManager.disconnect();
    setConnection((prev) => ({
      ...prev,
      status: 'connecting',
      errorMessage: null,
      warningMessage: null,
    }));
    connectNativeHidDevice(device.address);
  }, []);

  const handleSelectSavedDevice = useCallback(
    (device: SavedBluetoothDevice) => {
      if (device.mode === 'native-hid') {
        const addr = device.id.replace('hid-', '');
        if (isNativeApk && addr) {
          handleConnectNativeHid({ name: device.name, address: addr, bonded: true });
        }
        return;
      }
      if (device.mode === 'real-ble') {
        void handleScanRealBluetooth();
        return;
      }
      if (device.mode === 'real-serial') {
        void handleConnectSerialSpp();
        return;
      }
      if (device.mode === 'wifi-pair') {
        const code = device.id.replace('pair-', '');
        if (/^\d{6}$/.test(code)) {
          void handleJoinPairingCode(code);
        }
        return;
      }
      void bluetoothManager.disconnect();
      disconnectNativeHidDevice();
      setConnection((prev) => ({
        ...prev,
        status: 'connected',
        mode: 'simulator',
        device,
        protocolId: device.protocolId,
        discoveredChars: [],
        activeWriteCharUuid: null,
        errorMessage: null,
        warningMessage: null,
        pairingCode: null,
      }));
    },
    [
      handleConnectNativeHid,
      handleConnectSerialSpp,
      handleJoinPairingCode,
      handleScanRealBluetooth,
      isNativeApk,
    ]
  );

  const handleDisconnect = useCallback(() => {
    void bluetoothManager.disconnect();
    disconnectNativeHidDevice();
    setConnection((prev) => ({
      ...prev,
      status: 'disconnected',
      mode: 'none',
      device: null,
      discoveredChars: [],
      activeWriteCharUuid: null,
      errorMessage: null,
      warningMessage: null,
      lastRxMessage: null,
      pairingCode: null,
    }));
  }, []);

  const handleChangeProtocol = useCallback((protocolId: BluetoothProtocolId) => {
    setConnection((prev) => ({ ...prev, protocolId }));
  }, []);

  const handleChangePayloadFormat = useCallback((payloadFormat: PayloadFormatId) => {
    setConnection((prev) => ({ ...prev, payloadFormat }));
  }, []);

  const handleChangeCustomUuids = useCallback(
    (customServiceUuid: string, customWriteCharUuid: string) => {
      setConnection((prev) => ({ ...prev, customServiceUuid, customWriteCharUuid }));
    },
    []
  );

  const handleSelectWriteChar = useCallback((charUuid: string) => {
    const ok = bluetoothManager.selectWriteCharacteristic(charUuid);
    if (ok) {
      setConnection((prev) => ({
        ...prev,
        activeWriteCharUuid: charUuid,
        warningMessage: null,
      }));
    }
  }, []);

  const handleSendRawTest = useCallback((raw: string, asHex: boolean) => {
    const packet = parseRawUserPacket(raw, asHex);
    if (!packet) {
      setConnection((prev) => ({
        ...prev,
        errorMessage: asHex
          ? 'Chuỗi HEX không hợp lệ. Hãy nhập dạng: AA 01 0D 0A.'
          : 'Vui lòng nhập nội dung lệnh.',
      }));
      return;
    }
    setConnection((prev) => ({ ...prev, errorMessage: null }));
    void bluetoothManager.sendPacket(packet).then((delivered) => {
      const entry: CommandLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        source: 'button',
        label: asHex ? `Gửi HEX thô` : `Gửi lệnh thô: ${raw}`,
        packetAscii: packet.ascii,
        packetHex: packet.hex,
        transport: 'real-ble',
        delivered,
      };
      setCommandLog((prev) => [entry, ...prev].slice(0, 40));
    });
  }, []);

  // Desktop keyboard navigation convenience
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        dispatchRemoteAction({ type: 'NAV_DIR', direction: 'up' });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        dispatchRemoteAction({ type: 'NAV_DIR', direction: 'down' });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        dispatchRemoteAction({ type: 'NAV_DIR', direction: 'left' });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        dispatchRemoteAction({ type: 'NAV_DIR', direction: 'right' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatchRemoteAction]);

  const activeDeviceName = connection.device?.name ?? 'Chưa chọn máy chiếu';
  const connectionLabel =
    connection.status === 'connected'
      ? connection.mode === 'native-hid'
        ? 'Bluetooth HID (APK)'
        : connection.mode === 'real-ble'
          ? 'Bluetooth BLE thật'
          : connection.mode === 'real-serial'
            ? 'Bluetooth Serial thật'
            : connection.mode === 'wifi-pair'
              ? 'Ghép đôi không dây'
              : 'Mô phỏng Bluetooth'
      : 'Chưa kết nối';

  if (receiverMode) {
    return <ProjectorReceiverView onExit={() => setReceiverMode(false)} />;
  }

  return (
    <div className="min-h-dvh w-full bg-[#0B0C0E] text-[#F3F4F6] flex flex-col">
      {/* Top Bar: Clean 3-Zone Contract on Desktop, Compact 52px App Bar on Mobile */}
      <header className="sticky top-0 z-30 h-[52px] lg:h-[64px] bg-[#0B0C0E]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <span className="text-base sm:text-lg font-bold tracking-tight text-[#F3F4F6] whitespace-nowrap shrink-0">
            Chiếu Việt
          </span>

          {/* Zone 2: Clean Desktop Navigation Links (4 single-line items) */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#9CA3AF]"
          >
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#F3F4F6] border-[#F59E0B]'
                      : 'border-transparent hover:text-[#F3F4F6]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Bluetooth Connection Action */}
          <button
            type="button"
            onClick={() => setActiveTab('bluetooth')}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#191B20] border border-white/[0.1] hover:border-[#F59E0B]/55 text-xs font-medium text-[#F3F4F6] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[190px] sm:max-w-none"
          >
            {connection.status === 'connected' ? (
              <BluetoothConnected className="w-4 h-4 text-[#F59E0B] shrink-0" />
            ) : (
              <Bluetooth className="w-4 h-4 text-[#9CA3AF] shrink-0" />
            )}
            <span className="truncate">
              {connection.status === 'connected' ? activeDeviceName : 'Kết nối Bluetooth'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content Container: Mobile-first single-column -> 12-column Desktop Studio */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-24 lg:py-6">
        {/* Mobile Collapsible Live Screen Preview Strip */}
        <div className="lg:hidden mb-4">
          <button
            type="button"
            onClick={() => setMobilePreviewOpen((o) => !o)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#15171A] border border-white/[0.08] flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F3F4F6] truncate">
                {activeDeviceName}
              </div>
              <div className="text-[11px] text-[#9CA3AF] truncate">
                {connectionLabel} · {projector.power ? 'Đang bật' : 'Đang tắt'} · Loa{' '}
                {projector.muted ? 'Tắt' : `${projector.volume}%`} · Sáng {projector.brightness}%
              </div>
            </div>
            <span className="text-xs font-medium text-[#F59E0B] flex items-center gap-1 shrink-0 whitespace-nowrap">
              <span>{mobilePreviewOpen ? 'Ẩn màn chiếu' : 'Xem màn chiếu'}</span>
              {mobilePreviewOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {mobilePreviewOpen && (
            <div className="mt-3">
              <ProjectorPreview
                state={projector}
                deviceName={activeDeviceName}
                connectionLabel={connectionLabel}
                compact
              />
            </div>
          )}
        </div>

        {/* Desktop 12-Col Layout & Mobile Tabbed Views */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* Left Column: Always visible on Desktop, shown on 'remote' tab on Mobile */}
          <div
            className={`lg:col-span-5 xl:col-span-4 lg:sticky lg:top-[84px] ${
              activeTab === 'remote' ? 'block' : 'hidden lg:block'
            }`}
          >
            <RemotePad
              state={projector}
              onAction={(action, src) => dispatchRemoteAction(action, src ?? 'button')}
              isListening={voice.isListening}
              isProcessing={voice.isProcessing}
              audioLevel={voice.audioLevel}
              interimTranscript={voice.interimTranscript}
              onToggleVoice={handleToggleCommandVoice}
              onOpenKeyboard={() => setActiveTab('keyboard')}
            />
          </div>

          {/* Right Column: Live Projection Screen (Desktop) + Active Feature Panel */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5">
            {/* Full-Size Live Projection Preview on Desktop */}
            <div className="hidden lg:block">
              <ProjectorPreview
                state={projector}
                deviceName={activeDeviceName}
                connectionLabel={connectionLabel}
              />
            </div>

            {activeTab === 'remote' && (
              <VoicePanel
                browserSpeechSupported={voice.browserSpeechSupported}
                engine={voice.engine}
                onChangeEngine={voice.setEngine}
                isListening={voice.isListening}
                isProcessing={voice.isProcessing}
                continuousMode={voice.continuousMode}
                onToggleContinuous={() => voice.setContinuousMode((c) => !c)}
                voiceFeedbackEnabled={voiceFeedbackEnabled}
                onToggleVoiceFeedback={() => setVoiceFeedbackEnabled((v) => !v)}
                interimTranscript={voice.interimTranscript}
                lastResult={voice.lastResult}
                errorMessage={voice.errorMessage}
                onToggleVoice={handleToggleCommandVoice}
                onSubmitTextCommand={voice.submitTextCommand}
              />
            )}

            {activeTab === 'keyboard' && (
              <VirtualKeyboard
                onAction={(action, src) => dispatchRemoteAction(action, src ?? 'keyboard')}
                onBeforeStartDictation={() => {
                  if (voice.isListening) {
                    voice.stopListening();
                  }
                }}
                stopSignal={dictationStopSignal}
              />
            )}

            {activeTab === 'optics' && (
              <OpticsPanel
                state={projector}
                onAction={(action) => dispatchRemoteAction(action, 'button')}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesAppsPanel
                state={projector}
                onAction={(action, src) => dispatchRemoteAction(action, src ?? 'button')}
              />
            )}

            {activeTab === 'bluetooth' && (
              <BluetoothPanel
                connection={connection}
                savedDevices={savedDevices}
                commandLog={commandLog}
                isNativeApk={isNativeApk}
                nativeDevices={nativeDevices}
                isNativeScanning={isNativeScanning}
                onScanNativeHid={handleScanNativeHid}
                onRefreshNativeBonded={handleRefreshNativeBonded}
                onConnectNativeHid={handleConnectNativeHid}
                onMakePhoneDiscoverable={() => makeNativePhoneDiscoverable(120)}
                onOpenNativeBluetoothSettings={openNativeBluetoothSettings}
                onScanRealBluetooth={(namePrefix) => void handleScanRealBluetooth(namePrefix)}
                onConnectSerialSpp={() => void handleConnectSerialSpp()}
                onJoinPairingCode={handleJoinPairingCode}
                onOpenReceiverMode={() => setReceiverMode(true)}
                onSelectSavedDevice={handleSelectSavedDevice}
                onDisconnect={handleDisconnect}
                onChangeProtocol={handleChangeProtocol}
                onChangePayloadFormat={handleChangePayloadFormat}
                onChangeCustomUuids={handleChangeCustomUuids}
                onSelectWriteChar={handleSelectWriteChar}
                onSendRawTest={handleSendRawTest}
                onClearLog={() => setCommandLog([])}
              />
            )}
          </div>
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Anchor, 60px + safe-area) */}
      <nav
        aria-label="Thanh điều hướng di động"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0D0E11]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-[60px]">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer px-0.5 ${
                  active ? 'text-[#F59E0B]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
