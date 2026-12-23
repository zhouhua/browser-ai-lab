import { describe, expect, it } from 'vitest';
import { CATALOG, DEFAULT_CAPABILITY, REQUIRED_LABELS } from './_catalog';
import {
  accumulateFileProgress,
  canRefineChatTitle,
  canStartHubDownload,
  capabilityFromPath,
  catalogCompletenessErrors,
  compactTitle,
  completeGeneratedText,
  draftChatTitle,
  formatDuration,
  formatReplyTiming,
  formatTokensPerSecond,
  isCatalogModelId,
  isModelWeightFile,
  isPerFileProgress,
  isUnmodifiedLeftClick,
  looksLikeFreeformRepo,
  matchLocalCatalogModel,
  modelLabel,
  needsHighEndConfirm,
  normalizeLabHref,
  parseLocalModelIdentity,
  redirectForPath,
  repeatedTailCutoff,
  resolveCatalogLoad,
  resolveRestore,
  sanitizeGeneratedTitle,
  selectKokoroStyle,
  supportsDirectoryPersistence,
  vectorModeSupport,
} from './_logic';

describe('capability slug routing', () => {
  it('opens text generation at /', () => {
    expect(capabilityFromPath('/')).toBe(DEFAULT_CAPABILITY);
    expect(capabilityFromPath('/')).toBe(DEFAULT_CAPABILITY);
  });

  it('reads a capability slug from the lab path', () => {
    expect(capabilityFromPath('/vector')).toBe('vector');
  });

  it('sends an illegal capability slug back to /', () => {
    expect(capabilityFromPath('/not-a-capability')).toBeNull();
    expect(redirectForPath('/not-a-capability')).toBe('/');
  });

  it('treats a trailing slash as the same lab address', () => {
    expect(normalizeLabHref('/', '')).toBe('/');
    expect(normalizeLabHref('/vector', '?chat=abc')).toBe('/vector?chat=abc');
  });

  it('only intercepts an unmodified left click', () => {
    const plain = { altKey: false, button: 0, ctrlKey: false, metaKey: false, shiftKey: false };
    expect(isUnmodifiedLeftClick(plain)).toBe(true);
    expect(isUnmodifiedLeftClick({ ...plain, metaKey: true })).toBe(false);
    expect(isUnmodifiedLeftClick({ ...plain, button: 1 })).toBe(false);
  });
});

describe('catalog completeness', () => {
  it('covers every required PRD label and leaves Ideogram out', () => {
    expect(catalogCompletenessErrors()).toEqual([]);
    expect(Object.keys(REQUIRED_LABELS)).toHaveLength(11);
  });
});

describe('restore and fallback', () => {
  it('returns to model selection on the first visit', () => {
    expect(resolveRestore({
      canPersistDirectory: true,
      capability: 'text-generation',
      hasDirectoryHandle: false,
      last: null,
    })).toBe('select');
  });

  it('reloads the last successful hub model for that capability only', () => {
    expect(resolveRestore({
      canPersistDirectory: true,
      capability: 'text-generation',
      hasDirectoryHandle: false,
      last: { kind: 'hub', modelId: 'qwen3-1.7b' },
    })).toBe('load-hub');
    expect(resolveRestore({
      canPersistDirectory: true,
      capability: 'vector',
      hasDirectoryHandle: false,
      last: { kind: 'hub', modelId: 'qwen3-1.7b' },
    })).toBe('select');
  });

  it('does not auto-pick another model when the last one is gone', () => {
    expect(resolveRestore({
      canPersistDirectory: true,
      capability: 'text-generation',
      hasDirectoryHandle: false,
      last: { kind: 'hub', modelId: 'removed-model' },
    })).toBe('select');
  });

  it('sends Safari or Firefox back to selection when the last use was a local directory', () => {
    expect(supportsDirectoryPersistence('Mozilla/5.0 Safari/605.1.15', false)).toBe(false);
    expect(resolveRestore({
      canPersistDirectory: false,
      capability: 'vector',
      hasDirectoryHandle: false,
      last: { kind: 'local', modelId: 'e5-small' },
    })).toBe('select');
  });

  it('reuses a remembered Chromium directory handle', () => {
    expect(supportsDirectoryPersistence('Mozilla/5.0 Chrome/131.0.0.0', true)).toBe(true);
    expect(resolveRestore({
      canPersistDirectory: true,
      capability: 'vector',
      hasDirectoryHandle: true,
      last: { kind: 'local', modelId: 'e5-small' },
    })).toBe('load-local');
  });
});

describe('high-end confirm gating', () => {
  it('marks Wan, Qwen-Image, ACE-Step and FLUX.3 Klein as high-end', () => {
    const high = CATALOG.filter(item => needsHighEndConfirm(item)).map(item => item.label);
    expect(high).toEqual(expect.arrayContaining([
      'Wan 2.1 1.3B',
      'Qwen-Image 2.1 Turbo',
      'Qwen-Image 2.1 Base',
      'ACE-Step 1.5 XL Turbo',
      'FLUX.3 Klein',
    ]));
  });

  it('does not start a high-end download until the size and GPU confirm is accepted', () => {
    const wan = CATALOG.find(item => item.id === 'wan-2.1')!;
    expect(canStartHubDownload({ confirmedHighEnd: false, model: wan })).toBe(false);
    expect(canStartHubDownload({ confirmedHighEnd: true, model: wan })).toBe(true);
  });
});

describe('no free-form repo loading', () => {
  it('rejects a hub id that is not on the curated list', () => {
    expect(isCatalogModelId('text-generation', 'some-org/random-model')).toBe(false);
    expect(() => resolveCatalogLoad('text-generation', 'some-org/random-model')).toThrow('精选名单');
    expect(looksLikeFreeformRepo('some-org/random-model')).toBe(true);
  });

  it('loads only by catalog id, even if the string looks like a repo', () => {
    expect(resolveCatalogLoad('text-generation', 'qwen3-1.7b').source).toBe('onnx-community/Qwen3-1.7B-ONNX');
  });
});

describe('local directory matching', () => {
  const qwenFiles = [
    'config.json',
    'tokenizer.json',
    'onnx/model.onnx',
  ];

  it('does not treat a generic config.json folder as the first curated model', () => {
    expect(matchLocalCatalogModel({
      capability: 'text-generation',
      files: ['config.json'],
    })).toBeUndefined();
  });

  it('identifies a local snapshot from config.json instead of the first catalog entry', () => {
    const identity = parseLocalModelIdentity(JSON.stringify({
      _name_or_path: 'onnx-community/Qwen3-1.7B-ONNX',
    }));
    expect(matchLocalCatalogModel({
      capability: 'text-generation',
      files: qwenFiles,
      identity,
    })?.id).toBe('qwen3-1.7b');
  });

  it('rejects an incomplete Supertonic directory that only has two ONNX files', () => {
    expect(matchLocalCatalogModel({
      capability: 'tts',
      files: ['onnx/text_encoder.onnx', 'onnx/vocoder.onnx'],
    })).toBeUndefined();
    expect(matchLocalCatalogModel({
      capability: 'tts',
      files: [
        'onnx/duration_predictor.onnx',
        'onnx/text_encoder.onnx',
        'onnx/vector_estimator.onnx',
        'onnx/vocoder.onnx',
        'onnx/tts.json',
        'onnx/unicode_indexer.json',
        'voice_styles/F1.json',
      ],
    })?.id).toBe('supertonic-3');
  });

  it('keeps image-processing local matching inside the current submode', () => {
    const identity = parseLocalModelIdentity(JSON.stringify({
      _name_or_path: 'Xenova/slimsam-77-uniform',
    }));
    expect(matchLocalCatalogModel({
      capability: 'image-processing',
      files: ['config.json', 'preprocessor_config.json', 'onnx/vision_encoder.onnx'],
      identity,
      imageOp: 'detect',
    })).toBeUndefined();
    expect(matchLocalCatalogModel({
      capability: 'image-processing',
      files: ['config.json', 'preprocessor_config.json', 'onnx/vision_encoder.onnx'],
      identity,
      imageOp: 'segment',
    })?.id).toBe('slimsam');
  });
});

describe('vector mode support', () => {
  it('lets MiniLM compare text and keeps image modes on vision embedders', () => {
    const minilm = CATALOG.find(item => item.id === 'minilm')!;
    const dino = CATALOG.find(item => item.id === 'dinov2-small')!;
    const clip = CATALOG.find(item => item.id === 'clip-vit-b32')!;
    expect(vectorModeSupport(minilm, 'text')).toBe(true);
    expect(vectorModeSupport(minilm, 'image')).toBe(false);
    expect(vectorModeSupport(dino, 'image')).toBe(true);
    expect(vectorModeSupport(dino, 'text')).toBe(false);
    expect(vectorModeSupport(clip, 'image-text')).toBe(true);
    expect(vectorModeSupport(minilm, 'image-text')).toBe(false);
  });
});

describe('kokoro style packing', () => {
  it('selects the 256-d style row that matches the token count', () => {
    const voice = new Float32Array(510 * 256);
    voice[10 * 256] = 0.5;
    const style = selectKokoroStyle(voice, 12);
    expect(style).toHaveLength(256);
    expect(style[0]).toBe(0.5);
  });
});

describe('download progress', () => {
  it('treats tokenizer and config files as non-weight downloads', () => {
    expect(isModelWeightFile('tokenizer.json')).toBe(false);
    expect(isModelWeightFile('config.json')).toBe(false);
    expect(isModelWeightFile('onnx/model_fp16.onnx')).toBe(true);
    expect(isModelWeightFile('https://huggingface.co/org/model/resolve/main/onnx/model_fp16.onnx')).toBe(true);
  });

  it('adds up every model file instead of reporting only the current file', () => {
    const first = accumulateFileProgress({}, 'onnx/encoder_model.onnx', 10_000_000, 20_000_000);
    const second = accumulateFileProgress(first.files, 'onnx/decoder_model_merged.onnx', 5_000_000, 30_000_000);
    expect(second.loaded).toBe(15_000_000);
    expect(second.total).toBe(50_000_000);
    expect(second.ratio).toBeCloseTo(15_000_000 / 50_000_000);
  });

  it('counts one model file once when progress reports both a path and a full URL', () => {
    const first = accumulateFileProgress({}, 'onnx/model_q4f16.onnx', 40_000_000, 117_700_000);
    const second = accumulateFileProgress(
      first.files,
      'https://huggingface.co/org/model/resolve/main/onnx/model_q4f16.onnx',
      80_000_000,
      117_700_000,
    );
    expect(second.total).toBe(117_700_000);
    expect(second.loaded).toBe(80_000_000);
  });

  it('ignores aggregate progress events that would double-count the same files', () => {
    expect(isPerFileProgress({ file: 'onnx/model_q4f16.onnx', status: 'progress' })).toBe(true);
    expect(isPerFileProgress({ status: 'progress_total' })).toBe(false);
  });
});

describe('model labels and reply speed', () => {
  it('appends the quantization name when the model declares one', () => {
    expect(modelLabel('SmolLM2 135M Instruct', 'fp16')).toBe('SmolLM2 135M Instruct · fp16');
    expect(modelLabel('Whisper Tiny')).toBe('Whisper Tiny');
  });

  it('formats reply speed as tokens per second', () => {
    expect(formatTokensPerSecond(18.24)).toBe('18.2 tokens/s');
    expect(formatTokensPerSecond(126.6)).toBe('127 tokens/s');
  });

  it('lists token count, elapsed time, then average speed', () => {
    const timing = { elapsedSeconds: 1.94, outputTokens: 128, tokensPerSecond: 66.24 };
    expect(formatReplyTiming(timing)).toBe('共 128 tokens，用时 1.9 秒，平均 66.2 tokens/s');
    expect(formatReplyTiming(timing, true)).toBe('128 tokens, 1.9 s, 66.2 tokens/s average');
    expect(formatDuration(75.2)).toBe('1 分 15 秒');
  });

  it('keeps the longer decoded reply when streaming stops before the last tokens', () => {
    expect(completeGeneratedText('Hello wor', 'Hello world.')).toBe('Hello world.');
    expect(completeGeneratedText('Hello world.', '')).toBe('Hello world.');
  });
});

describe('repeated generation', () => {
  const sentence = Array.from({ length: 16 }, (_, i) => BigInt(i));
  it('keeps the introduction and one copy of a looping sentence', () => {
    expect(repeatedTailCutoff([99n, ...sentence, ...sentence, ...sentence])).toBe(17);
    expect(repeatedTailCutoff(Array.from<bigint>({ length: 36 }).fill(42n))).toBe(1);
  });

  it('allows a repeated quote or short emphasis and normal long replies', () => {
    expect(repeatedTailCutoff([...sentence, ...sentence, ...sentence.slice(0, 10)])).toBeUndefined();
    expect(repeatedTailCutoff([1n, 2n, 1n, 2n, 1n, 2n])).toBeUndefined();
    expect(repeatedTailCutoff(Array.from({ length: 2048 }, (_, i) => BigInt(i)))).toBeUndefined();
  });

  it('detects long repeated list entries with changing numbers', () => {
    const row = [...sentence, 80n, ...sentence];
    expect(repeatedTailCutoff([91n, ...row, 92n, ...row, 93n, ...row])).toBe(34);
  });
});

describe('chat titles', () => {
  it('uses the prompt, lyrics, or query before falling back to the capability name', () => {
    expect(draftChatTitle({
      capabilityLabel: '图像编辑',
      prompt: '  Turn Picture 1 into a watercolor painting  ',
    })).toBe('Turn Picture 1 into a watercolo…');
    expect(draftChatTitle({
      capabilityLabel: '音乐生成',
      lyrics: '[Verse]\n窗边有一点光',
    })).toBe('[Verse] 窗边有一点光');
    expect(draftChatTitle({
      capabilityLabel: '图像处理',
      modeLabel: '检测',
      query: 'cat',
    })).toBe('cat');
    expect(draftChatTitle({
      capabilityLabel: '图像超分',
    })).toBe('图像超分');
    expect(draftChatTitle({
      capabilityLabel: '语音识别',
      outputText: '今天天气很好，我们去公园散步吧。',
    })).toBe('今天天气很好，我们去公园散步吧。');
  });

  it('keeps a generated title only when the model returned a short usable line', () => {
    expect(compactTitle('标题：窗边的猫')).toBe('窗边的猫');
    expect(sanitizeGeneratedTitle('窗边的猫\n这是解释', '图像编辑')).toBe('窗边的猫');
    expect(sanitizeGeneratedTitle('只输出标题', '图像编辑')).toBe('图像编辑');
    expect(sanitizeGeneratedTitle(
      '在这段内容中，我们可以使用一个独立的本地模型来生成一个标题，并且继续解释。',
      '用一句话介绍浏览器里的本地模型',
    )).toBe('用一句话介绍浏览器里的本地模型');
    expect(canRefineChatTitle({ capability: 'text-generation', task: 'text-generation' })).toBe(true);
    expect(canRefineChatTitle({ capability: 'text-generation', task: 'translation' })).toBe(false);
    expect(canRefineChatTitle({ capability: 'image-edit' })).toBe(false);
  });
});
