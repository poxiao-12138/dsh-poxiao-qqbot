/**
 * 情绪标记解析与声线配方动态路由：
 * - 把 [[情绪:…]] / [情绪:…] 以及短声线标签（[[耳语]] / [[哭腔]] / [[迷糊]]）抽成表演指令并从正文删除；
 * - 按需匹配内置声线三段公式与单句 guidance_scale，不把所有用例塞进主模型提示词。
 */

export type VoiceStyleId = 'whisper' | 'crying' | 'sleepy';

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
    keywordPattern: /哭腔|哭音|哽咽|抽泣|吸鼻子|眼泪|掉眼泪|快哭|要哭|红着眼|委屈|可怜巴巴|求饶|求原谅|求抱抱/,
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

export function resolveVoicePerformance(
  instructions: string,
  explicitStyle?: VoiceStyleId,
  defaultEmotionGuidance = 3.5,
): { instructions: string; guidanceScaleEmotion: number; style?: VoiceStyleId } {
  const base = String(instructions ?? '').trim();
  const preset = explicitStyle
    ? VOICE_STYLE_PRESETS.find((item) => item.id === explicitStyle)
    : VOICE_STYLE_PRESETS.find(
        (item) => item.keywordPattern.test(base) && !item.excludePattern?.test(base),
      );
  if (!preset) {
    return {
      instructions: base,
      guidanceScaleEmotion: defaultEmotionGuidance,
    };
  }
  const acousticHits = (base.match(/气声|鼻音|语速|尾音|发颤|轻抖|哽咽|吸气/g) ?? []).length;
  const alreadyHasFormula = base.includes(preset.formula) || acousticHits >= 3;
  const merged = !base
    ? preset.formula
    : alreadyHasFormula
      ? base
      : `${base}，${preset.formula}`;
  return {
    instructions: merged,
    guidanceScaleEmotion: Math.max(defaultEmotionGuidance, preset.guidanceScale),
    style: preset.id,
  };
}

const HUMMING_MARKER = '[[轻哼]]';
const LEGACY_HUMMING_TAG = '[哼歌]';
export const HUMMING_INSTRUCTIONS = '很轻地哼给自己听，跑调也不在乎，气声多，语速慢';
export const HUMMING_PROMPT = '对方想听你唱两句、哼一段或用歌声哄睡时，用语音轻哼。回复以 [[语音]] 开头，下一行先写 ' + HUMMING_MARKER + ' 再写台词。根据当下情境写一两行短句，可以先哼两声「嗯——嗯——」。直接开始，不加解释或情绪标记，语音插件会配轻哼指令。';

export function extractHummingMarker(text: string): { text: string; humming: boolean } {
  const clean = text.replaceAll(HUMMING_MARKER, '').replaceAll(LEGACY_HUMMING_TAG, '');
  return { text: clean.trim(), humming: clean !== text };
}
