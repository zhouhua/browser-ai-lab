import { describe, expect, it } from 'vitest';
import { CAPABILITY_SLUGS, capabilityHref, CATALOG, findModel, modelsForCapability, RETIRED_TEXT_MODELS } from './_catalog';
import { catalogCompletenessErrors } from './_logic';

describe('ai lab catalog', () => {
  it('lists all 11 capabilities', () => {
    expect(CAPABILITY_SLUGS).toHaveLength(11);
  });

  it('gives every capability at least one curated model', () => {
    for (const slug of CAPABILITY_SLUGS)
      expect(modelsForCapability(slug).length).toBeGreaterThan(0);
  });

  it('keeps unique ids inside the catalog', () => {
    const ids = CATALOG.map(item => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('matches the required labels from the product requirements', () => {
    expect(catalogCompletenessErrors()).toEqual([]);
  });

  it('keeps old downloads out of selection and automatic restore', () => {
    for (const retired of RETIRED_TEXT_MODELS) {
      expect(findModel('text-generation', retired.id)).toBeUndefined();
      expect(modelsForCapability('text-generation').some(model => model.source === retired.source)).toBe(false);
    }
  });

  it('keeps text generation on the lab root and can attach a chat id', () => {
    expect(capabilityHref('text-generation')).toBe('/');
    expect(capabilityHref('music', 'chat 1')).toBe('/music?chat=chat%201');
  });
});
