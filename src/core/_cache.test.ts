import { describe, expect, it } from 'vitest';
import { cacheFilesForDtype, cacheUrlBelongsToRepo, classifyCache } from './_cache';

describe('model cache inspection', () => {
  it('matches only Hugging Face files from the same repository', () => {
    expect(cacheUrlBelongsToRepo(
      'https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct/resolve/main/onnx/model.onnx',
      'HuggingFaceTB/SmolLM2-135M-Instruct',
    )).toBe(true);
    expect(cacheUrlBelongsToRepo(
      'https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct/resolve/main/config.json',
      'HuggingFaceTB/SmolLM2-135M-Instruct',
    )).toBe(false);
    expect(cacheUrlBelongsToRepo(
      'https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm',
      'HuggingFaceTB/SmolLM2-135M-Instruct',
    )).toBe(false);
  });

  it('marks a model downloaded when a weight file is present', () => {
    expect(classifyCache([
      { bytes: 861, url: 'https://huggingface.co/demo/model/resolve/main/config.json' },
      { bytes: 540_345_794, url: 'https://huggingface.co/demo/model/resolve/main/onnx/model.onnx' },
    ], 90_000_000).state).toBe('cached');
  });

  it('marks a model partial when only small files are cached', () => {
    expect(classifyCache([
      { bytes: 3271, url: 'https://huggingface.co/demo/model/resolve/main/config.json' },
      { bytes: 421_329, url: 'https://huggingface.co/demo/model/resolve/main/onnx/vision_encoder.onnx' },
    ], 2_400_000_000).state).toBe('partial');
  });

  it('marks a model missing when the cache is empty', () => {
    expect(classifyCache([], 90_000_000)).toEqual({ bytes: 0, files: 0, state: 'none' });
  });

  it('counts only the quantized weights selected for the current model', () => {
    const files = cacheFilesForDtype([
      { bytes: 861, url: 'https://huggingface.co/demo/model/resolve/main/config.json' },
      { bytes: 540_345_794, url: 'https://huggingface.co/demo/model/resolve/main/onnx/model.onnx' },
      { bytes: 117_691_126, url: 'https://huggingface.co/demo/model/resolve/main/onnx/model_q4f16.onnx' },
    ], 'q4f16');
    expect(files.map(file => file.url)).toEqual([
      'https://huggingface.co/demo/model/resolve/main/config.json',
      'https://huggingface.co/demo/model/resolve/main/onnx/model_q4f16.onnx',
    ]);
    expect(classifyCache(files, 120_000_000).bytes).toBe(117_691_987);
  });
});
