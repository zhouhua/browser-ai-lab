import { describe, expect, it } from 'vitest';
import { audioTime, envelopePath, waveformLevels } from './_waveform';

function buffer(...channels: number[][]) {
  return {
    getChannelData: (index: number) => Float32Array.from(channels[index]!),
    length: channels[0]!.length,
    numberOfChannels: channels.length,
  } as AudioBuffer;
}

describe('audio waveform', () => {
  it('keeps separate positive and negative peaks across both channels', () => {
    const { lower, peak, upper } = waveformLevels(buffer([0, -0.25, 0], [0, 0.5, 1]));
    expect([...upper]).toEqual([0, 0.5, 1]);
    expect([...lower]).toEqual([0, 0.25, 0]);
    expect(peak).toBe(1);
  });

  it('includes the last sample and distinguishes a transient from sustained sound', () => {
    const { peak, rms, upper } = waveformLevels(buffer([1, 1, 0, 0, 1]), 2);
    expect([...upper]).toEqual([1, 1]);
    expect(rms[0]).toBe(1);
    expect(rms[1]).toBeCloseTo(Math.sqrt(1 / 3));
    expect(envelopePath(rms, rms, peak)).toMatch(/^M.*Z$/);
  });

  it('handles silence and short clips without invalid coordinates', () => {
    const { lower, peak, upper } = waveformLevels(buffer([0, 0]));
    expect(envelopePath(upper, lower, peak)).not.toMatch(/NaN|Infinity/);
  });

  it('formats minutes without wrapping at an hour', () => {
    expect(audioTime(0)).toBe('0:00');
    expect(audioTime(3661.9)).toBe('61:01');
  });
});
