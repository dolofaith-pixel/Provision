import { InputSource, ParsedVoiceCommand, PictureMode, SmartAppId } from './types';

export interface VoiceCommandExampleGroup {
  category: string;
  commands: { phrase: string; description: string }[];
}

export const VOICE_COMMAND_EXAMPLES: VoiceCommandExampleGroup[] = [
  {
    category: 'Nguồn & Chế độ nhanh',
    commands: [
      { phrase: 'Bật máy chiếu', description: 'Khởi động nguồn đèn chiếu' },
      { phrase: 'Tắt máy chiếu', description: 'Đưa máy chiếu về chế độ chờ' },
      { phrase: 'Chế độ rạp phim', description: 'Phim · Sáng 65% · Âm lượng 70%' },
      { phrase: 'Chế độ thuyết trình', description: 'HDMI 1 · Sáng 100% · Trình chiếu' },
      { phrase: 'Chế độ đi ngủ', description: 'Ban đêm · Sáng 35% · Hẹn tắt 30 phút' },
    ],
  },
  {
    category: 'Âm lượng & Media',
    commands: [
      { phrase: 'Tăng âm lượng', description: 'Tăng âm lượng thêm 10%' },
      { phrase: 'Giảm âm lượng 20 phần trăm', description: 'Giảm âm lượng chính xác 20%' },
      { phrase: 'Đặt âm lượng 60 phần trăm', description: 'Thiết lập mức âm lượng cụ thể' },
      { phrase: 'Tắt tiếng', description: 'Tắt hoặc bật lại âm thanh' },
      { phrase: 'Tạm dừng', description: 'Tạm dừng nội dung đang phát' },
      { phrase: 'Tiếp tục phát', description: 'Phát tiếp video hoặc nhạc' },
      { phrase: 'Tua tới', description: 'Tua nhanh nội dung' },
    ],
  },
  {
    category: 'Hình ảnh & Quang học',
    commands: [
      { phrase: 'Tăng độ sáng', description: 'Tăng độ sáng đèn chiếu' },
      { phrase: 'Đặt độ sáng 80 phần trăm', description: 'Chỉnh độ sáng tới mức chỉ định' },
      { phrase: 'Lấy nét tự động', description: 'Kích hoạt cảm biến lấy nét tự động' },
      { phrase: 'Chỉnh méo hình tự động', description: 'Cân bằng góc vuông Keystone tự động' },
      { phrase: 'Phóng to màn hình', description: 'Tăng kích thước khung chiếu' },
      { phrase: 'Thu nhỏ màn hình', description: 'Thu gọn khung chiếu kỹ thuật số' },
      { phrase: 'Đóng băng hình ảnh', description: 'Giữ nguyên khung hình hiện tại' },
      { phrase: 'Tạm tắt màn hình', description: 'Che tia chiếu đen tạm thời' },
      { phrase: 'Xoay treo trần', description: 'Đảo ngược khung hình khi gắn trần' },
    ],
  },
  {
    category: 'Nguồn phát & Ứng dụng',
    commands: [
      { phrase: 'Chuyển sang HDMI 1', description: 'Chuyển cổng tín hiệu HDMI 1' },
      { phrase: 'Mở HDMI 2', description: 'Chuyển cổng tín hiệu HDMI 2' },
      { phrase: 'Chiếu không dây', description: 'Mở chế độ AirPlay / Miracast' },
      { phrase: 'Mở YouTube', description: 'Khởi chạy ứng dụng YouTube' },
      { phrase: 'Mở Netflix', description: 'Khởi chạy ứng dụng Netflix' },
      { phrase: 'Mở FPT Play', description: 'Khởi chạy ứng dụng FPT Play' },
      { phrase: 'Về màn hình chính', description: 'Quay về trang chủ máy chiếu' },
    ],
  },
  {
    category: 'Điều hướng & Hẹn giờ',
    commands: [
      { phrase: 'Lên / Xuống / Trái / Phải', description: 'Di chuyển con trỏ điều hướng' },
      { phrase: 'Chọn', description: 'Xác nhận mục đang chọn (OK)' },
      { phrase: 'Quay lại', description: 'Trở về màn hình trước đó' },
      { phrase: 'Hẹn giờ tắt 30 phút', description: 'Tự động tắt máy chiếu sau 30 phút' },
      { phrase: 'Hẹn giờ tắt 1 tiếng', description: 'Tự động tắt máy chiếu sau 60 phút' },
      { phrase: 'Hủy hẹn giờ', description: 'Tắt bộ đếm giờ ngủ hiện tại' },
    ],
  },
];

export const QUICK_VOICE_CHIPS = [
  'Bật máy chiếu',
  'Chế độ rạp phim',
  'Tăng âm lượng',
  'Lấy nét tự động',
  'Mở YouTube',
  'Chuyển HDMI 1',
  'Đặt độ sáng 80%',
  'Hẹn giờ tắt 30 phút',
];

export function stripVietnameseDiacritics(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const VIET_WORD_NUMBERS: Record<string, number> = {
  khong: 0,
  mot: 1,
  hai: 2,
  ba: 3,
  bon: 4,
  tu: 4,
  nam: 5,
  lam: 5,
  sau: 6,
  bay: 7,
  tam: 8,
  chin: 9,
  muoi: 10,
};

function extractNumber(normalized: string): number | null {
  const digitMatch = normalized.match(/\b(\d{1,3})\b/);
  if (digitMatch) {
    return parseInt(digitMatch[1], 10);
  }

  if (/\bmot tram\b/.test(normalized) || /\btram\b/.test(normalized)) {
    return 100;
  }

  // Match spoken Vietnamese tens like "hai muoi lam", "ba muoi", "tam muoi", "muoi lam"
  const tokens = normalized.split(' ');
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === 'muoi') {
      const prev = i > 0 ? VIET_WORD_NUMBERS[tokens[i - 1]] : undefined;
      const next = i + 1 < tokens.length ? VIET_WORD_NUMBERS[tokens[i + 1]] : undefined;
      if (prev !== undefined && prev >= 2 && prev <= 9) {
        return prev * 10 + (next !== undefined && next <= 9 ? next : 0);
      }
      if (next !== undefined && next <= 9) {
        return 10 + next;
      }
      return 10;
    }
  }

  for (const tok of tokens) {
    if (tok in VIET_WORD_NUMBERS) {
      return VIET_WORD_NUMBERS[tok];
    }
  }

  return null;
}

function hasAny(text: string, patterns: string[]): boolean {
  return patterns.some((p) => text.includes(p));
}

export function parseVietnameseVoiceCommand(rawText: string): ParsedVoiceCommand {
  const cleaned = rawText.trim();
  const text = stripVietnameseDiacritics(cleaned);

  if (!text) {
    return {
      matched: false,
      rawText: cleaned,
      normalizedText: text,
      label: 'Không nghe rõ lệnh',
      speechReply: 'Tôi chưa nghe rõ, vui lòng nói lại.',
    };
  }

  // 1. Smart Scene Macros
  if (hasAny(text, ['che do rap phim', 'xem phim tai gia', 'rap chieu phim', 'bat rap phim'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'SCENE_MACRO', scene: 'cinema' },
      label: 'Kích hoạt chế độ Rạp phim',
      speechReply: 'Đã bật chế độ rạp phim, độ sáng 65 phần trăm và âm lượng 70 phần trăm.',
    };
  }

  if (hasAny(text, ['che do thuyet trinh', 'bat thuyet trinh', 'hop nhom', 'trinh bay'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'SCENE_MACRO', scene: 'presentation' },
      label: 'Kích hoạt chế độ Thuyết trình',
      speechReply: 'Đã chuyển sang chế độ thuyết trình, cổng HDMI 1 và độ sáng tối đa.',
    };
  }

  if (hasAny(text, ['che do di ngu', 'chuan bi ngu', 'di ngu thoi', 'ngu ngon'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'SCENE_MACRO', scene: 'bedtime' },
      label: 'Kích hoạt chế độ Đi ngủ (30 phút)',
      speechReply: 'Đã bật chế độ ban đêm và hẹn giờ tắt máy chiếu sau 30 phút.',
    };
  }

  // 2. Sleep Timer (check BEFORE general power off because "hẹn giờ tắt" contains "tắt")
  if (hasAny(text, ['huy hen gio', 'tat hen gio', 'xoa hen gio', 'bo hen gio'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'SLEEP_TIMER_SET', minutes: null },
      label: 'Hủy hẹn giờ tắt',
      speechReply: 'Đã hủy hẹn giờ tắt máy chiếu.',
    };
  }

  if (hasAny(text, ['hen gio', 'tu dong tat', 'tat sau'])) {
    const num = extractNumber(text);
    let minutes = num ?? 30;
    if (hasAny(text, ['tieng', 'gio'])) {
      if (text.includes('ruoi')) {
        minutes = Math.round((num ?? 1) * 60 + 30);
      } else {
        minutes = (num ?? 1) * 60;
      }
    }
    minutes = Math.min(240, Math.max(5, minutes));
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'SLEEP_TIMER_SET', minutes },
      label: `Hẹn giờ tắt sau ${minutes} phút`,
      speechReply: `Đã đặt hẹn giờ tắt máy chiếu sau ${minutes} phút.`,
    };
  }

  // 3. Blank Screen / Freeze / Eco / Mount orientation
  if (hasAny(text, ['dong bang', 'giu hinh', 'dung hinh'])) {
    const off = hasAny(text, ['tat dong bang', 'bo dong bang', 'huy dong bang']);
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'FREEZE_TOGGLE', value: off ? false : undefined },
      label: off ? 'Tắt đóng băng hình ảnh' : 'Đóng băng hình ảnh',
      speechReply: off ? 'Đã tắt chế độ đóng băng hình ảnh.' : 'Đã chuyển trạng thái đóng băng hình ảnh.',
    };
  }

  if (hasAny(text, ['tam tat man hinh', 'den man hinh', 'che tia chieu', 'tat man hinh'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'BLANK_TOGGLE', value: true },
      label: 'Tạm tắt tia chiếu (Màn hình đen)',
      speechReply: 'Đã tạm che màn hình chiếu.',
    };
  }

  if (hasAny(text, ['hien lai man hinh', 'mo lai man hinh', 'bo man hinh den'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'BLANK_TOGGLE', value: false },
      label: 'Hiện lại màn hình chiếu',
      speechReply: 'Đã mở lại hình ảnh chiếu.',
    };
  }

  if (hasAny(text, ['tiet kiem dien', 'che do eco', 'eco'])) {
    const off = hasAny(text, ['tat tiet kiem', 'tat eco', 'huy eco']);
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'ECO_TOGGLE', value: off ? false : true },
      label: off ? 'Tắt chế độ tiết kiệm điện' : 'Bật chế độ tiết kiệm điện (Eco)',
      speechReply: off ? 'Đã tắt chế độ tiết kiệm điện.' : 'Đã bật chế độ đèn chiếu tiết kiệm điện.',
    };
  }

  if (hasAny(text, ['treo tran', 'lat tran', 'dao nguoc'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'ORIENTATION_SET', orientation: 'front-ceiling' },
      label: 'Chuyển hướng chiếu: Treo trần trước',
      speechReply: 'Đã đảo hình sang chế độ treo trần.',
    };
  }

  if (hasAny(text, ['de ban', 'chieu thuong', 'lat binh thuong'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'ORIENTATION_SET', orientation: 'front-desk' },
      label: 'Chuyển hướng chiếu: Để bàn trước',
      speechReply: 'Đã đặt hướng chiếu về chế độ để bàn.',
    };
  }

  // 4. Mute / Unmute (check before general Power Off)
  if (hasAny(text, ['tat tieng', 'im lang', 'tat am thanh', 'cam tieng', 'mute'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'MUTE_SET', value: true },
      label: 'Tắt tiếng',
      speechReply: 'Đã tắt tiếng máy chiếu.',
    };
  }

  if (hasAny(text, ['bat tieng', 'mo tieng', 'bat am thanh', 'mo am thanh', 'bo tat tieng'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'MUTE_SET', value: false },
      label: 'Bật lại âm thanh',
      speechReply: 'Đã mở lại âm thanh máy chiếu.',
    };
  }

  // 5. Power On / Off
  if (
    hasAny(text, [
      'bat may chieu',
      'mo may chieu',
      'khoi dong may chieu',
      'bat nguon',
      'mo nguon',
      'bat den chieu',
    ]) ||
    text === 'bat may' ||
    text === 'mo may'
  ) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'POWER_SET', value: true },
      label: 'Bật nguồn máy chiếu',
      speechReply: 'Đang khởi động máy chiếu.',
    };
  }

  if (
    hasAny(text, [
      'tat may chieu',
      'tat nguon',
      'ngung chieu',
      'tat den chieu',
      'tat thiet bi',
    ]) ||
    text === 'tat may'
  ) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'POWER_SET', value: false },
      label: 'Tắt nguồn máy chiếu',
      speechReply: 'Đang tắt máy chiếu về chế độ chờ.',
    };
  }

  // 6. Volume Control
  if (hasAny(text, ['am luong', 'loa', 'tieng', 'volume']) || hasAny(text, ['to len', 'nho lai', 'nho xuong', 'lon len'])) {
    const num = extractNumber(text);
    if (hasAny(text, ['toi da', 'het co', 'max'])) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'VOLUME_SET', value: 100 },
        label: 'Đặt âm lượng 100%',
        speechReply: 'Đã tăng âm lượng lên tối đa.',
      };
    }
    if (hasAny(text, ['tang', 'to len', 'lon len', 'them', 'len'])) {
      const step = num && num <= 50 ? num : 10;
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'VOLUME_STEP', delta: step },
        label: `Tăng âm lượng +${step}%`,
        speechReply: `Đã tăng âm lượng thêm ${step} phần trăm.`,
      };
    }
    if (hasAny(text, ['giam', 'nho lai', 'nho xuong', 'ha', 'bot', 'xuong'])) {
      const step = num && num <= 50 ? num : 10;
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'VOLUME_STEP', delta: -step },
        label: `Giảm âm lượng -${step}%`,
        speechReply: `Đã giảm âm lượng ${step} phần trăm.`,
      };
    }
    if (num !== null) {
      const clamped = Math.min(100, Math.max(0, num));
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'VOLUME_SET', value: clamped },
        label: `Đặt âm lượng ${clamped}%`,
        speechReply: `Đã đặt âm lượng ở mức ${clamped} phần trăm.`,
      };
    }
  }

  // 7. Brightness & Contrast
  if (hasAny(text, ['do sang', 'anh sang', 'den sang', 'sang hon', 'toi hon', 'toi lai', 'toi bot'])) {
    const num = extractNumber(text);
    if (hasAny(text, ['toi da', 'het co', 'sang nhat'])) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'BRIGHTNESS_SET', value: 100 },
        label: 'Đặt độ sáng 100%',
        speechReply: 'Đã tăng độ sáng lên tối đa 100 phần trăm.',
      };
    }
    if (hasAny(text, ['tang', 'sang hon', 'sang len', 'them'])) {
      const step = num && num <= 50 ? num : 10;
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'BRIGHTNESS_STEP', delta: step },
        label: `Tăng độ sáng +${step}%`,
        speechReply: `Đã tăng độ sáng thêm ${step} phần trăm.`,
      };
    }
    if (hasAny(text, ['giam', 'toi hon', 'toi lai', 'toi bot', 'ha', 'bot'])) {
      const step = num && num <= 50 ? num : 10;
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'BRIGHTNESS_STEP', delta: -step },
        label: `Giảm độ sáng -${step}%`,
        speechReply: `Đã giảm độ sáng ${step} phần trăm.`,
      };
    }
    if (num !== null) {
      const clamped = Math.min(100, Math.max(10, num));
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'BRIGHTNESS_SET', value: clamped },
        label: `Đặt độ sáng ${clamped}%`,
        speechReply: `Đã chỉnh độ sáng máy chiếu thành ${clamped} phần trăm.`,
      };
    }
  }

  if (hasAny(text, ['tuong phan', 'contrast'])) {
    const num = extractNumber(text);
    if (num !== null) {
      const clamped = Math.min(100, Math.max(20, num));
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'CONTRAST_SET', value: clamped },
        label: `Đặt độ tương phản ${clamped}%`,
        speechReply: `Đã chỉnh độ tương phản thành ${clamped} phần trăm.`,
      };
    }
  }

  // 8. Focus & Keystone & Zoom
  if (hasAny(text, ['lay net tu dong', 'tu dong lay net', 'auto focus', 'autofocus', 'lay net'])) {
    if (hasAny(text, ['gan', 'tru', 'giam'])) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'FOCUS_STEP', delta: -4 },
        label: 'Chỉnh lấy nét gần',
        speechReply: 'Đã tinh chỉnh ống kính lấy nét gần hơn.',
      };
    }
    if (hasAny(text, ['xa', 'cong', 'tang'])) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'FOCUS_STEP', delta: 4 },
        label: 'Chỉnh lấy nét xa',
        speechReply: 'Đã tinh chỉnh ống kính lấy nét xa hơn.',
      };
    }
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'AUTO_FOCUS' },
      label: 'Lấy nét tự động (Autofocus)',
      speechReply: 'Đang lấy nét tự động cho máy chiếu.',
    };
  }

  if (hasAny(text, ['meo hinh', 'keystone', 'vuong goc', 'can chinh goc', 'can khung'])) {
    if (hasAny(text, ['len', 'tang doc'])) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'KEYSTONE_V_STEP', delta: 4 },
        label: 'Chỉnh Keystone dọc +4°',
        speechReply: 'Đã nâng góc nghiêng dọc thêm 4 độ.',
      };
    }
    if (hasAny(text, ['xuong', 'giam doc'])) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'KEYSTONE_V_STEP', delta: -4 },
        label: 'Chỉnh Keystone dọc -4°',
        speechReply: 'Đã hạ góc nghiêng dọc 4 độ.',
      };
    }
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'AUTO_KEYSTONE' },
      label: 'Cân chỉnh méo hình tự động',
      speechReply: 'Đã cân bằng vuông góc màn hình tự động.',
    };
  }

  if (hasAny(text, ['phong to', 'zoom to', 'mo rong khung'])) {
    const num = extractNumber(text);
    if (num && num >= 60 && num <= 100) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'ZOOM_SET', value: num },
        label: `Thu phóng khung chiếu ${num}%`,
        speechReply: `Đã đặt kích thước khung chiếu ${num} phần trăm.`,
      };
    }
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'ZOOM_STEP', delta: 5 },
      label: 'Phóng to màn hình +5%',
      speechReply: 'Đã phóng to khung chiếu thêm 5 phần trăm.',
    };
  }

  if (hasAny(text, ['thu nho', 'zoom nho', 'thu khung'])) {
    const num = extractNumber(text);
    if (num && num >= 60 && num <= 100) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'ZOOM_SET', value: num },
        label: `Thu phóng khung chiếu ${num}%`,
        speechReply: `Đã thu kích thước khung chiếu còn ${num} phần trăm.`,
      };
    }
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'ZOOM_STEP', delta: -5 },
      label: 'Thu nhỏ màn hình -5%',
      speechReply: 'Đã thu nhỏ khung chiếu 5 phần trăm.',
    };
  }

  // 9. Picture Modes
  const picModeMap: { mode: PictureMode; keywords: string[]; label: string }[] = [
    { mode: 'cinema', keywords: ['che do phim', 'xem phim', 'dien anh', 'cinema'], label: 'Rạp phim' },
    { mode: 'bright', keywords: ['che do sang', 'ban ngay', 'phong sang'], label: 'Ban ngày' },
    { mode: 'sport', keywords: ['the thao', 'bong da', 'sport'], label: 'Thể thao' },
    { mode: 'presentation', keywords: ['trinh chieu', 'van phong', 'slide'], label: 'Trình chiếu' },
    { mode: 'night', keywords: ['ban dem', 'bao ve mat', 'dem khuya'], label: 'Ban đêm' },
  ];

  for (const item of picModeMap) {
    if (hasAny(text, item.keywords)) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'PICTURE_MODE_SET', mode: item.mode },
        label: `Chế độ hình ảnh: ${item.label}`,
        speechReply: `Đã chuyển sang chế độ hình ảnh ${item.label}.`,
      };
    }
  }

  // 10. Input Sources
  const inputMap: { input: InputSource; keywords: string[]; label: string }[] = [
    { input: 'hdmi1', keywords: ['hdmi 1', 'hdmi mot', 'hdmi1', 'cong 1'], label: 'HDMI 1' },
    { input: 'hdmi2', keywords: ['hdmi 2', 'hdmi hai', 'hdmi2', 'cong 2'], label: 'HDMI 2' },
    { input: 'usbc', keywords: ['usb c', 'type c', 'usbc'], label: 'USB-C' },
    {
      input: 'wireless',
      keywords: ['khong day', 'airplay', 'miracast', 'chia se man hinh', 'cast', 'phan chieu'],
      label: 'Chiếu không dây',
    },
    { input: 'usb', keywords: ['cong usb', 'o cung', 'usb media', 'mo usb'], label: 'USB Media' },
  ];

  for (const item of inputMap) {
    if (hasAny(text, item.keywords)) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'INPUT_SET', input: item.input },
        label: `Chuyển nguồn: ${item.label}`,
        speechReply: `Đã chuyển nguồn tín hiệu sang ${item.label}.`,
      };
    }
  }

  // 11. Smart Apps
  const appMap: { app: SmartAppId; keywords: string[]; label: string }[] = [
    { app: 'youtube', keywords: ['youtube', 'du tup', 'iu tup'], label: 'YouTube' },
    { app: 'netflix', keywords: ['netflix', 'net flic'], label: 'Netflix' },
    { app: 'fptplay', keywords: ['fpt play', 'fpt'], label: 'FPT Play' },
    { app: 'kplus', keywords: ['k cong', 'k plus', 'kplus', 'truyen hinh'], label: 'K+' },
    { app: 'browser', keywords: ['trinh duyet', 'chrome', 'mang', 'web'], label: 'Trình duyệt' },
    { app: 'gallery', keywords: ['thu vien', 'xem anh', 'bo suu tap'], label: 'Thư viện ảnh' },
  ];

  for (const item of appMap) {
    if (hasAny(text, item.keywords)) {
      return {
        matched: true,
        rawText: cleaned,
        normalizedText: text,
        action: { type: 'APP_OPEN', app: item.app },
        label: `Mở ứng dụng ${item.label}`,
        speechReply: `Đang mở ứng dụng ${item.label} trên máy chiếu.`,
      };
    }
  }

  // 12. Media Playback
  if (hasAny(text, ['tam dung', 'dung lai', 'pause', 'ngung phat'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'MEDIA_PLAY_PAUSE', playing: false },
      label: 'Tạm dừng phát',
      speechReply: 'Đã tạm dừng phát.',
    };
  }

  if (hasAny(text, ['tiep tuc', 'phat tiep', 'play', 'bat phim', 'chay tiep'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'MEDIA_PLAY_PAUSE', playing: true },
      label: 'Tiếp tục phát',
      speechReply: 'Đang tiếp tục phát.',
    };
  }

  if (hasAny(text, ['tua toi', 'tua nhanh', 'tiep theo', 'chuyen tiep'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'MEDIA_SEEK', direction: 'forward' },
      label: 'Tua tới +10 giây',
      speechReply: 'Đã tua tới.',
    };
  }

  if (hasAny(text, ['tua lui', 'quay lui', 'tua lai'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'MEDIA_SEEK', direction: 'backward' },
      label: 'Tua lùi -10 giây',
      speechReply: 'Đã tua lùi.',
    };
  }

  // 13. Navigation & System Buttons
  if (hasAny(text, ['man hinh chinh', 'trang chu', 've nha', 'home'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'NAV_HOME' },
      label: 'Về màn hình chính (Home)',
      speechReply: 'Đã về màn hình chính.',
    };
  }

  if (hasAny(text, ['quay lai', 'tro ve', 'thoat ra', 'back'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'NAV_BACK' },
      label: 'Quay lại',
      speechReply: 'Đã quay lại.',
    };
  }

  if (hasAny(text, ['mo menu', 'cai dat', 'tuy chon', 'menu'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'NAV_MENU' },
      label: 'Mở bảng Menu máy chiếu',
      speechReply: 'Đã mở menu cài đặt máy chiếu.',
    };
  }

  if (hasAny(text, ['di len', 'len tren']) || text === 'len') {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'NAV_DIR', direction: 'up' },
      label: 'Điều hướng: Lên',
      speechReply: 'Lên.',
    };
  }

  if (hasAny(text, ['di xuong', 'xuong duoi']) || text === 'xuong') {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'NAV_DIR', direction: 'down' },
      label: 'Điều hướng: Xuống',
      speechReply: 'Xuống.',
    };
  }

  if (hasAny(text, ['sang trai', 'qua trai', 'ben trai']) || text === 'trai') {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'NAV_DIR', direction: 'left' },
      label: 'Điều hướng: Trái',
      speechReply: 'Trái.',
    };
  }

  if (hasAny(text, ['sang phai', 'qua phai', 'ben phai']) || text === 'phai') {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'NAV_DIR', direction: 'right' },
      label: 'Điều hướng: Phải',
      speechReply: 'Phải.',
    };
  }

  if (hasAny(text, ['chon', 'xac nhan', 'dong y', 'ok', 'enter'])) {
    return {
      matched: true,
      rawText: cleaned,
      normalizedText: text,
      action: { type: 'NAV_OK' },
      label: 'Xác nhận (OK)',
      speechReply: 'Đã chọn.',
    };
  }

  return {
    matched: false,
    rawText: cleaned,
    normalizedText: text,
    label: `Chưa nhận diện lệnh "${cleaned}"`,
    speechReply: 'Xin lỗi, tôi chưa hiểu lệnh này. Hãy thử nói tăng âm lượng, mở YouTube, hoặc lấy nét tự động.',
  };
}
