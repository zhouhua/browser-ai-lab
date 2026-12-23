import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { readConversation, saveTurn } from './_chats';
import { useChats } from './_useChats';

vi.mock('./_chats', async importOriginal => ({
  ...await importOriginal<typeof import('./_chats')>(),
  readConversation: vi.fn(),
  saveTurn: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  history.replaceState(null, '', '/');
});

const chat = { capability: 'text-generation', id: 'old', title: 'test', updated: 1 } as const;

it('drops only an unavailable chat parameter and does not retry it after a remount', async () => {
  history.replaceState({ page: 1 }, '', '/?chat=old&lang=en#content');
  vi.mocked(readConversation).mockResolvedValue({ chat: undefined, turns: [] });
  const { result, unmount } = renderHook(() => useChats('text-generation'));
  await waitFor(() => expect(result.current.opening).toBe(false));
  expect(result.current.warning).toBe('');
  expect(location.search + location.hash).toBe('?lang=en#content');
  expect(history.state).toEqual({ page: 1 });
  unmount();
  renderHook(() => useChats('text-generation'));
  expect(readConversation).toHaveBeenCalledTimes(1);
});

it('keeps valid chat links and restores the conversation', async () => {
  history.replaceState(null, '', '?chat=old');
  vi.mocked(readConversation).mockResolvedValue({ chat, turns: [] });
  const { result } = renderHook(() => useChats('text-generation'));
  await waitFor(() => expect(result.current.chat).toEqual(chat));
  expect(location.search).toBe('?chat=old');
});

it('preserves the link on a database error so the user can retry', async () => {
  history.replaceState(null, '', '?chat=old');
  vi.mocked(readConversation).mockRejectedValue(new Error('read failed'));
  const { result } = renderHook(() => useChats('text-generation'));
  await waitFor(() => expect(result.current.warning).toBe('无法读取本地会话。'));
  expect(location.search).toBe('?chat=old');
});

it('only publishes a new chat link after a successful write', async () => {
  vi.mocked(saveTurn).mockRejectedValueOnce(new Error('write failed'));
  const { result } = renderHook(() => useChats('text-generation'));
  const send = async () => {
    await result.current.begin({ input: { prompt: 'test' }, model: 'local' });
  };
  await act(send);
  expect(location.search).toBe('');
  expect(result.current.warning).toContain('未完整保存');
  await act(send);
  expect(location.search).toBe(`?chat=${result.current.chat?.id}`);
});

it('does not put an old chat id back after navigating away during a save', async () => {
  const { result, unmount } = renderHook(() => useChats('text-generation'));
  let pending: ReturnType<typeof result.current.begin> | undefined;
  act(() => {
    pending = result.current.begin({ input: { prompt: 'test' }, model: 'local' });
  });
  unmount();
  history.replaceState(null, '', '/music?chat=music');
  await pending;
  expect(location.search).toBe('?chat=music');
});
