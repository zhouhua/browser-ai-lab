// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createSegmenter, recordingBlob, sampleRate } from './_recording';

const frame = new Float32Array(sampleRate / 10).fill(0.25);
const silence = new Float32Array(frame.length);

describe('local microphone capture', () => {
  it('publishes a draft before finishing the same phrase on a pause', () => {
    const segments = createSegmenter();
    for (let i = 0; i < 29; i++)
      expect(segments.push(frame, 0.25)).toBeNull();
    const draft = segments.push(frame, 0.25);
    expect(draft?.final).toBe(false);
    expect(draft?.samples.length).toBe(sampleRate * 3);
    for (let i = 0; i < 4; i++)
      segments.push(silence, 0);
    const final = segments.push(silence, 0);
    expect(final?.final).toBe(true);
    expect(final?.samples.length).toBe(sampleRate * 3.5);
    expect(segments.flush()).toBeNull();
  });

  it('skips silence, flushes short speech and bounds continuous speech', () => {
    const segments = createSegmenter();
    for (let i = 0; i < 60; i++)
      expect(segments.push(silence, 0)).toBeNull();
    segments.push(frame, 0.25);
    expect(segments.flush()?.samples.length).toBe(sampleRate);
    for (let i = 0; i < 119; i++)
      segments.push(frame, 0.25);
    expect(segments.push(frame, 0.25)?.final).toBe(true);
    expect(segments.flush()).toBeNull();
  });

  it('encodes all frames including the partial tail as mono 16-bit WAV', async () => {
    const blob = recordingBlob([frame, new Float32Array([-2, 2])]);
    expect(blob.type).toBe('audio/wav');
    const data = new DataView(await blob.arrayBuffer());
    expect(data.getUint32(24, true)).toBe(sampleRate);
    expect(data.getUint32(40, true)).toBe((frame.length + 2) * 2);
    expect(data.getInt16(data.byteLength - 4, true)).toBe(-32767);
    expect(data.getInt16(data.byteLength - 2, true)).toBe(32767);
  });
});
