import {
  InputSource,
  MountOrientation,
  PictureMode,
  ProjectorState,
  RemoteAction,
  SmartAppId,
} from './types';

export const INPUT_LABELS: Record<InputSource, string> = {
  home: 'Màn hình chính',
  hdmi1: 'HDMI 1',
  hdmi2: 'HDMI 2',
  usbc: 'USB-C Display',
  wireless: 'Chiếu không dây',
  usb: 'USB Media',
};

export const PICTURE_MODE_LABELS: Record<PictureMode, string> = {
  cinema: 'Rạp phim',
  bright: 'Ban ngày',
  sport: 'Thể thao',
  presentation: 'Trình chiếu',
  night: 'Ban đêm',
};

export const ORIENTATION_LABELS: Record<MountOrientation, string> = {
  'front-desk': 'Để bàn trước',
  'front-ceiling': 'Treo trần trước',
  'rear-desk': 'Chiếu sau để bàn',
  'rear-ceiling': 'Treo trần chiếu sau',
};

export const APP_LABELS: Record<SmartAppId, string> = {
  youtube: 'YouTube',
  netflix: 'Netflix',
  fptplay: 'FPT Play',
  kplus: 'K+ TV',
  browser: 'Trình duyệt',
  gallery: 'Thư viện 4K',
};

export const INITIAL_PROJECTOR_STATE: ProjectorState = {
  power: true,
  warmingUp: false,
  volume: 48,
  muted: false,
  brightness: 78,
  contrast: 65,
  zoom: 100,
  focus: 50,
  autoFocusing: false,
  keystoneV: 0,
  keystoneH: 0,
  pictureMode: 'cinema',
  orientation: 'front-desk',
  ecoMode: false,
  frozen: false,
  blankScreen: false,
  input: 'hdmi1',
  activeApp: null,
  mediaPlaying: true,
  sleepTimerMinutes: null,
  sleepTimerEndsAt: null,
  cursorX: 50,
  cursorY: 50,
  menuOpen: false,
  focusedTileIndex: 0,
  typedText: '',
  lastSubmittedQuery: null,
  keyboardActiveOnScreen: false,
  lastOsdMessage: null,
  lastOsdTimestamp: 0,
};

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function describeRemoteAction(action: RemoteAction): string {
  switch (action.type) {
    case 'POWER_TOGGLE':
      return 'Chuyển nguồn máy chiếu';
    case 'POWER_SET':
      return action.value ? 'Bật nguồn máy chiếu' : 'Tắt nguồn máy chiếu';
    case 'VOLUME_STEP':
      return action.delta >= 0 ? `Tăng âm lượng +${action.delta}%` : `Giảm âm lượng ${action.delta}%`;
    case 'VOLUME_SET':
      return `Âm lượng ${Math.round(action.value)}%`;
    case 'MUTE_TOGGLE':
      return 'Chuyển tắt tiếng';
    case 'MUTE_SET':
      return action.value ? 'Tắt tiếng' : 'Bật âm thanh';
    case 'BRIGHTNESS_STEP':
      return action.delta >= 0 ? `Tăng độ sáng +${action.delta}%` : `Giảm độ sáng ${action.delta}%`;
    case 'BRIGHTNESS_SET':
      return `Độ sáng ${Math.round(action.value)}%`;
    case 'CONTRAST_SET':
      return `Độ tương phản ${Math.round(action.value)}%`;
    case 'ZOOM_STEP':
      return action.delta >= 0 ? `Phóng to +${action.delta}%` : `Thu nhỏ ${action.delta}%`;
    case 'ZOOM_SET':
      return `Khung chiếu ${Math.round(action.value)}%`;
    case 'FOCUS_STEP':
      return action.delta >= 0 ? 'Lấy nét xa +' : 'Lấy nét gần −';
    case 'AUTO_FOCUS':
      return 'Lấy nét tự động';
    case 'KEYSTONE_V_STEP':
      return `Keystone dọc ${action.delta >= 0 ? '+' : ''}${action.delta}°`;
    case 'KEYSTONE_H_STEP':
      return `Keystone ngang ${action.delta >= 0 ? '+' : ''}${action.delta}°`;
    case 'KEYSTONE_SET':
      return `Keystone V${action.vertical}° / H${action.horizontal}°`;
    case 'AUTO_KEYSTONE':
      return 'Cân chỉnh méo hình tự động';
    case 'PICTURE_MODE_SET':
      return `Chế độ ${PICTURE_MODE_LABELS[action.mode]}`;
    case 'ORIENTATION_SET':
      return ORIENTATION_LABELS[action.orientation];
    case 'ECO_TOGGLE':
      return 'Chế độ tiết kiệm Eco';
    case 'FREEZE_TOGGLE':
      return 'Đóng băng hình ảnh';
    case 'BLANK_TOGGLE':
      return 'Tạm tắt màn hình chiếu';
    case 'INPUT_SET':
      return `Nguồn ${INPUT_LABELS[action.input]}`;
    case 'APP_OPEN':
      return `Mở ${APP_LABELS[action.app]}`;
    case 'NAV_DIR': {
      const map = { up: 'Lên', down: 'Xuống', left: 'Trái', right: 'Phải' };
      return `Phím ${map[action.direction]}`;
    }
    case 'NAV_OK':
      return 'Phím Chọn (OK)';
    case 'NAV_BACK':
      return 'Quay lại';
    case 'NAV_HOME':
      return 'Trang chủ';
    case 'NAV_MENU':
      return 'Menu cài đặt';
    case 'MEDIA_PLAY_PAUSE':
      return action.playing === undefined
        ? 'Phát / Tạm dừng'
        : action.playing
          ? 'Tiếp tục phát'
          : 'Tạm dừng';
    case 'MEDIA_SEEK':
      return action.direction === 'forward' ? 'Tua tới +10s' : 'Tua lùi -10s';
    case 'SLEEP_TIMER_SET':
      return action.minutes ? `Hẹn tắt sau ${action.minutes} phút` : 'Hủy hẹn giờ tắt';
    case 'TOUCHPAD_MOVE':
      return 'Di chuyển con trỏ';
    case 'TOUCHPAD_CLICK':
      return 'Chạm chọn con trỏ';
    case 'SCENE_MACRO': {
      const names = { cinema: 'Rạp phim', presentation: 'Thuyết trình', bedtime: 'Đi ngủ' };
      return `Kịch bản ${names[action.scene]}`;
    }
    case 'KEYBOARD_TEXT_SYNC':
      return action.text ? `Nhập chữ: "${action.text}"` : 'Đóng ô nhập chữ';
    case 'KEYBOARD_TEXT_SEND':
      return action.submit
        ? `Tìm kiếm / Gửi: "${action.text}"`
        : `Gửi văn bản: "${action.text}"`;
    case 'KEYBOARD_KEY':
      return `Phím bàn phím: ${action.key}`;
    case 'KEYBOARD_CLEAR':
      return 'Xóa nội dung nhập';
  }
}

export function applyProjectorAction(
  prev: ProjectorState,
  action: RemoteAction
): ProjectorState {
  const now = Date.now();
  const withOsd = (patch: Partial<ProjectorState>, osd: string): ProjectorState => ({
    ...prev,
    ...patch,
    lastOsdMessage: osd,
    lastOsdTimestamp: now,
  });

  if (action.type === 'POWER_TOGGLE') {
    const nextPower = !prev.power;
    return withOsd(
      {
        power: nextPower,
        warmingUp: nextPower,
        blankScreen: false,
        frozen: false,
        menuOpen: false,
        sleepTimerMinutes: nextPower ? prev.sleepTimerMinutes : null,
        sleepTimerEndsAt: nextPower ? prev.sleepTimerEndsAt : null,
      },
      nextPower ? 'Đang bật đèn máy chiếu...' : 'Đã tắt máy chiếu'
    );
  }

  if (action.type === 'POWER_SET') {
    if (action.value === prev.power) {
      return withOsd({}, action.value ? 'Máy chiếu đang bật' : 'Máy chiếu đang ở chế độ chờ');
    }
    return withOsd(
      {
        power: action.value,
        warmingUp: action.value,
        blankScreen: false,
        frozen: false,
        menuOpen: false,
        sleepTimerMinutes: action.value ? prev.sleepTimerMinutes : null,
        sleepTimerEndsAt: action.value ? prev.sleepTimerEndsAt : null,
      },
      action.value ? 'Đang khởi động máy chiếu...' : 'Đang tắt máy chiếu'
    );
  }

  if (action.type === 'SCENE_MACRO') {
    if (action.scene === 'cinema') {
      return withOsd(
        {
          power: true,
          warmingUp: false,
          blankScreen: false,
          pictureMode: 'cinema',
          brightness: 65,
          contrast: 72,
          volume: 70,
          muted: false,
          ecoMode: false,
          activeApp: 'netflix',
          input: 'home',
          mediaPlaying: true,
        },
        'Kịch bản Rạp phim · Sáng 65% · Loa 70%'
      );
    }
    if (action.scene === 'presentation') {
      return withOsd(
        {
          power: true,
          warmingUp: false,
          blankScreen: false,
          pictureMode: 'presentation',
          brightness: 100,
          contrast: 75,
          ecoMode: false,
          input: 'hdmi1',
          activeApp: null,
        },
        'Kịch bản Thuyết trình · HDMI 1 · Sáng 100%'
      );
    }
    const mins = 30;
    return withOsd(
      {
        power: true,
        warmingUp: false,
        blankScreen: false,
        pictureMode: 'night',
        brightness: 35,
        volume: 25,
        muted: false,
        ecoMode: true,
        sleepTimerMinutes: mins,
        sleepTimerEndsAt: now + mins * 60 * 1000,
      },
      'Kịch bản Đi ngủ · Hẹn tắt sau 30 phút'
    );
  }

  // Wake projector automatically when switching inputs/apps
  if (!prev.power && (action.type === 'INPUT_SET' || action.type === 'APP_OPEN')) {
    if (action.type === 'INPUT_SET') {
      return withOsd(
        { power: true, warmingUp: true, input: action.input, activeApp: null, blankScreen: false },
        `Bật máy chiếu · ${INPUT_LABELS[action.input]}`
      );
    }
    return withOsd(
      { power: true, warmingUp: true, input: 'home', activeApp: action.app, blankScreen: false },
      `Bật máy chiếu · Mở ${APP_LABELS[action.app]}`
    );
  }

  if (!prev.power) {
    return withOsd({}, 'Máy chiếu đang tắt · Nhấn Nguồn để bật');
  }

  switch (action.type) {
    case 'VOLUME_STEP': {
      const nextVol = clamp(prev.volume + action.delta, 0, 100);
      return withOsd({ volume: nextVol, muted: nextVol === 0 }, `Âm lượng ${nextVol}%`);
    }
    case 'VOLUME_SET': {
      const nextVol = clamp(Math.round(action.value), 0, 100);
      return withOsd({ volume: nextVol, muted: nextVol === 0 }, `Âm lượng ${nextVol}%`);
    }
    case 'MUTE_TOGGLE': {
      const nextMuted = !prev.muted;
      return withOsd({ muted: nextMuted }, nextMuted ? 'Đã tắt tiếng' : `Âm lượng ${prev.volume}%`);
    }
    case 'MUTE_SET':
      return withOsd(
        { muted: action.value },
        action.value ? 'Đã tắt tiếng' : `Âm lượng ${prev.volume}%`
      );
    case 'BRIGHTNESS_STEP': {
      const nextBrt = clamp(prev.brightness + action.delta, 10, 100);
      return withOsd({ brightness: nextBrt }, `Độ sáng ${nextBrt}%`);
    }
    case 'BRIGHTNESS_SET': {
      const nextBrt = clamp(Math.round(action.value), 10, 100);
      return withOsd({ brightness: nextBrt }, `Độ sáng ${nextBrt}%`);
    }
    case 'CONTRAST_SET': {
      const nextCtr = clamp(Math.round(action.value), 20, 100);
      return withOsd({ contrast: nextCtr }, `Tương phản ${nextCtr}%`);
    }
    case 'ZOOM_STEP': {
      const nextZoom = clamp(prev.zoom + action.delta, 60, 100);
      return withOsd({ zoom: nextZoom }, `Thu phóng ${nextZoom}%`);
    }
    case 'ZOOM_SET': {
      const nextZoom = clamp(Math.round(action.value), 60, 100);
      return withOsd({ zoom: nextZoom }, `Thu phóng ${nextZoom}%`);
    }
    case 'FOCUS_STEP': {
      const nextFocus = clamp(prev.focus + action.delta, 0, 100);
      return withOsd({ focus: nextFocus, autoFocusing: false }, `Ống kính lấy nét ${nextFocus}`);
    }
    case 'AUTO_FOCUS':
      return withOsd({ autoFocusing: true, focus: 50 }, 'Đang lấy nét tự động...');
    case 'KEYSTONE_V_STEP': {
      const nextV = clamp(prev.keystoneV + action.delta, -30, 30);
      return withOsd({ keystoneV: nextV }, `Keystone dọc ${nextV > 0 ? '+' : ''}${nextV}°`);
    }
    case 'KEYSTONE_H_STEP': {
      const nextH = clamp(prev.keystoneH + action.delta, -30, 30);
      return withOsd({ keystoneH: nextH }, `Keystone ngang ${nextH > 0 ? '+' : ''}${nextH}°`);
    }
    case 'KEYSTONE_SET':
      return withOsd(
        {
          keystoneV: clamp(Math.round(action.vertical), -30, 30),
          keystoneH: clamp(Math.round(action.horizontal), -30, 30),
        },
        `Keystone ${Math.round(action.vertical)}° / ${Math.round(action.horizontal)}°`
      );
    case 'AUTO_KEYSTONE':
      return withOsd({ keystoneV: 0, keystoneH: 0 }, 'Đã cân bằng vuông góc tự động');
    case 'PICTURE_MODE_SET': {
      const presets: Record<PictureMode, { brightness: number; contrast: number }> = {
        cinema: { brightness: 68, contrast: 72 },
        bright: { brightness: 100, contrast: 68 },
        sport: { brightness: 88, contrast: 76 },
        presentation: { brightness: 96, contrast: 74 },
        night: { brightness: 38, contrast: 58 },
      };
      return withOsd(
        { pictureMode: action.mode, ...presets[action.mode] },
        `Chế độ hình ảnh: ${PICTURE_MODE_LABELS[action.mode]}`
      );
    }
    case 'ORIENTATION_SET':
      return withOsd(
        { orientation: action.orientation },
        `Hướng chiếu: ${ORIENTATION_LABELS[action.orientation]}`
      );
    case 'ECO_TOGGLE': {
      const nextEco = action.value === undefined ? !prev.ecoMode : action.value;
      return withOsd(
        { ecoMode: nextEco, brightness: nextEco ? Math.min(prev.brightness, 55) : prev.brightness },
        nextEco ? 'Đã bật chế độ Eco tiết kiệm đèn' : 'Đã tắt chế độ Eco'
      );
    }
    case 'FREEZE_TOGGLE': {
      const nextFrozen = action.value === undefined ? !prev.frozen : action.value;
      return withOsd({ frozen: nextFrozen }, nextFrozen ? 'Đã đóng băng khung hình' : 'Đã mở lại khung hình');
    }
    case 'BLANK_TOGGLE': {
      const nextBlank = action.value === undefined ? !prev.blankScreen : action.value;
      return withOsd(
        { blankScreen: nextBlank },
        nextBlank ? 'Đã tạm tắt tia chiếu' : 'Đã mở lại tia chiếu'
      );
    }
    case 'INPUT_SET':
      return withOsd(
        { input: action.input, activeApp: null, blankScreen: false, menuOpen: false },
        `Nguồn tín hiệu: ${INPUT_LABELS[action.input]}`
      );
    case 'APP_OPEN':
      return withOsd(
        { input: 'home', activeApp: action.app, blankScreen: false, menuOpen: false, mediaPlaying: true },
        `Đang mở ${APP_LABELS[action.app]}`
      );
    case 'NAV_DIR': {
      const total = 6;
      let nextIdx = prev.focusedTileIndex;
      if (action.direction === 'right') nextIdx = (prev.focusedTileIndex + 1) % total;
      if (action.direction === 'left') nextIdx = (prev.focusedTileIndex - 1 + total) % total;
      if (action.direction === 'down') nextIdx = (prev.focusedTileIndex + 3) % total;
      if (action.direction === 'up') nextIdx = (prev.focusedTileIndex - 3 + total) % total;
      return withOsd({ focusedTileIndex: nextIdx }, describeRemoteAction(action));
    }
    case 'NAV_OK': {
      if (prev.input === 'home' && !prev.activeApp) {
        const apps: SmartAppId[] = ['youtube', 'netflix', 'fptplay', 'kplus', 'browser', 'gallery'];
        const chosen = apps[prev.focusedTileIndex % apps.length];
        return withOsd(
          { activeApp: chosen, mediaPlaying: true },
          `Đã chọn mở ${APP_LABELS[chosen]}`
        );
      }
      return withOsd({ mediaPlaying: !prev.mediaPlaying }, 'Đã xác nhận (OK)');
    }
    case 'NAV_BACK':
      if (prev.menuOpen) {
        return withOsd({ menuOpen: false }, 'Đóng Menu');
      }
      if (prev.activeApp) {
        return withOsd({ activeApp: null, input: 'home' }, 'Quay lại Màn hình chính');
      }
      return withOsd({}, 'Quay lại');
    case 'NAV_HOME':
      return withOsd(
        { input: 'home', activeApp: null, menuOpen: false, blankScreen: false },
        'Màn hình chính'
      );
    case 'NAV_MENU':
      return withOsd({ menuOpen: !prev.menuOpen }, prev.menuOpen ? 'Đóng Menu' : 'Menu cài đặt');
    case 'MEDIA_PLAY_PAUSE': {
      const nextPlaying = action.playing === undefined ? !prev.mediaPlaying : action.playing;
      return withOsd({ mediaPlaying: nextPlaying }, nextPlaying ? 'Đang phát' : 'Tạm dừng');
    }
    case 'MEDIA_SEEK':
      return withOsd(
        {},
        action.direction === 'forward' ? 'Tua tới +10 giây' : 'Tua lùi -10 giây'
      );
    case 'SLEEP_TIMER_SET':
      return withOsd(
        {
          sleepTimerMinutes: action.minutes,
          sleepTimerEndsAt: action.minutes ? now + action.minutes * 60 * 1000 : null,
        },
        action.minutes ? `Hẹn tắt sau ${action.minutes} phút` : 'Đã hủy hẹn giờ tắt'
      );
    case 'TOUCHPAD_MOVE':
      return {
        ...prev,
        cursorX: clamp(prev.cursorX + action.dx, 4, 96),
        cursorY: clamp(prev.cursorY + action.dy, 6, 94),
      };
    case 'TOUCHPAD_CLICK':
      return withOsd({ mediaPlaying: !prev.mediaPlaying }, 'Đã chạm chọn');
    case 'KEYBOARD_TEXT_SYNC':
      return {
        ...prev,
        typedText: action.text,
        keyboardActiveOnScreen: action.text.length > 0,
      };
    case 'KEYBOARD_TEXT_SEND': {
      const trimmed = action.text.trim();
      if (!trimmed) return prev;
      return withOsd(
        {
          typedText: action.submit ? '' : trimmed,
          lastSubmittedQuery: trimmed,
          keyboardActiveOnScreen: true,
        },
        action.submit ? `Tìm trên máy chiếu: "${trimmed}"` : `Đã nhập: "${trimmed}"`
      );
    }
    case 'KEYBOARD_KEY':
      return withOsd(
        { keyboardActiveOnScreen: true },
        `Gửi phím: ${action.key}`
      );
    case 'KEYBOARD_CLEAR':
      return withOsd(
        { typedText: '', lastSubmittedQuery: null, keyboardActiveOnScreen: false },
        'Đã xóa ô nhập liệu'
      );
  }
}
