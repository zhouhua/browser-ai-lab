// @vitest-environment node
import type { InterruptableStoppingCriteria, TextStreamer } from '@huggingface/transformers';
import { expect, it, vi } from 'vitest';
import { loadCatalogModel } from './_runtime';

const recordLoad = vi.hoisted(() => vi.fn());
const recordOptions = vi.hoisted(() => vi.fn());

interface GenerationOptions {
  max_new_tokens: number;
  stopping_criteria: InterruptableStoppingCriteria;
  streamer: TextStreamer;
}

// Exercise the actual Transformers streamer and stop signal without downloading weights.
vi.mock('@huggingface/transformers', async (importOriginal) => {
  const transformers = await importOriginal<typeof import('@huggingface/transformers')>();
  const tokenizer = {
    all_special_ids: [],
    decode: (ids: bigint[]) => String.fromCodePoint(...ids.map(Number)),
  };
  const pipeline = () => Object.assign(async (_input: unknown, options: GenerationOptions) => {
    recordOptions(options);
    const { max_new_tokens: limit, stopping_criteria: stop, streamer } = options;
    streamer.put([[99n]]);
    const ids: bigint[] = [];
    while (ids.length < limit && !stop.interrupted) {
      const token = BigInt(65 + ids.length % 12);
      ids.push(token);
      streamer.put([[token]]);
    }
    streamer.end();
    return [{ generated_text: tokenizer.decode(ids) }];
  }, { tokenizer });
  recordLoad.mockImplementation(pipeline);
  return { ...transformers, pipeline: recordLoad };
});

it('interrupts a looping reply before its budget and leaves title generation alone', async () => {
  const session = await loadCatalogModel({ capability: 'text-generation', modelId: 'qwen3-1.7b' });
  const result = await session.run({ prompt: 'test' });
  expect(result.stoppedForRepetition).toBe(true);
  expect(result.text).toBe('ABCDEFGHIJKL');
  expect(result.timing?.outputTokens).toBe(36);
  const title = await session.run({ maxNewTokens: 40, prompt: 'title' });
  expect(title.stoppedForRepetition).toBeUndefined();
  expect(title.text).toHaveLength(40);
});

it('uses the direct chat template only for Qwen3 preset runs', async () => {
  const session = await loadCatalogModel({ capability: 'text-generation', modelId: 'qwen3-1.7b' });
  await session.run({ prompt: 'preset' }, { directAnswer: true });
  expect(recordOptions.mock.lastCall?.[0]).toMatchObject({ tokenizer_encode_kwargs: { enable_thinking: false } });
  await session.run({ prompt: 'custom' });
  expect(recordOptions.mock.lastCall?.[0]).not.toHaveProperty('tokenizer_encode_kwargs');
});

it('avoids graph optimization only for the Qwen3 1.7B WebGPU session', async () => {
  await loadCatalogModel({ capability: 'text-generation', modelId: 'qwen3-1.7b' });
  expect(recordLoad.mock.lastCall?.[2]).toMatchObject({
    device: 'webgpu',
    dtype: 'q4f16',
    session_options: { graphOptimizationLevel: 'disabled' },
  });
  await loadCatalogModel({ capability: 'text-generation', modelId: 'qwen3-0.6b' });
  expect(recordLoad.mock.lastCall?.[2]).not.toHaveProperty('session_options');
});

it('keeps local loading isolated and restores the Hub settings on failure', async () => {
  const { env } = await import('@huggingface/transformers');
  recordLoad.mockImplementationOnce(async () => {
    expect(env.allowLocalModels).toBe(true);
    expect(env.allowRemoteModels).toBe(false);
    expect(env.useBrowserCache).toBe(false);
    expect(await (await env.fetch('/models/test/tokenizer_config.json')).text()).toBe('tokenizer');
    throw new Error('invalid fixture');
  });
  const localFiles = new Map([
    ['config.json', new File(['config'], 'config.json')],
    ['tokenizer_config.json', new File(['tokenizer'], 'tokenizer_config.json')],
    ['onnx/model.onnx', new File([], 'model.onnx')],
  ]);
  await expect(loadCatalogModel({ capability: 'vector', modelId: 'minilm', localFiles })).rejects.toThrow('invalid fixture');
  expect(env.allowLocalModels).toBe(false);
  expect(env.allowRemoteModels).toBe(true);
  expect(env.useBrowserCache).toBe(true);
});
