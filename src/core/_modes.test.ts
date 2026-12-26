import { describe, expect, it } from 'vitest';
import { examplesFor, vectorInput, vectorModes } from './_modes';

const photos = {
  horse: 'field.webp',
  meerkat: 'animal.webp',
  street: 'city.webp',
  sunrise: 'lake.webp',
  sunrise2: 'dawn.webp',
  train: 'train.webp',
};

describe('lab modes', () => {
  it('pairs each writing task with a short instruction and a separate source', () => {
    const presets = examplesFor('text-generation', 'text');
    expect(presets.map(item => item.id)).toEqual(['chat', 'translate', 'summarize', 'rewrite', 'classify', 'extract']);
    for (const { description, input } of presets) {
      expect(description).toBeTruthy();
      expect(input.prompt).toMatch(/.+\n.+/);
    }
  });

  it('offers only source sentences for the translation pipeline', () => {
    const examples = examplesFor('text-generation', 'text', undefined, { id: 'nllb-600m', task: 'translation' });
    expect(examples.map(item => item.input.prompt)).toEqual([
      '明天上午九点在图书馆门口见。',
      '请问去火车站的公交车在哪里坐？',
    ]);
  });

  it('offers Chinese and English samples before choosing a model and for bilingual Kokoro', () => {
    const all = examplesFor('tts', 'text');
    expect(all).toHaveLength(6);
    expect(examplesFor('tts', 'text', undefined, { id: 'kokoro-zh' })).toEqual(all);
  });

  it('offers English only for SpeechT5', () => {
    const samples = examplesFor('tts', 'text', undefined, { id: 'speecht5' });
    expect(samples.map(item => item.input.speechLanguage)).toEqual(['en', 'en', 'en']);
  });

  it('sets the language of each Supertonic sample and excludes Chinese', () => {
    const samples = examplesFor('tts', 'text', undefined, { id: 'supertonic-3' });
    const languages = samples.map(item => item.input.speechLanguage);
    expect(new Set(languages)).toEqual(new Set(['de', 'en', 'es', 'fr', 'ja', 'ko']));
  });

  it('pairs local recordings with their spoken language and limits Moonshine to English', () => {
    const all = examplesFor('asr', 'text');
    expect(all.map(item => item.input.srcLang)).toEqual(['zh', 'en', 'zh', 'en']);
    expect(new Set(all.map(item => item.input.audioUrl)).size).toBe(4);
    const english = examplesFor('asr', 'text', undefined, { id: 'moonshine-tiny' });
    expect(english).toEqual(all.filter(item => item.input.srcLang === 'en'));
  });

  it('only sends the pair selected by the user to CLIP', () => {
    const draft = { imageUrl: 'a', imageUrl2: 'b', prompt: 'left', prompt2: 'right' };
    expect(vectorInput('text', draft)).toEqual({ prompt: 'left', prompt2: 'right' });
    expect(vectorInput('image', draft)).toEqual({ imageUrl: 'a', imageUrl2: 'b' });
    expect(vectorInput('image-text', draft)).toEqual({ imageUrl: 'a', prompt: 'left' });
  });

  for (const [mode] of vectorModes) {
    it(`includes complete pairs for ${mode}`, () => {
      const examples = examplesFor('vector', mode, photos);
      expect(examples.length).toBeGreaterThan(1);
      for (const { input } of examples) {
        const values = Object.values(vectorInput(mode, input));
        expect(values).toHaveLength(2);
        expect(values.every(Boolean)).toBe(true);
      }
    });
  }

  it('supplies both a photo and a query for detection and vision', () => {
    for (const { input } of examplesFor('image-processing', 'text', photos)) {
      expect(input.imageUrl).toBeTruthy();
      expect(input.query).toBeTruthy();
    }
    for (const { input } of examplesFor('vision', 'text', photos)) {
      expect(input.imageUrl).toBeTruthy();
      expect(input.prompt).toBeTruthy();
    }
  });
});
