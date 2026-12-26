import type { LoadedSession } from './_runtime';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { deleteModelCache, inspectModelsCache } from './_cache';
import AiLab from './_index';
import { resolveCatalogLoad } from './_logic';
import { loadCatalogModel } from './_runtime';

vi.mock('./_cache', () => ({ deleteModelCache: vi.fn(), inspectModelsCache: vi.fn(async () => ({})) }));
vi.mock('./_runtime', () => ({
  detectWebGpu: async () => ({ ok: true }),
  loadCatalogModel: vi.fn(),
}));
vi.mock('./_Sidebar', () => ({ default: () => null }));
vi.mock('../host/useColorMode', () => ({ default: () => ['light'] }));
vi.mock('./_language', () => ({
  useLabLanguage: () => ({ diagnostic: String, tr: (value = '') => value }),
}));

async function choose(trigger: HTMLElement, name: string) {
  fireEvent.keyDown(trigger, { key: 'Enter' });
  const option = await screen.findByRole('option', { name });
  fireEvent.keyDown(option, { key: 'Enter' });
  await waitFor(() => expect(trigger.textContent).toContain(name));
}

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.hasPointerCapture = () => false;
  vi.stubGlobal('ResizeObserver', class {
    disconnect() {}
    observe() {}
    unobserve() {}
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('keeps the loaded session when reselected during another download', async () => {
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

it('keeps voice selection independent from speech samples and edits', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  history.replaceState(null, '', '/tts');
  vi.mocked(loadCatalogModel).mockResolvedValueOnce({
    dispose: vi.fn(async () => {}),
    model: resolveCatalogLoad('tts', 'kokoro-zh'),
    run: vi.fn(),
  });
  render(<AiLab capability="tts" />);
  const voice = screen.getByRole('combobox', { name: '音色' });
  expect(screen.getAllByRole('combobox')).toHaveLength(1);
  const editor = screen.getByRole('textbox', { name: '朗读文本' });
  expect(voice).toHaveProperty('disabled', true);
  const text = '“你还记得街角那家面馆吗？”“当然。老板总说最后一碗了，可咱俩每次去，都能吃上两碗。”';
  fireEvent.click(screen.getByRole('button', { name: /中文 · 老街对话/ }));
  expect(editor).toHaveProperty('value', text);
  fireEvent.click(await screen.findByRole('button', { name: '请先选择模型' }));
  fireEvent.click(await screen.findByRole('button', { name: /Kokoro/ }));
  await waitFor(() => expect(voice.textContent).toContain('中文女声 zf_001'));
  await choose(voice, '中文男声 zm_009');
  expect(editor).toHaveProperty('value', text);
  fireEvent.click(screen.getByRole('button', { name: /中文 · 夜班电台/ }));
  expect(editor).toHaveProperty('value', '晚上好，这里是午夜电台。刚才有位听众问，失眠的时候该听什么？我的建议是，先把明天的闹钟关掉。');
  expect(loadCatalogModel).toHaveBeenCalledOnce();
  expect(voice.textContent).toContain('中文男声 zm_009');
  fireEvent.change(editor, { target: { value: '我的草稿' } });
  await choose(voice, '中文女声 zf_001');
  expect(editor).toHaveProperty('value', '我的草稿');
});

it('switches Supertonic samples with language but preserves custom speech and voice', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  history.replaceState(null, '', '/tts');
  const run = vi.fn();
  vi.mocked(loadCatalogModel).mockResolvedValueOnce({
    dispose: vi.fn(async () => {}),
    model: resolveCatalogLoad('tts', 'supertonic-3'),
    run,
  });
  render(<AiLab capability="tts" />);
  fireEvent.click(await screen.findByRole('button', { name: '请先选择模型' }));
  fireEvent.click(await screen.findByRole('button', { name: /Supertonic/ }));
  const language = await screen.findByRole('combobox', { name: '朗读语言' });
  const voice = screen.getByRole('combobox', { name: '音色' });
  const editor = screen.getByRole('textbox', { name: '朗读文本' });
  await choose(voice, 'M1');
  await choose(language, '日语');
  expect(editor).toHaveProperty('value', expect.stringContaining('終電'));
  fireEvent.click(screen.getByRole('button', { name: /英文 · 登机广播/ }));
  expect(language.textContent).toContain('英语');
  await choose(language, '法语');
  expect(editor).toHaveProperty('value', expect.stringContaining('train'));
  fireEvent.change(editor, { target: { value: 'Bonjour' } });
  await choose(language, '意大利语');
  expect(editor).toHaveProperty('value', 'Bonjour');
  fireEvent.click(screen.getByRole('button', { name: '填入当前语言示例' }));
  expect(editor).toHaveProperty('value', expect.stringContaining('treno'));
  expect(voice.textContent).toContain('M1');
  expect(run).not.toHaveBeenCalled();
});

it('stops one download without deleting files and confirms deletion of another before any cache hit', async () => {
  history.replaceState(null, '', '/');
  const signals = new Map<string, AbortSignal>();
  vi.mocked(loadCatalogModel).mockImplementation(({ modelId, signal }) => new Promise((_resolve, reject) => {
    signals.set(modelId, signal!);
    signal!.addEventListener('abort', () => reject(signal!.reason));
  }));
  render(<AiLab capability="text-generation" />);
  const click = async (name: RegExp) => fireEvent.click(await screen.findByRole('button', { name }));
  await click(/^请先选择模型/);
  await click(/^Qwen3 0\.6B/);
  await click(/^Qwen3 1\.7B/);
  await click(/^停止下载 Qwen3 0\.6B/);
  expect(signals.get('qwen3-0.6b')?.aborted).toBe(true);
  expect(signals.get('qwen3-1.7b')?.aborted).toBe(false);
  expect(deleteModelCache).not.toHaveBeenCalled();
  await click(/^停止并删除下载 Qwen3 1\.7B/);
  expect(signals.get('qwen3-1.7b')?.aborted).toBe(false);
  await click(/^删除$/);
  await waitFor(() => expect(deleteModelCache).toHaveBeenCalledOnce());
  expect(signals.get('qwen3-1.7b')?.aborted).toBe(true);
  expect(vi.mocked(deleteModelCache).mock.calls[0]?.[0].id).toBe('qwen3-1.7b');
  expect(screen.queryByText(/AbortError/)).toBeNull();
});
