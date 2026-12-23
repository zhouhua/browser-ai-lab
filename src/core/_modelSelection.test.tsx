import type { LoadedSession } from './_runtime';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { inspectModelsCache } from './_cache';
import AiLab from './_index';
import { resolveCatalogLoad } from './_logic';
import { loadCatalogModel } from './_runtime';

vi.mock('./_cache', () => ({ inspectModelsCache: vi.fn(async () => ({})) }));
vi.mock('./_runtime', () => ({
  detectWebGpu: async () => ({ ok: true }),
  loadCatalogModel: vi.fn(),
}));
vi.mock('./_Sidebar', () => ({ default: () => null }));
vi.mock('../host/useColorMode', () => ({ default: () => ['light'] }));
vi.mock('./_language', () => ({
  useLabLanguage: () => ({ diagnostic: String, tr: (value = '') => value }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('keeps the loaded session when reselected during another download', async () => {
  vi.stubGlobal('ResizeObserver', class {
    disconnect() {}
    observe() {}
    unobserve() {}
  });
  history.replaceState(null, '', '/');
  const active = {
    dispose: vi.fn(async () => {}),
    model: resolveCatalogLoad('text-generation', 'qwen3-0.6b'),
    run: vi.fn(),
  };
  const other = { ...active, dispose: vi.fn(async () => {}), model: resolveCatalogLoad('text-generation', 'qwen3-1.7b') };
  let complete!: (session: LoadedSession) => void;
  const download = new Promise<LoadedSession>((resolve) => {
    complete = resolve;
  });
  vi.mocked(loadCatalogModel).mockResolvedValueOnce(active).mockReturnValueOnce(download);
  render(<AiLab capability="text-generation" />);
  const button = (name: RegExp) => screen.findByRole('button', { name });
  const header = await button(/^请先选择模型/);
  let finishScan!: () => void;
  vi.mocked(inspectModelsCache).mockImplementationOnce(() => new Promise((resolve) => {
    finishScan = () => resolve({});
  }));
  fireEvent.click(await button(/^选择模型$/));
  expect(header.isConnected).toBe(true);
  await act(async () => finishScan());
  expect(await button(/^请先选择模型/)).toBe(header);
  fireEvent.click(await button(/Qwen3 0\.6B/));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(await button(/Qwen3 0\.6B/));
  fireEvent.click(await button(/Qwen3 0\.6B.*已加载/));
  expect(loadCatalogModel).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).toBeNull();

  fireEvent.click(await button(/Qwen3 0\.6B/));
  fireEvent.click(await button(/Qwen3 1\.7B/));
  fireEvent.click(await button(/Qwen3 1\.7B.*正在准备下载/));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(loadCatalogModel).toHaveBeenCalledTimes(2);
  fireEvent.click(await button(/Qwen3 1\.7B/));
  fireEvent.click(await button(/Qwen3 0\.6B.*已加载/));
  expect(screen.queryByRole('dialog')).toBeNull();
  await act(async () => complete(other));
  expect(loadCatalogModel).toHaveBeenCalledTimes(2);
  expect(active.dispose).not.toHaveBeenCalled();
  expect(other.dispose).toHaveBeenCalledOnce();
  expect(await button(/Qwen3 0\.6B/)).toBeTruthy();
});
