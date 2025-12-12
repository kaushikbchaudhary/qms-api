import assert from 'node:assert';
import test from 'node:test';
import { computeNextSequence, formatMrnFromPattern } from '../mrnPatternService';

test('formatMrnFromPattern replaces tokens with date and sequence', () => {
  const fixedDate = new Date('2025-02-03T00:00:00Z');
  const result = formatMrnFromPattern('MRN-[DD][MM][YY]-[SQN]', 7, 4, fixedDate);
  assert.strictEqual(result, 'MRN-030225-0007');
});

test('computeNextSequence wraps after reaching maximum size', () => {
  assert.strictEqual(computeNextSequence(9999, 4), 1);
  assert.strictEqual(computeNextSequence(0, 3), 1);
  assert.strictEqual(computeNextSequence(5, 2), 6);
});

test('simulated concurrent generation produces unique sequences', async () => {
  const fixedDate = new Date('2025-01-15T00:00:00Z');
  let current = 0;
  const size = 3;
  const pattern = 'ID-[YY][MM][DD]-[SQN]';
  const generated = new Set<string>();

  const tasks = Array.from({ length: 20 }).map(async () => {
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 5));
    current = computeNextSequence(current, size);
    const mrn = formatMrnFromPattern(pattern, current, size, fixedDate);
    if (generated.has(mrn)) {
      throw new Error(`Duplicate MRN generated: ${mrn}`);
    }
    generated.add(mrn);
  });

  await Promise.all(tasks);
  assert.strictEqual(generated.size, 20);
});
