import { expect, it } from 'vitest';
import { extractEmotionMarkers, planVoiceSegments, resolveVoicePerformance } from './emotion.ts';

it('strips explicit voice style tags and routes them to proven formulas and guidance_scale', () => {
  const whisper = extractEmotionMarkers('[[耳语]]\n别硬撑着了……快睡吧。');
  expect(whisper).toEqual({
    text: '别硬撑着了……快睡吧。',
    instructions: '',
    style: 'whisper',
  });
  const whisperPerf = resolveVoicePerformance(whisper.instructions, whisper.style, 3.5);
  expect(whisperPerf.style).toBe('whisper');
  expect(whisperPerf.guidanceScaleEmotion).toBe(4.5);
  expect(whisperPerf.instructions).toContain('极轻全气声耳语');

  const crying = extractEmotionMarkers('[[哭腔]][[情绪:被骂怕了]]对不起嘛……');
  expect(crying).toEqual({
    text: '对不起嘛……',
    instructions: '被骂怕了',
    style: 'crying',
  });
  const cryingPerf = resolveVoicePerformance(crying.instructions, crying.style, 3.5);
  expect(cryingPerf.style).toBe('crying');
  expect(cryingPerf.guidanceScaleEmotion).toBe(4.5);
  expect(cryingPerf.instructions).toContain('被骂怕了');
  expect(cryingPerf.instructions).toContain('鼻音吸气感');
});

it('auto-routes emotion keywords without explicit tags and leaves normal emotions untouched', () => {
  const sleepyPerf = resolveVoicePerformance('刚睡醒还没清醒的软糯语气', undefined, 3.5);
  expect(sleepyPerf.style).toBe('sleepy');
  expect(sleepyPerf.guidanceScaleEmotion).toBe(4.0);

  const normalPerf = resolveVoicePerformance('被夸奖后得意扬扬', undefined, 3.5);
  expect(normalPerf.style).toBeUndefined();
  expect(normalPerf.guidanceScaleEmotion).toBe(3.5);
  expect(normalPerf.instructions).toBe('被夸奖后得意扬扬');
});

it('appends acoustic formula to long plot-only emotion instructions and excludes comforting from crying', () => {
  const sleepyPlotPerf = resolveVoicePerformance('刚被叫醒，迷糊又有点不服气，拖着软软的起床气', undefined, 3.5);
  expect(sleepyPlotPerf.style).toBe('sleepy');
  expect(sleepyPlotPerf.guidanceScaleEmotion).toBe(4.0);
  expect(sleepyPlotPerf.instructions).toContain('刚睡醒还没完全醒透的迷糊软糯感');

  const cryingPlotPerf = resolveVoicePerformance('委屈得快哭了，吸鼻子求原谅', undefined, 3.5);
  expect(cryingPlotPerf.style).toBe('crying');
  expect(cryingPlotPerf.guidanceScaleEmotion).toBe(4.5);
  expect(cryingPlotPerf.instructions).toContain('声音微微哽咽发颤');

  const poutyPerf = resolveVoicePerformance('眼馋又委屈，可怜巴巴撒娇', undefined, 3.5);
  expect(poutyPerf.style).toBeUndefined();
  expect(poutyPerf.guidanceScaleEmotion).toBe(3.5);

  const laughTearsPerf = resolveVoicePerformance('笑出眼泪', undefined, 3.5);
  expect(laughTearsPerf.style).toBeUndefined();
  expect(laughTearsPerf.guidanceScaleEmotion).toBe(3.5);

  const comfortingPerf = resolveVoicePerformance('温柔安慰委屈的对方，轻声哄着', undefined, 3.5);
  expect(comfortingPerf.style).not.toBe('crying');
  expect(comfortingPerf.guidanceScaleEmotion).toBe(3.5);
});

it('prevents whisper from hijacking crying/sleepy and keeps acoustic formulas unless already complete', () => {
  const cryingWhisperMix = resolveVoicePerformance('委屈得快哭了，轻声说求原谅', undefined, 3.5);
  expect(cryingWhisperMix.style).toBe('crying');
  expect(cryingWhisperMix.guidanceScaleEmotion).toBe(4.5);

  const sleepyBreath = resolveVoicePerformance('刚睡醒迷糊，带点气声', undefined, 3.5);
  expect(sleepyBreath.style).toBe('sleepy');
  expect(sleepyBreath.guidanceScaleEmotion).toBe(4.0);
  expect(sleepyBreath.instructions).toContain('刚睡醒还没完全醒透的迷糊软糯感');

  const cryingTail = resolveVoicePerformance('委屈哭腔，尾音拖长', undefined, 3.5);
  expect(cryingTail.style).toBe('crying');
  expect(cryingTail.guidanceScaleEmotion).toBe(4.5);
  expect(cryingTail.instructions).toContain('声音微微哽咽发颤');

  const completeFormula = '声音微微哽咽发颤，带着明显小哭腔和鼻音吸气感，语速放慢拖着轻抖的尾音';
  const alreadyComplete = resolveVoicePerformance(completeFormula, 'crying', 3.5);
  expect(alreadyComplete.instructions).toBe(completeFormula);
});

it('supports cross-turn crying ramp-in (3.6 -> 4.5 -> after_crying) when context is provided', () => {
  const first = resolveVoicePerformance('被误会了', 'crying', 3.5, {});
  expect(first.style).toBe('crying');
  expect(first.phase).toBe('soft');
  expect(first.guidanceScaleEmotion).toBe(3.6);

  const second = resolveVoicePerformance('还是好难过', 'crying', 3.5, { prevStyle: first.style, streak: 1 });
  expect(second.style).toBe('crying');
  expect(second.phase).toBe('full');
  expect(second.guidanceScaleEmotion).toBe(4.5);

  const recovery = resolveVoicePerformance('好啦不哭了', undefined, 3.5, { prevStyle: 'crying', streak: 2 });
  expect(recovery.style).toBeUndefined();
  expect(recovery.phase).toBe('after_crying');
  expect(recovery.guidanceScaleEmotion).toBe(3.5);
  expect(recovery.instructions).toContain('刚哭完还带着一点点没散的鼻音');
});

it('splits mid-reply style transitions and long first-time crying lines into 2 segments, leaving normal lines single', () => {
  const midSwitch = planVoiceSegments('刚刚还挺开心的……\n[[哭腔]] 可是你突然凶我了嘛');
  expect(midSwitch).toHaveLength(2);
  expect(midSwitch[0]!.style).toBeUndefined();
  expect(midSwitch[0]!.text).toBe('刚刚还挺开心的……');
  expect(midSwitch[1]!.style).toBe('crying');
  expect(midSwitch[1]!.guidanceScaleEmotion).toBe(3.6);
  expect(midSwitch[1]!.text).toBe('可是你突然凶我了嘛');

  const longCrying = planVoiceSegments('[[哭腔]] 呜……你是不是嫌弃我吃得太多了呀……我以后少吃两碗行不行嘛……');
  expect(longCrying).toHaveLength(2);
  expect(longCrying[0]!.guidanceScaleEmotion).toBe(3.6);
  expect(longCrying[1]!.guidanceScaleEmotion).toBe(4.3);

  const normal = planVoiceSegments('今天吃白米饭吗？');
  expect(normal).toHaveLength(1);
});
