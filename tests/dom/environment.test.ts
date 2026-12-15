import { expect, test } from 'vitest';

test('dom layer creates SVG elements but computes no layout', () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  document.body.append(svg);

  expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
  expect(svg.getBoundingClientRect().width).toBe(0);
});
