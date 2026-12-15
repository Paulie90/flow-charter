import { expect, test } from 'vitest';

test('browser layer measures real SVG text', () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  text.textContent = 'Flow Charter';
  svg.append(text);
  document.body.append(svg);

  expect(text.getBBox().width).toBeGreaterThan(0);
});
