const test = require('node:test');
const assert = require('node:assert');
const { loadUiScript } = require('./harness');
const H = loadUiScript('export-helpers').ExportHelpers;
const plain = (v) => JSON.parse(JSON.stringify(v));

test('fmtLen formats per unit', () => {
  assert.strictEqual(H.fmtLen(842, 'mm'), '297');
  assert.strictEqual(H.fmtLen(595, 'cm'), '21');
  assert.strictEqual(H.fmtLen(842, 'in'), '11.69');
});

test('sizeTag', () => {
  assert.strictEqual(H.sizeTag(842, 595, 'mm'), '297x210mm');
});

test('uniqueNames makes names safe and unique', () => {
  assert.deepStrictEqual(plain(H.uniqueNames(['Arsana', 'arsana', 'Cards/Bibek', '😀'])), ['Arsana', 'arsana 2', 'Cards Bibek', 'export']);
});

test('uniqueNames does not collide with an existing "Name 2"', () => {
  assert.deepStrictEqual(plain(H.uniqueNames(['A', 'A 2', 'A'])), ['A', 'A 2', 'A 3']);
});

test('fileNames', () => {
  assert.deepStrictEqual(plain(H.fileNames(['Arsana'], { unit: 'mm', cmyk: true, sizes: [[842, 595]] })[0]),
    { pdf: 'Arsana - 297x210mm CMYK.pdf', ai: 'Arsana.ai' });
});

test('mergedName', () => {
  assert.strictEqual(H.mergedName('Section 1', 'Arsana', false), 'Section 1 - print.pdf');
  assert.strictEqual(H.mergedName(null, 'Arsana', true), 'Arsana - print CMYK.pdf');
});

test('safeName keeps Devanagari marks and only drops illegal file characters', () => {
  assert.strictEqual(H.safeName('नमस्ते'), 'नमस्ते');
  assert.strictEqual(H.safeName('a/b:c*d?"e<f>g|h\\i'), 'a b c d e f g h i');
  assert.strictEqual(H.safeName('Rock & Roll #1'), 'Rock and Roll 1');
});

test('safeName caps very long names', () => {
  assert.ok(H.safeName('x'.repeat(400)).length <= 150);
});

test('withTimeout rejects a reply that never comes', async () => {
  await assert.rejects(H.withTimeout(new Promise(() => {}), 20, 'Figma did not respond'), /Figma did not respond/);
  assert.strictEqual(await H.withTimeout(Promise.resolve(7), 20, 'x'), 7);
});
