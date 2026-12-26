import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const baseURL = process.env.LAB_TEST_ORIGIN ?? 'http://127.0.0.1:4388'
const prefix = process.env.LAB_TEST_PREFIX ?? ''
const root = prefix || '/'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ baseURL, locale: 'zh-CN' })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(10000)
  const paths = ['/', '/asr', '/image-edit', '/image-processing', '/image-upscale',
    '/music', '/text-to-image', '/tts', '/vector', '/video', '/vision']
  const source = page.locator('header a')
  for (const path of paths) {
    const route = path === '/' ? root : prefix + path
    const response = await page.goto(route)
    assert.equal(response?.status(), 200)
    await source.waitFor()
    assert.equal(await source.getAttribute('href'), 'https://github.com/zhouhua/browser-ai-lab')
    assert.match(await source.getAttribute('aria-label') ?? '', /查看源码/)
    assert.equal(await page.locator('nav:visible a[aria-current="page"]').getAttribute('href'), route)
    assert.equal(await page.locator('main h2').first().textContent(),
      await page.locator('nav:visible a[aria-current="page"]').innerText())
    await page.setViewportSize({ width: 320, height: 640 })
    assert.ok(await source.evaluate(el => el.getBoundingClientRect().right <= innerWidth))
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.setViewportSize({ width: 1280, height: 820 })
  }
  await page.locator(`nav:visible a[href="${root}"]`).click()
  await page.waitForURL(url => url.pathname.replace(/\/$/, '') === prefix)
  await page.goBack()
  await page.waitForURL(/vision/)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.getByLabel('切换深色').click()
  await page.getByLabel('Switch to English').click()
  await page.getByRole('link', { name: /View source/ }).waitFor()
  await page.reload()
  await source.waitFor()
  assert.match(await source.getAttribute('aria-label') ?? '', /View source/)
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  assert.ok(await page.locator('html.dark').count())
  assert.ok(await source.evaluate(el => el.getBoundingClientRect().right <= innerWidth))
  if (!prefix) for (const name of ['horse', 'meerkat', 'street', 'sunrise', 'sunrise2', 'train']) {
    assert.equal(await page.evaluate(async key => {
      const image = new Image()
      image.src = '/samples/' + key + '.webp'
      await image.decode()
      return image.naturalWidth
    }, name), 800)
  }
  // Exercise the production module worker without downloading a language model.
  await page.goto(root)
  await page.getByRole('button', { name: '切换为中文' }).click()
  await page.getByRole('button', { name: '选择模型', exact: true }).click()
  if (await page.evaluate(async () => !!await navigator.gpu?.requestAdapter())) {
    await page.route('https://huggingface.co/**', route => route.fulfill({ status: 404 }))
    const started = page.waitForEvent('worker')
    const request = page.waitForRequest(/huggingface\.co\/.*config\.json/)
    await page.getByRole('button', { name: /Qwen3 0.6B/ }).click()
    assert.match((await started).url(), /_textWorker.*\.js$/)
    await request
    console.log('Text worker started with a simulated Hub failure')
  }
  await page.goto(prefix + '/asr')
  await page.getByRole('button', { name: /中文 · 亚马逊河/ }).click()
  const audio = page.locator('main audio')
  await audio.waitFor({ state: 'attached' })
  await page.waitForFunction(() => (document.querySelector('audio')?.duration ?? 0) > 0)
  assert.equal(await page.getByRole('button', { name: '开始转写' }).isDisabled(), true)
  assert.equal(await page.locator('[data-message-id]').count(), 0)
  await page.getByRole('button', { name: '移除音频' }).click()
  // Exercise the actual bundled worklet using a silent, synthetic microphone.
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext({ sampleRate: 16000 })
      const dst = ctx.createMediaStreamDestination()
      const osc = ctx.createOscillator()
      osc.connect(dst)
      osc.start()
      await ctx.resume()
      return dst.stream
    }
  })
  await page.getByRole('button', { name: '录音', exact: true }).click()
  await page.getByText('0:01', { exact: true }).waitFor()
  await page.getByRole('button', { name: '停止录音' }).click()
  await page.waitForFunction(() => (document.querySelector('audio')?.duration ?? 0) >= 1)
  await page.goto(prefix + '/tts')
  await page.getByRole('button', { name: /中文 · 老街对话/ }).click()
  assert.match(await page.getByLabel('朗读文本').inputValue(), /面馆/)
  assert.equal(await page.getByRole('combobox', { name: '音色' }).isDisabled(), true)
  console.log('Audio samples, local worklet capture, and speech presets passed')
  assert.deepEqual(errors, [])
  console.log('11 routes, desktop and mobile, history, theme, locale and source link passed')
} finally {
  await browser.close()
}
