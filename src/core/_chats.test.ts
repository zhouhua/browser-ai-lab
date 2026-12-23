import type { Turn } from './_chats';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { displayTurn, snapshotTurn } from './_chats';

const turn: Turn = {
  chatId: 'chat-1',
  created: 100,
  id: 'turn-1',
  input: { prompt: '你好，world' },
  model: 'local',
};

afterEach(() => vi.unstubAllGlobals());

describe('chat history', () => {
  it('preserves prompts, replies, errors and interrupted requests', async () => {
    for (const value of [turn, { ...turn, output: { text: '回复' } }, { ...turn, error: 'Failed' }]) {
      expect(displayTurn(await snapshotTurn(value), new Set())).toEqual(value);
    }
  });

  it('stores attachments as blobs and creates fresh URLs for restored media', async () => {
    const blob = new Blob(['file']);
    vi.stubGlobal('fetch', async () => ({ blob: async () => blob, ok: true }));
    let nextId = 0;
    vi.stubGlobal('URL', { createObjectURL: () => `blob:restored-${++nextId}` });
    const stored = await snapshotTurn({
      ...turn,
      input: { audioUrl: 'blob:sound', imageUrl: 'blob:a', imageUrl2: 'blob:b' },
      output: { audioUrl: 'blob:audio', imageUrl: 'blob:image', videoUrl: 'blob:video' },
    });
    expect(stored.input).toEqual({ audioUrl: blob, imageUrl: blob, imageUrl2: blob });
    expect(stored.output).toEqual({ audioUrl: blob, imageUrl: blob, videoUrl: blob });
    const owned = new Set<string>();
    const restored = displayTurn(stored, owned);
    expect(owned.size).toBe(6);
    expect(owned.has(restored.output!.videoUrl!)).toBe(true);
    expect(owned.has(restored.input.imageUrl!)).toBe(true);
  });

  it('rejects unreadable media instead of saving an expired URL', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, statusText: 'Not found' }));
    await expect(snapshotTurn({ ...turn, output: { audioUrl: 'blob:gone' } })).rejects.toThrow('Not found');
  });
});
