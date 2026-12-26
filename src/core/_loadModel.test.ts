import type { TextRequest, TextResponse } from './_textWorker';
import { afterEach, expect, it, vi } from 'vitest';
import { loadModel } from './_loadModel';

const workers: TestWorker[] = [];
class TestWorker {
  onmessage?: (event: { data: TextResponse }) => void;
  postMessage = vi.fn<(data: TextRequest) => void>();
  terminate = vi.fn();

  constructor() {
    workers.push(this);
  }

  reply(data: TextResponse) {
    this.onmessage?.({ data });
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  workers.length = 0;
});

function start(modelId: string) {
  const session = loadModel({ capability: 'text-generation', modelId });
  const worker = workers.at(-1)!;
  expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ modelId, type: 'load' }));
  return { session, worker };
}

it('isolates a model switch and routes streaming and interruption to the new worker', async () => {
  vi.stubGlobal('Worker', TestWorker);
  const small = start('qwen3-0.6b');
  small.worker.reply({ type: 'ready' });
  const first = await small.session;
  const large = start('qwen3-1.7b');
  expect(large.worker).not.toBe(small.worker);
  expect(small.worker.terminate).not.toHaveBeenCalled();
  large.worker.reply({ type: 'ready' });
  const next = await large.session;
  await first.dispose();
  expect(small.worker.terminate).toHaveBeenCalledOnce();
  expect(next.model.id).toBe('qwen3-1.7b');
  const onText = vi.fn();
  const result = next.run({ prompt: 'test' }, { directAnswer: true, onText });
  large.worker.reply({ text: 'hello', type: 'text' });
  expect(onText).toHaveBeenCalledWith('hello');
  next.interrupt?.();
  expect(large.worker.postMessage).toHaveBeenLastCalledWith({ type: 'interrupt' });
  large.worker.reply({ output: { text: 'hello' }, type: 'result' });
  expect(await result).toEqual({ text: 'hello' });
  await next.dispose();
  expect(large.worker.terminate).toHaveBeenCalledOnce();
});

it('releases only the failed worker when a new model cannot allocate memory', async () => {
  vi.stubGlobal('Worker', TestWorker);
  const small = start('qwen3-0.6b');
  small.worker.reply({ type: 'ready' });
  const large = start('qwen3-4b');
  large.worker.reply({ message: 'std::bad_alloc', type: 'error' });
  await expect(large.session).rejects.toThrow('std::bad_alloc');
  expect(large.worker.terminate).toHaveBeenCalledOnce();
  expect(small.worker.terminate).not.toHaveBeenCalled();
  await (await small.session).dispose();
});

it('terminates the targeted worker during a download, but never a ready session', async () => {
  vi.stubGlobal('Worker', TestWorker);
  const pending = new AbortController();
  const ready = new AbortController();
  const first = loadModel({ capability: 'text-generation', modelId: 'qwen3-0.6b', signal: ready.signal });
  const second = loadModel({ capability: 'text-generation', modelId: 'qwen3-1.7b', signal: pending.signal });
  workers[0]!.reply({ type: 'ready' });
  ready.abort();
  pending.abort();
  await expect(second).rejects.toMatchObject({ name: 'AbortError' });
  expect(workers[1]!.terminate).toHaveBeenCalledOnce();
  expect(workers[0]!.terminate).not.toHaveBeenCalled();
  await (await first).dispose();
});
