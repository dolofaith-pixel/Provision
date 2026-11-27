// Lightweight Vietnamese Telex & diacritic composition engine for the virtual keyboard

const VOWEL_TONE_TABLE: Record<string, [string, string, string, string, string, string]> = {
  a: ['a', 'á', 'à', 'ả', 'ã', 'ạ'],
  ă: ['ă', 'ắ', 'ằ', 'ẳ', 'ẵ', 'ặ'],
  â: ['â', 'ấ', 'ầ', 'ẩ', 'ẫ', 'ậ'],
  e: ['e', 'é', 'è', 'ẻ', 'ẽ', 'ẹ'],
  ê: ['ê', 'ế', 'ề', 'ể', 'ễ', 'ệ'],
  i: ['i', 'í', 'ì', 'ỉ', 'ĩ', 'ị'],
  o: ['o', 'ó', 'ò', 'ỏ', 'õ', 'ọ'],
  ô: ['ô', 'ố', 'ồ', 'ổ', 'ỗ', 'ộ'],
  ơ: ['ơ', 'ớ', 'ờ', 'ở', 'ỡ', 'ợ'],
  u: ['u', 'ú', 'ù', 'ủ', 'ũ', 'ụ'],
  ư: ['ư', 'ứ', 'ừ', 'ử', 'ữ', 'ự'],
  y: ['y', 'ý', 'ỳ', 'ỷ', 'ỹ', 'ỵ'],
};

// Map any toned vowel back to { baseVowel, toneIndex }
const CHAR_TO_VOWEL_INFO: Record<string, { base: string; tone: number; upper: boolean }> = {};
for (const [base, forms] of Object.entries(VOWEL_TONE_TABLE)) {
  forms.forEach((ch, idx) => {
    CHAR_TO_VOWEL_INFO[ch] = { base, tone: idx, upper: false };
    CHAR_TO_VOWEL_INFO[ch.toUpperCase()] = { base, tone: idx, upper: true };
  });
}

export type ToneIndex = 0 | 1 | 2 | 3 | 4 | 5; // 0=ngang, 1=sắc, 2=huyền, 3=hỏi, 4=ngã, 5=nặng

const TELEX_TONE_MAP: Record<string, ToneIndex> = {
  z: 0,
  s: 1,
  f: 2,
  r: 3,
  x: 4,
  j: 5,
};

function renderVowel(base: string, tone: number, upper: boolean): string {
  const row = VOWEL_TONE_TABLE[base];
  if (!row) return base;
  const out = row[tone] ?? row[0];
  return upper ? out.toUpperCase() : out;
}

function getLastWordSlice(text: string): { prefix: string; word: string } {
  const match = text.match(/^(.*?)([^\s]*)$/);
  if (!match) return { prefix: '', word: text };
  return { prefix: match[1], word: match[2] };
}

function findTargetVowelIndex(chars: string[]): number {
  const vowelIndices: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (CHAR_TO_VOWEL_INFO[chars[i]]) {
      vowelIndices.push(i);
    }
  }
  if (vowelIndices.length === 0) return -1;
  if (vowelIndices.length === 1) return vowelIndices[0];

  // Prioritize vowels with circumflex/breve/horn (ă, â, ê, ô, ơ, ư)
  for (const idx of vowelIndices) {
    const info = CHAR_TO_VOWEL_INFO[chars[idx]];
    if (['ă', 'â', 'ê', 'ô', 'ơ', 'ư'].includes(info.base)) {
      return idx;
    }
  }

  // Handle "qu" and "gi" clusters
  if (
    vowelIndices.length >= 2 &&
    ((chars[0]?.toLowerCase() === 'q' && CHAR_TO_VOWEL_INFO[chars[vowelIndices[0]]]?.base === 'u') ||
      (chars[0]?.toLowerCase() === 'g' && CHAR_TO_VOWEL_INFO[chars[vowelIndices[0]]]?.base === 'i'))
  ) {
    return vowelIndices[1];
  }

  // If word ends with a consonant after the last vowel, place tone on the last vowel; otherwise penultimate
  const lastVowelIdx = vowelIndices[vowelIndices.length - 1];
  const hasTrailingConsonant = lastVowelIdx < chars.length - 1;
  if (hasTrailingConsonant || vowelIndices.length >= 3) {
    return vowelIndices[vowelIndices.length - (vowelIndices.length >= 3 ? 2 : 1)];
  }
  return vowelIndices[0];
}

/**
 * Apply a specific Vietnamese tone mark (1=sắc, 2=huyền, 3=hỏi, 4=ngã, 5=nặng, 0=xóa dấu)
 * to the active word at the end of `text`.
 */
export function applyVietnameseTone(text: string, tone: ToneIndex): string {
  const { prefix, word } = getLastWordSlice(text);
  if (!word) return text;

  const chars = Array.from(word);
  const targetIdx = findTargetVowelIndex(chars);
  if (targetIdx === -1) return text;

  const info = CHAR_TO_VOWEL_INFO[chars[targetIdx]];
  if (!info) return text;

  // Toggle off tone if same tone pressed twice
  const nextTone = info.tone === tone ? 0 : tone;
  chars[targetIdx] = renderVowel(info.base, nextTone, info.upper);
  return prefix + chars.join('');
}

/**
 * Process a typed character using Vietnamese Telex rules when `telexEnabled` is true.
 */
export function applyTelexInput(
  text: string,
  inputChar: string,
  telexEnabled: boolean
): string {
  if (!telexEnabled || inputChar.length !== 1) {
    return text + inputChar;
  }

  const lower = inputChar.toLowerCase();
  const { prefix, word } = getLastWordSlice(text);
  if (!word) {
    return text + inputChar;
  }

  const chars = Array.from(word);
  const lastIdx = chars.length - 1;
  const lastChar = chars[lastIdx];
  const lastLower = lastChar.toLowerCase();
  const lastUpper = lastChar === lastChar.toUpperCase() && lastChar !== lastLower;

  // dd -> đ
  if (lower === 'd' && lastLower === 'd') {
    chars[lastIdx] = lastUpper ? 'Đ' : 'đ';
    return prefix + chars.join('');
  }

  // aa -> â, ee -> ê, oo -> ô
  const doubleVowelMap: Record<string, { from: string; to: string }> = {
    a: { from: 'a', to: 'â' },
    e: { from: 'e', to: 'ê' },
    o: { from: 'o', to: 'ô' },
  };
  if (lower in doubleVowelMap) {
    const rule = doubleVowelMap[lower];
    for (let i = chars.length - 1; i >= 0; i--) {
      const info = CHAR_TO_VOWEL_INFO[chars[i]];
      if (info && info.base === rule.from) {
        chars[i] = renderVowel(rule.to, info.tone, info.upper);
        return prefix + chars.join('');
      }
    }
  }

  // w -> ă / ơ / ư
  if (lower === 'w') {
    for (let i = chars.length - 1; i >= 0; i--) {
      const info = CHAR_TO_VOWEL_INFO[chars[i]];
      if (!info) continue;
      if (info.base === 'a') {
        chars[i] = renderVowel('ă', info.tone, info.upper);
        return prefix + chars.join('');
      }
      if (info.base === 'o') {
        chars[i] = renderVowel('ơ', info.tone, info.upper);
        return prefix + chars.join('');
      }
      if (info.base === 'u') {
        chars[i] = renderVowel('ư', info.tone, info.upper);
        return prefix + chars.join('');
      }
    }
  }

  // Tone keys: s, f, r, x, j, z
  if (lower in TELEX_TONE_MAP) {
    const targetIdx = findTargetVowelIndex(chars);
    if (targetIdx !== -1) {
      const info = CHAR_TO_VOWEL_INFO[chars[targetIdx]];
      const desiredTone = TELEX_TONE_MAP[lower];
      if (info && (desiredTone !== 0 || info.tone !== 0)) {
        // If the exact same tone is already applied, treat key as literal English letter
        if (info.tone === desiredTone && desiredTone !== 0) {
          chars[targetIdx] = renderVowel(info.base, 0, info.upper);
          return prefix + chars.join('') + inputChar;
        }
        chars[targetIdx] = renderVowel(info.base, desiredTone, info.upper);
        return prefix + chars.join('');
      }
    }
  }

  return text + inputChar;
}
