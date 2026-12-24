import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkCsv, readRules } from '../src/check.ts';
import { CsvError, parseCsv } from '../src/csv.ts';

const cells = (text: string) => parseCsv(text).map((row) => row.cells);
const example = (name: string) => readFileSync(new URL(`../examples/${name}`, import.meta.url), 'utf8');

test('reads quotes, separators and line breaks inside cells', () => {
  assert.deepEqual(cells('a,b\n"x, ""y""","1\n2"'), [['a', 'b'], ['x, "y"', '1\n2']]);
});

test('reads files saved by Excel', () => {
  assert.deepEqual(cells('\uFEFFa;b\r\n1;2,5\r\n'), [['a', 'b'], ['1', '2,5']]);
});

test('keeps the real line number after a cell on two lines', () => {
  assert.deepEqual(parseCsv('a,b\n"1\n2",x\n\n3,y').map((row) => row.line), [1, 2, 5]);
});

test('reports a quote that is never closed', () => {
  assert.throws(() => parseCsv('a,b\n"1,2'), CsvError);
});

test('finds every problem of the example', () => {
  const { rows, problems } = checkCsv(example('products.csv'), readRules(example('products.rules.json')));
  assert.equal(rows, 4);
  assert.deepEqual(problems.map((p) => [p.line, p.column]), [
    [3, 'price'], [4, 'sku'], [4, 'stock'], [5, 'name'], [5, 'status'],
  ]);
});

test('reports missing columns and shifted rows once', () => {
  const { problems } = checkCsv('a,b\n1', { a: { type: 'email' }, c: { required: true } });
  assert.deepEqual(problems.map((p) => p.message), ['This column is missing', '1 cells instead of 2']);
});

test('refuses dates that do not exist', () => {
  const { problems } = checkCsv('d\n2026-02-28\n2026-02-30', { d: { type: 'date' } });
  assert.deepEqual(problems.map((p) => p.line), [3]);
});

test('refuses a typo in the rules', () => {
  assert.throws(() => readRules('{"a": {"requried": true}}'), /requried/);
  assert.throws(() => readRules('{"a": {"type": "toString"}}'), /toString/);
});
