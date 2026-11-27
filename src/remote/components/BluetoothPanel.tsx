import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bluetooth,
  BluetoothConnected,
  BluetoothSearching,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  Radio,
  Search,
  Send,
  Smartphone,
  Terminal,
  Trash2,
  Tv,
  Unplug,
  Usb,
  Wifi,
} from 'lucide-react';
import { BLUETOOTH_PROTOCOLS, getBluetoothDiagnostics } from '../bluetoothService';
import {
  ANDROID_BLE_RECEIVER_KOTLIN,
  ESP32_BLE_TO_HID_INO,
} from '../androidBridgeTemplates';
import {
  BluetoothConnectionState,
  BluetoothDiagnostics,
  BluetoothProtocolId,
  CommandLogEntry,
  NativeBluetoothDeviceInfo,
  PayloadFormatId,
  SavedBluetoothDevice,
} from '../types';

interface BluetoothPanelProps {
  connection: BluetoothConnectionState;
  savedDevices: SavedBluetoothDevice[];
  commandLog: CommandLogEntry[];
  isNativeApk: boolean;
  nativeDevices: NativeBluetoothDeviceInfo[];
  isNativeScanning: boolean;
  onScanNativeHid: () => void;
  onRefreshNativeBonded: () => void;
  onConnectNativeHid: (device: NativeBluetoothDeviceInfo) => void;
  onMakePhoneDiscoverable: () => void;
  onOpenNativeBluetoothSettings: () => void;
  onScanRealBluetooth: (namePrefix?: string) => void;
  onConnectSerialSpp: () => void;
  onJoinPairingCode: (code: string) => Promise<void>;
  onOpenReceiverMode: () => void;
  onSelectSavedDevice: (device: SavedBluetoothDevice) => void;
  onDisconnect: () => void;
  onChangeProtocol: (id: BluetoothProtocolId) => void;
  onChangePayloadFormat: (format: PayloadFormatId) => void;
  onChangeCustomUuids: (serviceUuid: string, writeCharUuid: string) => void;
  onSelectWriteChar: (charUuid: string) => void;
  onSendRawTest: (raw: string, asHex: boolean) => void;
  onClearLog: () => void;
}

const PAYLOAD_FORMATS: { id: PayloadFormatId; label: string; hint: string }[] = [
  { id: 'android-keyevent', label: 'Android KeyEvent / HID', hint: 'KEYCODE:19, KEYCODE:23, TEXT:...' },
  { id: 'ascii-standard', label: 'BLE ASCII (ESP32 / Bridge)', hint: 'PWR:ON, VOL:+5' },
  { id: 'pjlink', label: 'PJLink (Sony/BenQ/Optoma)', hint: '%1POWR 1, %1INPT 31' },
  { id: 'escvp21', label: 'ESC/VP21 (Epson)', hint: 'PWR ON, SOURCE 30' },
];

export const BluetoothPanel: React.FC<BluetoothPanelProps> = ({
  connection,
  savedDevices,
  commandLog,
  isNativeApk,
  nativeDevices,
  isNativeScanning,
  onScanNativeHid,
  onRefreshNativeBonded,
  onConnectNativeHid,
  onMakePhoneDiscoverable,
  onOpenNativeBluetoothSettings,
  onScanRealBluetooth,
  onConnectSerialSpp,
  onJoinPairingCode,
  onOpenReceiverMode,
  onSelectSavedDevice,
  onDisconnect,
  onChangeProtocol,
  onChangePayloadFormat,
  onChangeCustomUuids,
  onSelectWriteChar,
  onSendRawTest,
  onClearLog,
}) => {
  const [diag, setDiag] = useState<BluetoothDiagnostics | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedReceiverUrl, setCopiedReceiverUrl] = useState(false);
  const [rawInput, setRawInput] = useState('');
  const [rawAsHex, setRawAsHex] = useState(false);
  const [bleNameFilter, setBleNameFilter] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [bridgeCodeOpen, setBridgeCodeOpen] = useState(false);
  const [bridgeTab, setBridgeTab] = useState<'android-kt' | 'esp32-hid'>('android-kt');
  const [copiedBridgeCode, setCopiedBridgeCode] = useState(false);
  const [pairCodeInput, setPairCodeInput] = useState('');
  const [isJoiningPair, setIsJoiningPair] = useState(false);

  useEffect(() => {
    void getBluetoothDiagnostics().then(setDiag);
  }, []);

  const isScanning = connection.status === 'scanning' || connection.status === 'connecting';
  const isRealConnected =
    connection.status === 'connected' &&
    (connection.mode === 'real-ble' || connection.mode === 'real-serial');
  const isWifiPaired =
    connection.status === 'connected' && connection.mode === 'wifi-pair';

  const handleCopyDirectUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const handleCopyReceiverUrl = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('receiver', '1');
      await navigator.clipboard.writeText(url.toString());
      setCopiedReceiverUrl(true);
      window.setTimeout(() => setCopiedReceiverUrl(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const activeBridgeSource =
    bridgeTab === 'android-kt' ? ANDROID_BLE_RECEIVER_KOTLIN : ESP32_BLE_TO_HID_INO;
  const activeBridgeFilename =
    bridgeTab === 'android-kt'
      ? 'AndroidBleProjectorReceiver.kt'
      : 'esp32_projector_ble_hid_bridge.ino';

  const handleCopyBridgeCode = async () => {
    try {
      await navigator.clipboard.writeText(activeBridgeSource);
      setCopiedBridgeCode(true);
      window.setTimeout(() => setCopiedBridgeCode(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadBridgeCode = () => {
    const blob = new Blob([activeBridgeSource], { type: 'text/plain;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = activeBridgeFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
  };

  const handleRawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawInput.trim()) return;
    onSendRawTest(rawInput.trim(), rawAsHex);
    setRawInput('');
  };

  const handlePairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = pairCodeInput.replace(/\D/g, '').slice(0, 6);
    if (digits.length !== 6 || isJoiningPair) return;
    setIsJoiningPair(true);
    try {
      await onJoinPairingCode(digits);
      setPairCodeInput('');
    } finally {
      setIsJoiningPair(false);
    }
  };

  return (
    <section
      aria-label="Kết nối Bluetooth và ghép đôi máy chiếu"
      className="rounded-3xl bg-[#15171A] border border-white/[0.08] p-4 sm:p-5 flex flex-col gap-5"
    >
      {/* Active Connection Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#F3F4F6]">
            Kết nối Máy Chiếu (Ghép đôi &amp; Bluetooth)
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            {connection.status === 'connected' && connection.device
              ? `${connection.device.name} · ${
                  connection.mode === 'native-hid'
                    ? 'Đang kết nối Bluetooth HID bản địa (APK)'
                    : connection.mode === 'real-ble'
                      ? 'Đang kết nối Bluetooth BLE thật'
                      : connection.mode === 'real-serial'
                        ? 'Đang kết nối Bluetooth Serial SPP thật'
                        : connection.mode === 'wifi-pair'
                          ? `Đang ghép đôi không dây (Mã ${connection.pairingCode ?? ''})`
                          : 'Đang dùng chế độ mô phỏng'
                }`
              : isNativeApk
                ? 'Chọn máy chiếu Android trong danh sách Bluetooth HID bản địa bên dưới để kết nối trực tiếp'
                : 'Ghép đôi không dây qua Mã 6 số hoặc quét Bluetooth BLE / Serial SPP'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isNativeApk ? (
            <button
              type="button"
              onClick={onScanNativeHid}
              disabled={isNativeScanning}
              className="min-h-[44px] px-4 rounded-xl bg-[#F59E0B] text-[#0B0C0E] text-xs font-semibold flex items-center gap-2 hover:bg-[#FBBF24] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isNativeScanning ? (
                <BluetoothSearching className="w-4 h-4 animate-pulse" />
              ) : (
                <Bluetooth className="w-4 h-4" />
              )}
              <span>{isNativeScanning ? 'Đang quét máy chiếu...' : 'Quét máy chiếu Bluetooth'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onScanRealBluetooth(bleNameFilter)}
              disabled={isScanning}
              className="min-h-[44px] px-4 rounded-xl bg-[#F59E0B] text-[#0B0C0E] text-xs font-semibold flex items-center gap-2 hover:bg-[#FBBF24] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isScanning ? (
                <BluetoothSearching className="w-4 h-4 animate-pulse" />
              ) : (
                <Bluetooth className="w-4 h-4" />
              )}
              <span>{isScanning ? 'Đang quét BLE...' : 'Quét Bluetooth BLE'}</span>
            </button>
          )}

          {!isNativeApk && diag?.serialSupported && (
            <button
              type="button"
              onClick={onConnectSerialSpp}
              className="min-h-[44px] px-3.5 rounded-xl hardware-key text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Usb className="w-4 h-4 text-[#F59E0B]" />
              <span>Bluetooth Serial (SPP)</span>
            </button>
          )}

          {connection.status === 'connected' && (
            <button
              type="button"
              onClick={onDisconnect}
              className="min-h-[44px] px-3.5 rounded-xl hardware-key text-xs font-medium text-[#FCA5A5] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Unplug className="w-4 h-4" />
              <span>Ngắt kết nối</span>
            </button>
          )}
        </div>
      </div>

      {/* Native Android APK Bluetooth HID Direct Projector Connection Panel */}
      {isNativeApk ? (
        <div className="rounded-2xl bg-[#101215] border border-[#F59E0B]/40 p-4 flex flex-col gap-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-[#FCD34D] flex items-center gap-2">
                <BluetoothConnected className="w-4 h-4 shrink-0" />
                <span>Bluetooth HID bản địa (Đang chạy trong APK Android)</span>
              </div>
              <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">
                Điện thoại đang giả lập Remote + Bàn phím + Chuột Bluetooth HID thật. Chạm vào tên
                máy chiếu Android bên dưới để kết nối trực tiếp (không cần cài gì lên máy chiếu).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onMakePhoneDiscoverable}
              className="min-h-[40px] px-3 rounded-xl hardware-key text-xs font-medium text-[#FCD34D] cursor-pointer whitespace-nowrap"
            >
              Cho máy chiếu tìm thấy điện thoại
            </button>
            <button
              type="button"
              onClick={onRefreshNativeBonded}
              className="min-h-[40px] px-3 rounded-xl hardware-key text-xs font-medium text-[#E5E7EB] cursor-pointer whitespace-nowrap"
            >
              Làm mới danh sách đã ghép
            </button>
            <button
              type="button"
              onClick={onOpenNativeBluetoothSettings}
              className="min-h-[40px] px-3 rounded-xl hardware-key text-xs font-medium text-[#9CA3AF] cursor-pointer whitespace-nowrap"
            >
              Cài đặt Bluetooth Android
            </button>
          </div>

          {nativeDevices.length === 0 ? (
            <div className="rounded-xl hardware-well p-3.5 text-xs text-[#9CA3AF] text-center">
              Chưa thấy thiết bị Bluetooth nào. Nhấn <strong>Quét máy chiếu Bluetooth</strong> ở
              trên hoặc ghép đôi trước trong Cài đặt Bluetooth Android.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] rounded-xl hardware-well overflow-hidden max-h-64 overflow-y-auto">
              {nativeDevices.map((dev) => {
                const isConnected =
                  connection.status === 'connected' &&
                  connection.mode === 'native-hid' &&
                  connection.device?.id === `hid-${dev.address}`;
                return (
                  <button
                    key={dev.address}
                    type="button"
                    onClick={() => onConnectNativeHid(dev)}
                    className="w-full min-h-[56px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F3F4F6] truncate">{dev.name}</div>
                      <div className="text-[11px] font-mono text-[#9CA3AF] truncate tabular-nums">
                        {dev.address} · {dev.bonded ? 'Đã ghép trên máy' : 'Tìm thấy xung quanh'}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        isConnected ? 'text-[#F59E0B]' : 'text-[#FCD34D]'
                      }`}
                    >
                      {isConnected ? 'Đang điều khiển' : 'Kết nối HID'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#101215] border border-[#F59E0B]/35 p-3.5 flex flex-col gap-2 text-xs text-[#D1D5DB] leading-relaxed">
          <div className="font-semibold text-[#FCD34D] flex items-center gap-2">
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>Đã sẵn sàng đóng gói file APK (Android Bluetooth HID bản địa)</span>
          </div>
          <p>
            Mã nguồn Android APK bản địa (<code className="font-mono text-[#FCD34D]">android/</code>{' '}
            + workflow tự động xuất APK trên GitHub Actions) đã được tích hợp sẵn API{' '}
            <code className="font-mono text-[#FCD34D]">BluetoothHidDevice</code>. Khi biên dịch ra{' '}
            <strong className="text-[#F3F4F6]">app-debug.apk</strong> và cài lên điện thoại Android,
            ứng dụng sẽ tự mở khóa chế độ <strong className="text-[#F3F4F6]">Bluetooth HID bản địa</strong>{' '}
            để quét và kết nối trực tiếp vào Bluetooth có sẵn của máy chiếu Android như remote thật.
          </p>
        </div>
      )}

      {/* Optional BLE Device Name Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={bleNameFilter}
            onChange={(e) => setBleNameFilter(e.target.value)}
            placeholder="Lọc tên thiết bị BLE khi quét (tùy chọn, VD: ChieuViet, HY300, Wanbo...)"
            className="w-full min-h-[42px] rounded-xl bg-[#0D0E11] border border-white/[0.08] pl-9 pr-3 text-xs text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-[#F59E0B]/70"
          />
        </div>
        {bleNameFilter && (
          <button
            type="button"
            onClick={() => setBleNameFilter('')}
            className="min-h-[42px] px-3 rounded-xl hardware-key text-xs text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
          >
            Xóa lọc
          </button>
        )}
      </div>

      {/* Honest Explanation: Android Projector Bluetooth vs Web App Sandbox */}
      <div className="rounded-2xl bg-[#111317] border border-[#F59E0B]/30 p-3.5 flex flex-col gap-2 text-xs text-[#D1D5DB] leading-relaxed">
        <div className="font-semibold text-[#FCD34D] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Lưu ý kỹ thuật khi kết nối Máy chiếu Android đã bật Bluetooth</span>
        </div>
        <p>
          Máy chiếu chạy Android khi bật Bluetooth mặc định đóng vai trò{' '}
          <strong className="text-[#F3F4F6]">máy chủ chờ Remote Bluetooth HID / loa Classic</strong>.
          Trình duyệt web trên điện thoại (Chrome/Safari) bị hệ điều hành khóa quyền giả lập Remote
          Bluetooth HID (<code className="font-mono text-[#FCD34D]">BluetoothHidDevice</code>) và
          không thể quét Bluetooth Classic — nên một trang web thuần không thể tự ghép thẳng vào
          Bluetooth mặc định của máy chiếu Android.
        </p>
        <p className="text-[#9CA3AF]">
          Bạn có <strong className="text-[#F3F4F6]">2 cách kết nối thật ngay</strong>: (1){' '}
          <strong className="text-[#F3F4F6]">Ghép đôi Mã 6 số</strong> ngay bên dưới (chạy luôn trên
          trình duyệt máy chiếu Android, không cần cài app), hoặc (2) dùng{' '}
          <strong className="text-[#F3F4F6]">Bluetooth BLE thật</strong> với dịch vụ BLE Receiver
          cài trên máy chiếu Android / mạch ESP32 BLE→HID (có sẵn mã nguồn tải ngay ở mục phía dưới).
        </p>
      </div>

      {/* Direct 6-Digit Wireless Pairing (Phone <-> Smart Projector / Laptop HDMI) */}
      <div className="rounded-2xl bg-[#101215] border border-white/[0.08] p-4 flex flex-col gap-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-[#F3F4F6] flex items-center gap-2">
              <Wifi className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span>Cách 1 (Nhanh nhất): Ghép đôi trực tiếp qua Mã 6 số</span>
            </div>
            <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">
              Mở link màn chiếu trên trình duyệt của máy chiếu Android để nhận mã 6 số, sau đó nhập
              mã trên điện thoại này để điều khiển &amp; gõ giọng nói tức thì.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyReceiverUrl()}
              className="min-h-[42px] px-3 rounded-xl hardware-key text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedReceiverUrl ? (
                <Check className="w-3.5 h-3.5 text-[#F59E0B]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#9CA3AF]" />
              )}
              <span>{copiedReceiverUrl ? 'Đã chép link màn chiếu' : 'Chép link cho máy chiếu'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenReceiverMode}
              className="min-h-[42px] px-3.5 rounded-xl hardware-key text-xs font-semibold text-[#FCD34D] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Tv className="w-4 h-4" />
              <span>Mở màn chiếu nhận lệnh</span>
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handlePairSubmit(e)} className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Smartphone className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              inputMode="numeric"
              maxLength={7}
              value={pairCodeInput}
              onChange={(e) => setPairCodeInput(e.target.value.replace(/[^\d\s]/g, '').slice(0, 7))}
              placeholder="Nhập mã 6 số trên màn chiếu (VD: 482910)"
              className="w-full min-h-[44px] rounded-xl bg-[#0B0C0E] border border-white/[0.1] pl-9 pr-3 font-mono text-sm tracking-wider text-[#F3F4F6] placeholder:text-[#6B7280] placeholder:font-sans placeholder:tracking-normal placeholder:text-xs tabular-nums focus:outline-none focus:border-[#F59E0B]/70"
            />
          </div>
          <button
            type="submit"
            disabled={pairCodeInput.replace(/\D/g, '').length !== 6 || isJoiningPair}
            className="min-h-[44px] px-4 rounded-xl bg-[#F59E0B] text-[#0B0C0E] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#FBBF24] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Wifi className="w-4 h-4" />
            <span>{isJoiningPair ? 'Đang ghép đôi...' : 'Kết nối màn chiếu'}</span>
          </button>
        </form>

        {isWifiPaired && connection.pairingCode && (
          <div className="rounded-xl bg-[#F59E0B]/12 border border-[#F59E0B]/35 px-3 py-2 text-xs text-[#FCD34D] flex items-center justify-between gap-2">
            <span>
              Đang điều khiển trực tiếp màn chiếu mã{' '}
              <strong className="font-mono tracking-widest tabular-nums">
                {connection.pairingCode.slice(0, 3)} {connection.pairingCode.slice(3)}
              </strong>
            </span>
            <span className="text-[11px] text-[#F59E0B] font-medium shrink-0">Trực tuyến</span>
          </div>
        )}
      </div>

      {/* Real Environment Diagnostics (Why real Bluetooth succeeds or gets blocked) */}
      {diag && (
        <div className="rounded-2xl hardware-well p-3.5 flex flex-col gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[#D1D5DB]">
            <span>
              Web Bluetooth:{' '}
              <strong className={diag.bleSupported ? 'text-[#F59E0B]' : 'text-[#FCA5A5]'}>
                {diag.bleSupported ? 'Có hỗ trợ' : 'Chưa hỗ trợ'}
              </strong>
            </span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span>
              Môi trường:{' '}
              <strong className={diag.inIframe ? 'text-[#FCA5A5]' : 'text-[#F59E0B]'}>
                {diag.inIframe ? 'Đang trong khung nhúng (iframe)' : 'Tab trình duyệt trực tiếp'}
              </strong>
            </span>
            {diag.adapterAvailable !== null && (
              <>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span>
                  Bộ phát BT:{' '}
                  <strong className={diag.adapterAvailable ? 'text-[#F59E0B]' : 'text-[#FCA5A5]'}>
                    {diag.adapterAvailable ? 'Sẵn sàng' : 'Đang tắt / Không thấy'}
                  </strong>
                </span>
              </>
            )}
          </div>

          {diag.inIframe && (
            <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
              <p className="text-[#FCA5A5] leading-relaxed flex-1 min-w-[220px]">
                Trình duyệt luôn chặn Web Bluetooth khi chạy trong khung xem trước nhúng. Để ghép
                nối máy chiếu thật, hãy sao chép đường link này và mở trực tiếp trên{' '}
                <strong className="text-[#F3F4F6]">Chrome / Edge Android</strong>.
              </p>
              <button
                type="button"
                onClick={() => void handleCopyDirectUrl()}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1F232A] border border-[#F59E0B]/45 text-xs font-semibold text-[#FCD34D] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Đã sao chép link' : 'Sao chép link mở Chrome'}</span>
              </button>
            </div>
          )}

          {diag.isIos && !diag.bleSupported && (
            <p className="text-[#FCA5A5] pt-2 border-t border-white/[0.06] leading-relaxed">
              Safari trên iPhone/iPad chưa hỗ trợ Web Bluetooth của Apple. Để kết nối máy chiếu
              BLE thật trên iOS, hãy mở link ứng dụng bằng trình duyệt{' '}
              <strong className="text-[#F3F4F6]">Bluefy</strong> (App Store) hoặc dùng điện thoại
              Android với Chrome.
            </p>
          )}
        </div>
      )}

      {/* Error & Warning Messages */}
      {connection.errorMessage && (
        <div className="rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 p-3.5 text-xs text-[#FCA5A5] flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="leading-relaxed">{connection.errorMessage}</div>
        </div>
      )}

      {connection.warningMessage && (
        <div className="rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/35 p-3.5 text-xs text-[#FCD34D] flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="leading-relaxed">{connection.warningMessage}</div>
        </div>
      )}

      {/* Real Connected GATT Characteristic Inspector & Raw Command Tester */}
      {isRealConnected && (
        <div className="rounded-2xl bg-[#101215] border border-[#F59E0B]/30 p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FCD34D]">
              <Terminal className="w-4 h-4" />
              <span>Kênh GATT &amp; Kiểm thử lệnh thật</span>
            </div>
            {connection.lastRxMessage && (
              <span className="text-[11px] font-mono text-[#9CA3AF] truncate max-w-[60%]">
                RX: {connection.lastRxMessage}
              </span>
            )}
          </div>

          {connection.discoveredChars.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-[#9CA3AF]">
                Đã tìm thấy {connection.discoveredChars.length} đặc tính GATT trên thiết bị — chạm
                để chọn kênh ghi lệnh:
              </div>
              <div className="max-h-36 overflow-y-auto divide-y divide-white/[0.05] rounded-xl bg-[#0B0C0E] border border-white/[0.06]">
                {connection.discoveredChars.map((ch) => {
                  const writable = ch.canWrite || ch.canWriteWithoutResponse;
                  const selected = connection.activeWriteCharUuid === ch.charUuid;
                  return (
                    <button
                      key={`${ch.serviceUuid}-${ch.charUuid}`}
                      type="button"
                      disabled={!writable}
                      onClick={() => onSelectWriteChar(ch.charUuid)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-[11px] transition-colors ${
                        writable ? 'cursor-pointer hover:bg-white/[0.04]' : 'opacity-50 cursor-default'
                      }`}
                    >
                      <div className="min-w-0 font-mono">
                        <div className="text-[#F3F4F6] truncate">{ch.charUuid}</div>
                        <div className="text-[#6B7280] text-[10px] truncate">
                          SVC: {ch.serviceUuid} ·{' '}
                          {[
                            ch.canWrite && 'WRITE',
                            ch.canWriteWithoutResponse && 'WRITE_NR',
                            ch.canNotify && 'NOTIFY',
                            ch.canRead && 'READ',
                          ]
                            .filter(Boolean)
                            .join(' / ')}
                        </div>
                      </div>
                      {selected && (
                        <span className="text-[#F59E0B] font-semibold shrink-0">Đang dùng</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Raw ASCII / HEX Command Sender */}
          <form onSubmit={handleRawSubmit} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder={rawAsHex ? 'Nhập HEX, VD: AA 01 0D 0A' : 'Nhập lệnh thô, VD: PWR ON hoặc %1POWR 1'}
              className="flex-1 min-w-[160px] min-h-[42px] rounded-xl bg-[#0B0C0E] border border-white/[0.08] px-3 font-mono text-xs text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-[#F59E0B]/70"
            />
            <button
              type="button"
              onClick={() => setRawAsHex((v) => !v)}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-mono font-medium cursor-pointer shrink-0 ${
                rawAsHex
                  ? 'bg-[#F59E0B]/20 text-[#FCD34D] border border-[#F59E0B]/45'
                  : 'hardware-key text-[#D1D5DB]'
              }`}
            >
              {rawAsHex ? 'HEX' : 'ASCII'}
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-3.5 rounded-xl bg-[#F59E0B] text-[#0B0C0E] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Gửi thử</span>
            </button>
          </form>
        </div>
      )}

      {/* Command Payload Standard Selector */}
      <div>
        <div className="text-xs font-medium text-[#9CA3AF] mb-2">
          Chuẩn mã lệnh gửi qua Bluetooth tới máy chiếu
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {PAYLOAD_FORMATS.map((fmt) => {
            const active = connection.payloadFormat === fmt.id;
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => onChangePayloadFormat(fmt.id)}
                className={`p-3 rounded-2xl text-left transition-all cursor-pointer ${
                  active ? 'bg-[#F59E0B]/14 border border-[#F59E0B]/45' : 'hardware-key'
                }`}
              >
                <div className="text-xs font-semibold text-[#F3F4F6]">{fmt.label}</div>
                <div className="text-[11px] font-mono text-[#9CA3AF] mt-0.5">{fmt.hint}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Android Projector Real Bluetooth Bridge Code Toolkit */}
      <div className="pt-2 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={() => setBridgeCodeOpen((o) => !o)}
          className="w-full min-h-[44px] flex items-center justify-between gap-2 text-xs font-semibold text-[#FCD34D] hover:text-[#FDE68A] cursor-pointer text-left"
        >
          <span className="flex items-center gap-2">
            <Code2 className="w-4 h-4 shrink-0" />
            <span>Cách 2: Mã nguồn Cầu nối Bluetooth BLE thật cho Máy chiếu Android (Kotlin &amp; ESP32 HID)</span>
          </span>
          {bridgeCodeOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
        </button>

        {bridgeCodeOpen && (
          <div className="mt-2.5 rounded-2xl bg-[#0E1013] border border-white/[0.08] p-3.5 flex flex-col gap-3">
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Chọn chuẩn mã lệnh <strong className="text-[#F3F4F6]">Android KeyEvent / HID</strong> và
              hồ sơ <strong className="text-[#F3F4F6]">Nordic UART (6E400001)</strong>, sau đó dùng
              1 trong 2 cầu nối chuẩn dưới đây để điều khiển mọi phím hệ thống (Lên/Xuống/OK/Back/Home/Âm lượng/Nhập chữ) trên máy chiếu Android qua Bluetooth thật:
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBridgeTab('android-kt')}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer ${
                    bridgeTab === 'android-kt'
                      ? 'bg-[#F59E0B] text-[#0B0C0E] font-semibold'
                      : 'hardware-key text-[#D1D5DB]'
                  }`}
                >
                  App nhận BLE trên Máy chiếu Android (.kt)
                </button>
                <button
                  type="button"
                  onClick={() => setBridgeTab('esp32-hid')}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer ${
                    bridgeTab === 'esp32-hid'
                      ? 'bg-[#F59E0B] text-[#0B0C0E] font-semibold'
                      : 'hardware-key text-[#D1D5DB]'
                  }`}
                >
                  Cầu nối ESP32 BLE → HID (.ino)
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyBridgeCode()}
                  className="min-h-[38px] px-3 rounded-xl hardware-key text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedBridgeCode ? <Check className="w-3.5 h-3.5 text-[#F59E0B]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedBridgeCode ? 'Đã chép' : 'Sao chép'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBridgeCode}
                  className="min-h-[38px] px-3 rounded-xl hardware-key text-xs font-medium text-[#FCD34D] flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải file</span>
                </button>
              </div>
            </div>

            <pre className="max-h-60 overflow-auto rounded-xl bg-[#08090B] border border-white/[0.06] p-3 text-[11px] font-mono text-[#D1D5DB] leading-relaxed select-all">
              {activeBridgeSource}
            </pre>
          </div>
        )}
      </div>

      {/* BLE GATT Protocol Profile Selector */}
      <div className="pt-2 border-t border-white/[0.06]">
        <div className="text-xs font-medium text-[#9CA3AF] mb-2">
          Hồ sơ dịch vụ Bluetooth GATT (quét tự động tất cả kênh mở)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {BLUETOOTH_PROTOCOLS.map((proto) => {
            const active = connection.protocolId === proto.id;
            return (
              <button
                key={proto.id}
                type="button"
                onClick={() => onChangeProtocol(proto.id)}
                className={`p-3 rounded-2xl text-left transition-all cursor-pointer ${
                  active ? 'bg-[#F59E0B]/14 border border-[#F59E0B]/45' : 'hardware-key'
                }`}
              >
                <div className="text-xs font-semibold text-[#F3F4F6]">{proto.name}</div>
                <div className="text-[11px] text-[#9CA3AF] mt-1 leading-relaxed">
                  {proto.description}
                </div>
              </button>
            );
          })}
        </div>

        {connection.protocolId === 'custom-gatt' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
            <div>
              <label
                htmlFor="custom-service-uuid"
                className="block text-[11px] text-[#9CA3AF] mb-1"
              >
                GATT Service UUID (hỗ trợ 4 ký tự như FFE0 hoặc 128-bit)
              </label>
              <input
                id="custom-service-uuid"
                type="text"
                value={connection.customServiceUuid}
                onChange={(e) =>
                  onChangeCustomUuids(e.target.value, connection.customWriteCharUuid)
                }
                placeholder="VD: ffe0 hoặc 6e400001-b5a3-f393-e0a9-e50e24dcca9e"
                className="w-full min-h-[42px] rounded-xl bg-[#0D0E11] border border-white/[0.08] px-3 font-mono text-xs text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B]/70"
              />
            </div>
            <div>
              <label
                htmlFor="custom-write-uuid"
                className="block text-[11px] text-[#9CA3AF] mb-1"
              >
                Write Characteristic UUID
              </label>
              <input
                id="custom-write-uuid"
                type="text"
                value={connection.customWriteCharUuid}
                onChange={(e) =>
                  onChangeCustomUuids(connection.customServiceUuid, e.target.value)
                }
                placeholder="VD: ffe1 hoặc 6e400002-b5a3-f393-e0a9-e50e24dcca9e"
                className="w-full min-h-[42px] rounded-xl bg-[#0D0E11] border border-white/[0.08] px-3 font-mono text-xs text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B]/70"
              />
            </div>
          </div>
        )}
      </div>

      {/* Saved & Simulator Projector List */}
      <div className="pt-2 border-t border-white/[0.06]">
        <div className="text-xs font-medium text-[#9CA3AF] mb-2">
          Thiết bị đã lưu &amp; Máy chiếu mô phỏng
        </div>
        <div className="divide-y divide-white/[0.06] rounded-2xl hardware-well overflow-hidden">
          {savedDevices.map((dev) => {
            const active =
              connection.status === 'connected' && connection.device?.id === dev.id;
            return (
              <button
                key={dev.id}
                type="button"
                onClick={() => onSelectSavedDevice(dev)}
                className="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? 'bg-[#F59E0B] text-[#0B0C0E]' : 'bg-[#1D2026] text-[#9CA3AF]'
                    }`}
                  >
                    {active ? (
                      <BluetoothConnected className="w-4 h-4" />
                    ) : (
                      <Radio className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F3F4F6] truncate">{dev.name}</div>
                    <div className="text-xs text-[#9CA3AF] truncate">
                      {dev.mode === 'native-hid'
                        ? 'Bluetooth HID bản địa (APK)'
                        : dev.mode === 'real-ble'
                          ? 'Bluetooth BLE thật'
                          : dev.mode === 'real-serial'
                            ? 'Bluetooth Serial thật'
                            : dev.mode === 'wifi-pair'
                              ? 'Ghép đôi không dây'
                              : 'Mô phỏng'}{' '}
                      · {dev.model}
                      {dev.batteryLevel !== undefined ? ` · Pin ${dev.batteryLevel}%` : ''}
                    </div>
                  </div>
                </div>

                <span
                  className={`text-xs font-medium shrink-0 flex items-center gap-1 ${
                    active ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'
                  }`}
                >
                  {active ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Đang chọn</span>
                    </>
                  ) : (
                    <span>Kết nối</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Real Hardware Troubleshooting Guide */}
      <div className="pt-2 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={() => setGuideOpen((o) => !o)}
          className="w-full min-h-[40px] flex items-center justify-between text-xs font-medium text-[#D1D5DB] hover:text-white cursor-pointer"
        >
          <span>Hướng dẫn khắc phục khi không thấy hoặc không điều khiển được máy chiếu thật</span>
          {guideOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {guideOpen && (
          <div className="mt-2.5 rounded-2xl hardware-well p-3.5 space-y-2.5 text-xs text-[#D1D5DB] leading-relaxed">
            <p>
              <strong className="text-[#F3F4F6]">1. Mở trực tiếp bằng Chrome Android (ngoài khung xem trước):</strong>{' '}
              Web Bluetooth chỉ hoạt động trên Chrome/Edge Android (hoặc Bluefy trên iPhone) ở tab
              trình duyệt độc lập qua HTTPS, và cần bật cả <strong>Bluetooth + Vị trí (GPS)</strong>{' '}
              trên điện thoại Android để hệ thống cho phép quét thiết bị BLE.
            </p>
            <p>
              <strong className="text-[#F3F4F6]">2. Vì sao máy chiếu Android TV (XGIMI, Wanbo, HY300, Xiaomi) không nhận nút bấm từ trình duyệt?</strong>{' '}
              Các dòng máy chiếu Android TV nhận remote vật lý qua chuẩn <strong>Bluetooth HID (0x1812)</strong>,
              trong đó máy chiếu là máy chủ (Central) còn remote là thiết bị ngoại vi. Trình duyệt
              web bị khóa không thể giả lập remote HID (bảo mật W3C). Để điều khiển các máy chiếu
              này qua web Bluetooth, cần dùng <strong>mạch cầu nối BLE-IR (ESP32 / HM-10)</strong>{' '}
              hoặc máy chiếu có mở dịch vụ BLE GATT (0xFFE0 / 0xFFF0 / Nordic UART).
            </p>
            <p>
              <strong className="text-[#F3F4F6]">3. Máy chiếu Epson, BenQ, Optoma, Sony:</strong>{' '}
              Sử dụng bộ chuyển <strong>Bluetooth Serial (SPP / RS-232)</strong> hoặc cầu nối
              ESP32, sau đó chọn chuẩn mã lệnh <strong>PJLink</strong> hoặc <strong>ESC/VP21</strong>{' '}
              ngay phía trên.
            </p>
          </div>
        )}
      </div>

      {/* Live Transmitted Command & BLE Packet History */}
      <div className="pt-2 border-t border-white/[0.06]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-[#9CA3AF]">
            Lịch sử gói lệnh Bluetooth ({commandLog.length})
          </span>
          {commandLog.length > 0 && (
            <button
              type="button"
              onClick={onClearLog}
              className="text-xs text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa lịch sử</span>
            </button>
          )}
        </div>

        {commandLog.length === 0 ? (
          <div className="rounded-2xl hardware-well p-4 text-xs text-[#6B7280] text-center">
            Chưa có lệnh nào được gửi. Hãy nhấn phím điều khiển hoặc nói lệnh tiếng Việt.
          </div>
        ) : (
          <div className="rounded-2xl hardware-well divide-y divide-white/[0.05] max-h-60 overflow-y-auto">
            {commandLog.map((entry) => (
              <div key={entry.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#F3F4F6] truncate">
                    {entry.label}
                    {entry.voiceText ? ` · "${entry.voiceText}"` : ''}
                  </div>
                  <div className="text-[11px] font-mono text-[#9CA3AF] truncate mt-0.5 tabular-nums">
                    {entry.packetAscii} · {entry.packetHex}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] font-mono text-[#9CA3AF] tabular-nums">
                    {new Date(entry.timestamp).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </div>
                  <div className="text-[10px] text-[#F59E0B]">
                    {entry.transport === 'native-hid'
                      ? entry.delivered
                        ? 'Đã gửi HID thật'
                        : 'Chưa kết nối HID'
                      : entry.transport === 'real-ble'
                        ? entry.delivered
                          ? 'Đã gửi BT thật'
                          : 'Chưa ghi được'
                        : entry.transport === 'wifi-pair'
                          ? entry.delivered
                            ? 'Đã gửi màn chiếu'
                            : 'Mất kết nối'
                          : 'Mô phỏng'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
