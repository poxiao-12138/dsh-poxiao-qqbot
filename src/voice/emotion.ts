/**
 * 情绪标记解析与声线配方动态路由：
 * - 把 [[情绪:…]] / [情绪:…] 以及短声线标签（[[耳语]] / [[哭腔]] / [[迷糊]]）抽成表演指令并从正文删除；
 * - 按需匹配内置声线三段公式与单句 guidance_scale，不把所有用例塞进主模型提示词。
 */

export type VoiceStyleId = 'whisper' | 'crying' | 'sleepy';
export type VoiceTransitionPhase = 'soft' | 'full' | 'after_crying';

export interface VoiceStyleContext {
  prevStyle?: VoiceStyleId;
  streak?: number;
}

export interface VoicePerformance {
  instructions: string;
  guidanceScaleEmotion: number;
  style?: VoiceStyleId;
  phase?: VoiceTransitionPhase;
}

export interface VoiceSegment extends VoicePerformance {
  text: string;
}

const CRYING_SOFT_FORMULA = '声音刚有点发闷委屈，眼眶发红微微哽咽，带着一点克制的小哭腔，语速放慢';
const AFTER_CRYING_FORMULA = '刚哭完还带着一点点没散的鼻音，慢慢缓过来';

interface VoiceStylePreset {
  id: VoiceStyleId;
  tagPattern: RegExp;
  keywordPattern: RegExp;
  excludePattern?: RegExp;
  formula: string;
  guidanceScale: number;
}

const VOICE_STYLE_PRESETS: readonly VoiceStylePreset[] = [
  {
    id: 'crying',
    tagPattern: /\[{1,2}\s*(?:哭腔|委屈哭|抽泣)\s*\]{1,2}/g,
    keywordPattern: /哭腔|哭音|哽咽|抽泣|吸鼻子|掉眼泪|含着眼泪|含泪|快哭|要哭|哭着|红着眼/,
    excludePattern: /安慰|哄(?:你|他|她|人|睡)/,
    formula: '声音微微哽咽发颤，带着明显小哭腔和鼻音吸气感，语速放慢拖着轻抖的尾音',
    guidanceScale: 4.5,
  },
  {
    id: 'sleepy',
    tagPattern: /\[{1,2}\s*(?:迷糊|刚睡醒|犯困)\s*\]{1,2}/g,
    keywordPattern: /刚睡醒|刚被叫醒|被叫醒|没睡醒|迷糊|迷迷糊糊|半梦半醒|还没醒透|起床气|犯困|困倦|赖床|睡眼|打哈欠/,
    formula: '刚睡醒还没完全醒透的迷糊软糯感，带一点鼻音和慵懒气声，语速偏慢尾音轻拖',
    guidanceScale: 4.0,
  },
  {
    id: 'whisper',
    tagPattern: /\[{1,2}\s*(?:耳语|悄悄话)\s*\]{1,2}/g,
    keywordPattern: /耳语|悄悄话|全气声|气声耳语|贴麦|贴近麦克风|贴耳|压低声音|轻声哄睡|床边小声/,
    formula: '深夜贴近麦克风的极轻全气声耳语，语速很慢，尾音轻轻散开',
    guidanceScale: 4.5,
  },
];

export function extractEmotionMarkers(text: string): {
  text: string;
  instructions: string;
  style?: VoiceStyleId;
} {
  const found: string[] = [];
  let style: VoiceStyleId | undefined;
  let cleaned = String(text ?? '').replace(
    /\[{1,2}\s*情绪\s*[:：]\s*([^\]\n]{1,120})\]{1,2}/g,
    (_match, inner: string) => {
      const value = String(inner).trim();
      if (value) found.push(value);
      return '';
    },
  );
  for (const preset of VOICE_STYLE_PRESETS) {
    cleaned = cleaned.replace(preset.tagPattern, () => {
      style ??= preset.id;
      return '';
    });
  }
  cleaned = cleaned
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+\n/g, '\n')
    .trim();
  return {
    text: cleaned,
    instructions: found.join('；'),
    ...(style ? { style } : {}),
  };
}

function mergeFormula(base: string, formula: string): string {
  if (!base) return formula;
  const acousticHits = (base.match(/气声|鼻音|语速|尾音|发颤|轻抖|哽咽|吸气/g) ?? []).length;
  const alreadyHasFormula = base.includes(formula) || acousticHits >= 3;
  return alreadyHasFormula ? base : `${base}，${formula}`;
}

export function resolveVoicePerformance(
  instructions: string,
  explicitStyle?: VoiceStyleId,
  defaultEmotionGuidance = 3.5,
  context?: VoiceStyleContext,
): VoicePerformance {
  const base = String(instructions ?? '').trim();
  const preset = explicitStyle
    ? VOICE_STYLE_PRESETS.find((item) => item.id === explicitStyle)
    : VOICE_STYLE_PRESETS.find(
        (item) => item.keywordPattern.test(base) && !item.excludePattern?.test(base),
      );
  if (!preset) {
    if (context?.prevStyle === 'crying') {
      return {
        instructions: mergeFormula(base, AFTER_CRYING_FORMULA),
        guidanceScaleEmotion: defaultEmotionGuidance,
        phase: 'after_crying',
      };
    }
    return {
      instructions: base,
      guidanceScaleEmotion: defaultEmotionGuidance,
    };
  }
  if (preset.id === 'crying' && context && context.prevStyle !== 'crying') {
    return {
      instructions: mergeFormula(base, CRYING_SOFT_FORMULA),
      guidanceScaleEmotion: Math.max(defaultEmotionGuidance, 3.6),
      style: preset.id,
      phase: 'soft',
    };
  }
  const merged = mergeFormula(base, preset.formula);
  return {
    instructions: merged,
    guidanceScaleEmotion: Math.max(defaultEmotionGuidance, preset.guidanceScale),
    style: preset.id,
    ...(preset.id === 'crying' ? { phase: 'full' as const } : {}),
  };
}

const ANY_STYLE_TAG_RE = /\[{1,2}\s*(?:耳语|悄悄话|哭腔|委屈哭|抽泣|迷糊|刚睡醒|犯困)\s*\]{1,2}/g;

function splitBalancedClause(text: string): [string, string] | null {
  const chars = [...text];
  if (chars.length < 16) return null;
  const mid = Math.floor(chars.length / 2);
  let bestIdx = -1;
  let bestDist = Infinity;
  const punctRe = /(?:……|[。！？～~，])/;
  for (let i = 0; i < text.length; i += 1) {
    const m = text.slice(i).match(punctRe);
    if (!m || m.index !== 0) continue;
    const endPos = i + m[0].length;
    const left = text.slice(0, endPos).trim();
    const right = text.slice(endPos).trim();
    if ([...left].length >= 6 && [...right].length >= 6) {
      const dist = Math.abs([...left].length - mid);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = endPos;
      }
    }
  }
  if (bestIdx < 0) return null;
  return [text.slice(0, bestIdx).trim(), text.slice(bestIdx).trim()];
}

export function planVoiceSegments(
  rawText: string,
  options: {
    defaultInstructions?: string;
    defaultEmotionGuidance?: number;
    prevStyle?: VoiceStyleId;
    streak?: number;
  } = {},
): VoiceSegment[] {
  const defaultInstructions = String(options.defaultInstructions ?? '').trim();
  const defaultGs = options.defaultEmotionGuidance ?? 3.5;
  const prevCtx: VoiceStyleContext = { prevStyle: options.prevStyle, streak: options.streak };
  const input = String(rawText ?? '');

  // Case A: 同一条回复中段出现显式声线切换标签（前半句有台词，后半句切进新声线）
  ANY_STYLE_TAG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ANY_STYLE_TAG_RE.exec(input)) !== null) {
    const before = input.slice(0, match.index);
    const beforeExt = extractEmotionMarkers(before);
    if (beforeExt.text) {
      const after = input.slice(match.index);
      const afterExt = extractEmotionMarkers(after);
      if (afterExt.text) {
        const seg1Instr = beforeExt.instructions || (beforeExt.style ? '' : defaultInstructions);
        const seg1Perf = resolveVoicePerformance(seg1Instr, beforeExt.style, defaultGs, prevCtx);
        const seg2Instr = afterExt.instructions || (afterExt.style ? '' : defaultInstructions);
        const seg2Perf = resolveVoicePerformance(seg2Instr, afterExt.style, defaultGs, {
          prevStyle: seg1Perf.style,
          streak: seg1Perf.style === options.prevStyle ? (options.streak ?? 0) + 1 : 1,
        });
        return [
          { text: beforeExt.text, ...seg1Perf },
          { text: afterExt.text, ...seg2Perf },
        ];
      }
    }
  }

  // Case B: 整条回复首次进入长哭腔时，拆成「轻哽咽 3.6 → 深哭腔 4.3」渐进过渡
  const extracted = extractEmotionMarkers(input);
  const baseInstr = extracted.instructions || (extracted.style ? '' : defaultInstructions);
  const perf = resolveVoicePerformance(baseInstr, extracted.style, defaultGs, prevCtx);
  if (perf.style === 'crying' && options.prevStyle !== 'crying') {
    const split = splitBalancedClause(extracted.text);
    if (split) {
      const [first, second] = split;
      const seg1Perf = resolveVoicePerformance(baseInstr, 'crying', defaultGs, { prevStyle: options.prevStyle });
      const seg2Perf = resolveVoicePerformance(baseInstr, 'crying', defaultGs, { prevStyle: 'crying', streak: 1 });
      return [
        { text: first, ...seg1Perf },
        {
          text: second,
          instructions: seg2Perf.instructions,
          guidanceScaleEmotion: Math.max(defaultGs, 4.3),
          style: 'crying',
          phase: 'full',
        },
      ];
    }
  }

  return [{ text: extracted.text, ...perf }];
}

const HUMMING_MARKER = '[[轻哼]]';
const LEGACY_HUMMING_TAG = '[哼歌]';
export const HUMMING_INSTRUCTIONS = '很轻地哼给自己听，跑调也不在乎，气声多，语速慢';
export const HUMMING_PROMPT = '对方想听你唱两句、哼一段或用歌声哄睡时，用语音轻哼。回复以 [[语音]] 开头，下一行先写 ' + HUMMING_MARKER + ' 再写台词。根据当下情境写一两行短句，可以先哼两声「嗯——嗯——」。直接开始，不加解释或情绪标记，语音插件会配轻哼指令。';

export function extractHummingMarker(text: string): { text: string; humming: boolean } {
  const clean = text.replaceAll(HUMMING_MARKER, '').replaceAll(LEGACY_HUMMING_TAG, '');
  return { text: clean.trim(), humming: clean !== text };
}
