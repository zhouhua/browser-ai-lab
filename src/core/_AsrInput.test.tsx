import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import AsrInput from './_AsrInput';

vi.mock('./_language', () => ({ useLabLanguage: () => ({ tr: String }) }));

afterEach(cleanup);

function setup(overrides: Partial<ComponentProps<typeof AsrInput>> = {}) {
  const props: ComponentProps<typeof AsrInput> = {
    audioName: '',
    busy: false,
    canStream: true,
    canTranscribe: false,
    instruction: null,
    language: 'auto',
    mic: { cancel: vi.fn(), error: '', recording: null, start: vi.fn(), stop: vi.fn() },
    modelPicker: <button type="button">选择模型</button>,
    onChoose: vi.fn(),
    onLanguage: vi.fn(),
    onRecord: vi.fn(),
    onRemove: vi.fn(),
    ready: true,
    supportsLive: true,
    whisper: false,
    ...overrides,
  };
  const view = render(<AsrInput {...props} />);
  return { props, view };
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

it('offers three independent sources without a send button', () => {
  const { props } = setup();
  fireEvent.click(button('录音'));
  fireEvent.click(button('边录边转'));
  fireEvent.click(button('上传音频'));
  expect(props.onRecord).toHaveBeenNthCalledWith(1, false);
  expect(props.onRecord).toHaveBeenNthCalledWith(2, true);
  expect(props.onChoose).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button', { name: '开始转写' })).toBeNull();
});

it('allows recording and uploading without a model, but gates inference', () => {
  const { props, view } = setup({ canStream: false, ready: false, supportsLive: false });
  expect(button('录音')).toHaveProperty('disabled', false);
  expect(button('上传音频')).toHaveProperty('disabled', false);
  expect(button('边录边转')).toHaveProperty('disabled', true);
  view.rerender(<AsrInput {...props} audioName="sample.wav" />);
  expect(button('开始转写')).toHaveProperty('disabled', true);
  fireEvent.click(button('更换文件'));
  fireEvent.click(button('移除音频'));
  expect(props.onChoose).toHaveBeenCalledOnce();
  expect(props.onRemove).toHaveBeenCalledOnce();
  view.rerender(<AsrInput {...props} audioName="sample.wav" ready canTranscribe />);
  expect(button('开始转写')).toHaveProperty('type', 'submit');
  expect(button('开始转写')).toHaveProperty('disabled', false);
});

it('shows just the recording controls while capturing', () => {
  const { props, view } = setup();
  const recording = { levels: new Float32Array(640), live: true, phase: 'recording' as const, seconds: 65, text: '' };
  view.rerender(<AsrInput {...props} mic={{ ...props.mic, recording }} />);
  expect(screen.getByText('1:05')).toBeTruthy();
  expect(screen.getAllByRole('button')).toHaveLength(2);
  fireEvent.click(button('停止并保存'));
  fireEvent.click(button('取消'));
  expect(props.mic.stop).toHaveBeenCalledOnce();
  expect(props.mic.cancel).toHaveBeenCalledOnce();
});
