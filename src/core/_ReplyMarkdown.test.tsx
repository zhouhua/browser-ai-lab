import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import ReplyMarkdown from './_ReplyMarkdown';

it('updates incomplete streamed markup and renders GFM tables and code', () => {
  const { container, rerender } = render(<ReplyMarkdown text="**本地推" />);
  const text = '**本地推理**\n\n- 一\n- 二\n\n| 名称 |\n| --- |\n| 结果 |\n\n```js\nconst x = 1;\n```';
  rerender(<ReplyMarkdown text={text} />);
  expect(container.querySelector('strong')?.textContent).toBe('本地推理');
  expect(container.querySelectorAll('li')).toHaveLength(2);
  expect(container.querySelector('td')?.textContent).toBe('结果');
  expect(container.querySelector('pre code')?.textContent).toContain('const x = 1;');
});

it('keeps HTML inert and prevents automatic requests to model-provided URLs', () => {
  const text = '<img src=x onerror=alert(1)>\n\n![示意图](https://example.org/x) [X](javascript:alert) [文档](https://example.org)';
  const { container } = render(<ReplyMarkdown text={text} />);
  expect(container.querySelector('img')).toBeNull();
  expect(container.textContent).toContain('示意图');
  expect(container.querySelectorAll('a')).toHaveLength(1);
  expect(container.querySelector('a')?.rel).toContain('noreferrer');
});
