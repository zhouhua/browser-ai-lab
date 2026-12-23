import { expect, it, vi } from 'vitest'
import { capabilityHref, DEFAULT_CAPABILITY } from '../src/core/_catalog'
import { capabilityFromPath, redirectForPath } from '../src/core/_logic'

vi.mock('../src/host/config', () => ({ basePath: '/projects/ai-lab/' }))

it('supports a nested host without intercepting unrelated paths', () => {
  expect(capabilityHref(DEFAULT_CAPABILITY)).toBe('/projects/ai-lab')
  expect(capabilityHref('music', 'chat 1')).toBe('/projects/ai-lab/music?chat=chat%201')
  expect(capabilityFromPath('/projects/ai-lab/')).toBe(DEFAULT_CAPABILITY)
  expect(capabilityFromPath('/projects/ai-lab/vector/')).toBe('vector')
  expect(redirectForPath('/projects/ai-lab/nope')).toBe('/projects/ai-lab')
  expect(redirectForPath('/other')).toBeNull()
})

it('requires an actual model config file', async () => {
  const { missingLocalFiles, resolveCatalogLoad } = await import('../src/core/_logic')
  const model = resolveCatalogLoad('vector', 'minilm')
  expect(missingLocalFiles(model, ['tokenizer_config.json', 'onnx/model.onnx'])).toEqual(['config.json'])
})
