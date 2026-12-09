import { expect, it } from 'vitest';
import { concatWavs, decodeWav, encodeWav } from './audio.ts';

it('concatenates two WAV buffers at 16kHz mono with expected gap duration', () => {
  const sampleRate = 16000;
  const toneA = new Float32Array(sampleRate * 0.2).fill(0.25);
  const toneB = new Float32Array(sampleRate * 0.3).fill(-0.25);
  const wavA = encodeWav(toneA, sampleRate, 1);
  const wavB = encodeWav(toneB, sampleRate, 1);

  const joined = concatWavs([wavA, wavB], { gapMs: 180, fadeMs: 20, sampleRate: 16000, channels: 1 });
  const decoded = decodeWav(joined);
  expect(decoded).not.toBeNull();
  expect(decoded!.sampleRate).toBe(16000);
  expect(decoded!.channels).toBe(1);
  // 0.2s + 0.18s + 0.3s = 0.68s => 10880 frames
  expect(decoded!.samples.length).toBe(Math.round(16000 * 0.68));
});
