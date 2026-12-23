import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('every picture of the grade 10 papers exists in a format browsers can show', () => {
  const pictures = readFileSync('public/data/grade10_tests.json', 'utf8').match(/data\/images\/[^"\\]+/g) ?? [];
  expect(pictures.length).toBeGreaterThan(500);
  expect(pictures.filter(src => !/\.(png|jpe?g|gif|webp|svg)$/i.test(src) || !existsSync('public/' + src))).toEqual([]);
});
