import { AvatarState, ExpressionMode } from '../types';

export interface ExpressionTarget {
  mode: ExpressionMode;
  labelVi: string;
  smile: number;      // 0..1
  pucker: number;     // 0..1 (signature Trump "O" mouth)
  brow: number;       // -1 (furrow) .. +1 (raise)
  squint: number;     // 0..1
  headPitchBias: number; // degrees
  headTiltBias: number;  // degrees
  headLeanZ: number;     // forward lean
  gestureEnergy: number; // 0..1.5
  gestureType:
    | 'rest'
    | 'accordion'
    | 'point'
    | 'palm_down'
    | 'dismiss'
    | 'story'
    | 'fist'
    | 'chin'
    | 'listen';
}

export const EXPRESSION_PRESETS: Record<ExpressionMode, ExpressionTarget> = {
  neutral: {
    mode: 'neutral',
    labelVi: 'Bình tĩnh',
    smile: 0.42,
    pucker: 0.0,
    brow: 0.04,
    squint: 0.05,
    headPitchBias: 0,
    headTiltBias: 0,
    headLeanZ: 0,
    gestureEnergy: 0.25,
    gestureType: 'rest',
  },
  listen: {
    mode: 'listen',
    labelVi: 'Lắng nghe',
    smile: 0.35,
    pucker: 0.08,
    brow: 0.28,
    squint: 0.02,
    headPitchBias: 3,
    headTiltBias: 6,
    headLeanZ: 0.05,
    gestureEnergy: 0.2,
    gestureType: 'listen',
  },
  think: {
    mode: 'think',
    labelVi: 'Suy nghĩ',
    smile: 0.14,
    pucker: 0.32,
    brow: -0.25,
    squint: 0.26,
    headPitchBias: -5,
    headTiltBias: -5,
    headLeanZ: -0.02,
    gestureEnergy: 0.35,
    gestureType: 'chin',
  },
  boast: {
    mode: 'boast',
    labelVi: 'Tự hào / Phóng đại',
    smile: 0.68,
    pucker: 0.36,
    brow: 0.42,
    squint: 0.16,
    headPitchBias: -4,
    headTiltBias: 2,
    headLeanZ: 0.03,
    gestureEnergy: 1.25,
    gestureType: 'accordion',
  },
  serious: {
    mode: 'serious',
    labelVi: 'Nhấn mạnh / Hạ giọng',
    smile: 0.08,
    pucker: 0.28,
    brow: -0.42,
    squint: 0.32,
    headPitchBias: 4,
    headTiltBias: 0,
    headLeanZ: 0.07,
    gestureEnergy: 0.85,
    gestureType: 'palm_down',
  },
  attack: {
    mode: 'attack',
    labelVi: 'Phản công / Mỉa mai',
    smile: 0.12,
    pucker: 0.52,
    brow: -0.68,
    squint: 0.38,
    headPitchBias: 3,
    headTiltBias: -4,
    headLeanZ: 0.08,
    gestureEnergy: 1.3,
    gestureType: 'dismiss',
  },
  story: {
    mode: 'story',
    labelVi: 'Kể chuyện ("I said...")',
    smile: 0.54,
    pucker: 0.2,
    brow: 0.32,
    squint: 0.12,
    headPitchBias: -1,
    headTiltBias: 6,
    headLeanZ: 0.03,
    gestureEnergy: 1.0,
    gestureType: 'story',
  },
  fight: {
    mode: 'fight',
    labelVi: 'Chiến thắng / Quyết liệt',
    smile: 0.36,
    pucker: 0.24,
    brow: -0.52,
    squint: 0.28,
    headPitchBias: -3,
    headTiltBias: 0,
    headLeanZ: 0.06,
    gestureEnergy: 1.45,
    gestureType: 'fist',
  },
  point: {
    mode: 'point',
    labelVi: 'Chỉ tay chốt ý',
    smile: 0.3,
    pucker: 0.3,
    brow: -0.18,
    squint: 0.2,
    headPitchBias: 1,
    headTiltBias: 2,
    headLeanZ: 0.06,
    gestureEnergy: 1.15,
    gestureType: 'point',
  },
};

export interface CueEvent {
  charIndex: number;
  mode: ExpressionMode;
  pitchFactor?: number;
  rateFactor?: number;
}

export interface ParsedSpeechScript {
  /** Clean text with bracketed stage directions stripped so TTS never reads them aloud */
  spokenText: string;
  /** Time/character-indexed expression cues extracted from text + rhetorical analysis */
  cues: CueEvent[];
}

function classifyCueTag(tag: string): Partial<CueEvent> | null {
  const t = tag.toLowerCase();
  if (/(hạ giọng|trầm|thì thầm|bật mí|whisper|lower voice|serious)/.test(t)) {
    return { mode: 'serious', pitchFactor: 0.88, rateFactor: 0.9 };
  }
  if (/(dừng lại|phản đối|xua tay|mỉa mai|nhại|dismiss|stop|scorn|sarcas)/.test(t)) {
    return { mode: 'attack', rateFactor: 1.05 };
  }
  if (/(nắm đấm|chiến|fight|fist|quát|hô lớn|shout)/.test(t)) {
    return { mode: 'fight', pitchFactor: 1.04, rateFactor: 1.08 };
  }
  if (/(chỉ tay|point|nhấn mạnh)/.test(t)) {
    return { mode: 'point', rateFactor: 0.96 };
  }
  if (/(cười|tự tin|smile|grin|laugh)/.test(t)) {
    return { mode: 'boast' };
  }
  if (/(suy nghĩ|ngừng|pause|think)/.test(t)) {
    return { mode: 'think' };
  }
  return null;
}

const KEYWORD_RULES: Array<{ mode: ExpressionMode; regex: RegExp }> = [
  {
    mode: 'fight',
    regex:
      /\b(fight|win|winning|victory|maga|great again|never surrender|chiến thắng|thắng lớn|đứng lên|không bao giờ bỏ cuộc|không bao giờ đầu hàng|bất khả chiến bại)\b/i,
  },
  {
    mode: 'attack',
    regex:
      /\b(fake news|disaster|sad!?|terrible|horrible|unfair|loser|weak|trash|stupid|wrong|thảm họa|rác rưởi|yếu ớt|đáng buồn|thiếu công bằng|báo bẩn|truyền thông rác|kẻ thua cuộc|câu hỏi rất tệ|tệ hại)\b/i,
  },
  {
    mode: 'boast',
    regex:
      /\b(tremendous|huge|fantastic|incredible|amazing|best|greatest|billion|record|history|tuyệt vời|khổng lồ|xuất sắc|nhất lịch sử|chưa từng thấy|chưa từng có|đỉnh cao|vĩ đại|rất lớn|cực kỳ lớn|siêu lớn)\b/i,
  },
  {
    mode: 'serious',
    regex:
      /\b(believe me|trust me|frankly|honestly|listen|truth|reality|fact|tin tôi đi|nghe này|thành thật mà nói|sự thật là|cứ chờ xem|chẳng ai hiểu|nói thật nhé|nghiêm túc)\b/i,
  },
  {
    mode: 'story',
    regex:
      /\b(i said|he said|she said|they said|people tell me|many people|tôi bảo|anh ta bảo|ông ta bảo|bà ta bảo|một anh bạn|nhiều người đang nói|họ nói với tôi|tìm đến tôi)\b/i,
  },
  {
    mode: 'point',
    regex:
      /\b(you know|look|remember|first|second|next question|deal|dealmaking|nghe rõ|nhìn đi|câu hỏi tiếp theo|thương vụ|quy tắc|bài học|cách làm)\b/i,
  },
];

export function detectExpressionFromSentence(sentence: string): ExpressionMode {
  const s = sentence.trim();
  if (!s) return 'neutral';

  // Exclamation + ALL CAPS shouting energy
  const hasCapsShout = /\b[A-ZÀ-Ỹ]{3,}\b/.test(s) && s.includes('!');
  for (const rule of KEYWORD_RULES) {
    if (rule.regex.test(s)) {
      if (hasCapsShout && rule.mode === 'boast') return 'fight';
      return rule.mode;
    }
  }
  if (s.includes('!')) return 'boast';
  if (s.includes('?')) return 'point';
  if (s.includes('—') || s.includes('--')) return 'serious';
  return 'story';
}

/**
 * Strips bracketed cues like `[hạ giọng xuống trầm]` so TTS speaks cleanly,
 * while converting them + sentence sentiment into timed 3D expression cues.
 */
export function parseSpeechScript(rawText: string): ParsedSpeechScript {
  const cues: CueEvent[] = [];
  let spoken = '';

  // Walk through text extracting [stage cues]
  const regex = /\[([^\]]+)\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(rawText)) !== null) {
    const segment = rawText.slice(lastIndex, match.index);
    spoken += segment;
    const cueInfo = classifyCueTag(match[1]);
    if (cueInfo && cueInfo.mode) {
      cues.push({
        charIndex: spoken.trim().length,
        mode: cueInfo.mode,
        pitchFactor: cueInfo.pitchFactor,
        rateFactor: cueInfo.rateFactor,
      });
    }
    lastIndex = match.index + match[0].length;
  }
  spoken += rawText.slice(lastIndex);

  // Clean remaining markdown / asterisks for crisp TTS without stripping Vietnamese accents
  const cleanSpoken = spoken
    .replace(/\*+/g, '')
    .replace(/[`#_~>]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Add automatic sentence-level rhetorical cues wherever no explicit cue exists nearby
  const sentenceRegex = /[^.!?;\n]+[.!?;\n]*/g;
  let sMatch: RegExpExecArray | null;
  while ((sMatch = sentenceRegex.exec(cleanSpoken)) !== null) {
    const sText = sMatch[0].trim();
    if (!sText) continue;
    const startIdx = sMatch.index;
    const nearbyExplicit = cues.some(
      (c) => Math.abs(c.charIndex - startIdx) < 16
    );
    if (!nearbyExplicit) {
      cues.push({
        charIndex: startIdx,
        mode: detectExpressionFromSentence(sText),
      });
    }
  }

  cues.sort((a, b) => a.charIndex - b.charIndex);
  if (cues.length === 0) {
    cues.push({ charIndex: 0, mode: 'boast' });
  }

  return {
    spokenText: cleanSpoken,
    cues,
  };
}

export function getActiveModeAtChar(
  cues: CueEvent[],
  charIndex: number,
  avatarState: AvatarState
): ExpressionMode {
  if (avatarState === 'listening') return 'listen';
  if (avatarState === 'thinking') return 'think';
  if (avatarState === 'idle') return 'neutral';

  let active: ExpressionMode = cues[0]?.mode ?? 'boast';
  for (const cue of cues) {
    if (cue.charIndex <= charIndex) {
      active = cue.mode;
    } else {
      break;
    }
  }
  return active;
}
