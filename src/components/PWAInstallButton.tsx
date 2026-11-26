import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C89B63] px-4 py-2 text-xs font-semibold text-[#0C0B0A] hover:bg-[#D4AA75] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{compact ? 'Cài ứng dụng' : 'Cài lên Android'}</span>
      </button>
    );
  }

  if (compact && !isIOS) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#F4EFE6]/18 bg-[#F4EFE6]/6 px-4 py-2 text-xs font-medium text-[#F4EFE6] hover:bg-[#F4EFE6]/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Smartphone className="w-4 h-4 text-[#C89B63] shrink-0" />
        <span>{isIOS ? 'Cài lên iOS' : 'Cài ứng dụng Android'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#161412] border border-[#F4EFE6]/14 p-6 text-[#F4EFE6] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#F4EFE6]/10">
              <h3 className="font-serif text-2xl font-medium text-[#F4EFE6]">
                {isIOS ? 'Thêm vào Màn hình chính' : 'Cài đặt ứng dụng trên Android'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Đóng hướng dẫn"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A39B8F] hover:text-[#F4EFE6] hover:bg-[#F4EFE6]/8 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-[#D6CFC4] leading-relaxed">
              {isIOS ? (
                <>
                  <p>1. Nhấn nút <strong className="text-[#F4EFE6]">Chia sẻ</strong> trên thanh công cụ Safari.</p>
                  <p>2. Cuộn xuống và chọn <strong className="text-[#F4EFE6]">Thêm vào Màn hình chính</strong>.</p>
                  <p>3. Mở Họa Bích từ màn hình chính để chiếu toàn màn hình không thanh địa chỉ.</p>
                </>
              ) : (
                <>
                  <p>1. Mở trang này bằng <strong className="text-[#F4EFE6]">Chrome</strong> trên điện thoại, máy tính bảng hoặc máy chiếu Android.</p>
                  <p>2. Nhấn biểu tượng menu <strong className="text-[#F4EFE6]">⋮</strong> ở góc trên bên phải trình duyệt.</p>
                  <p>3. Chọn <strong className="text-[#F4EFE6]">Cài đặt ứng dụng</strong> hoặc <strong className="text-[#F4EFE6]">Thêm vào màn hình chính</strong> để dùng toàn màn hình và hỗ trợ ngoại tuyến.</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#F4EFE6] text-[#0C0B0A] text-sm font-semibold hover:bg-[#E7DFD2] transition-colors cursor-pointer"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-[#1A1714]/95 border border-[#C89B63]/40 px-4 py-2 text-xs font-medium text-[#F4EFE6] shadow-xl backdrop-blur-md whitespace-nowrap">
      <WifiOff className="w-3.5 h-3.5 text-[#C89B63] shrink-0" />
      <span>Chế độ ngoại tuyến · Đang dùng bộ tranh &amp; nhạc lưu sẵn</span>
    </div>
  );
};
