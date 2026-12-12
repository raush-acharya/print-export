const test = require('node:test');
const assert = require('node:assert');
const { loadUiScript } = require('./harness');
const { figmaLikePdf } = require('./fixture');
const C = loadUiScript('print-core').PrintCore;

const opts = (o) => Object.assign({ bleedUnits: 0, cropMarks: true, cmyk: true, colorTable: '', title: 't' }, o);
const nums = (a) => Array.from(a, Number);

test('merged has one page per input, in order, with boxes kept', async () => {
  const a = (await C.processFigmaPdf(figmaLikePdf(842, 595), opts({ cropMarks: false }))).printPdf;
  const b = (await C.processFigmaPdf(figmaLikePdf(595, 842), opts({ cropMarks: false }))).printPdf;
  const merged = await C.mergePdfs([a, b], 'Section 1');
  const pages = await C.inspectPages(merged);
  assert.strictEqual(pages.count, 2);
  assert.strictEqual(pages.pages.length, 2);
  const [p1, p2] = pages.pages;
  assert.ok(p1.MediaBox[2] > p1.MediaBox[3], 'page 1 landscape');
  assert.ok(p2.MediaBox[3] > p2.MediaBox[2], 'page 2 portrait');
  const srcA = (await C.inspectPages(a)).pages[0];
  assert.deepStrictEqual(nums(p1.TrimBox), nums(srcA.TrimBox));
});

test('bleed off with marks on: TrimBox equals BleedBox and marks drawn', async () => {
  const r = await C.processFigmaPdf(figmaLikePdf(842, 595), opts({ bleedUnits: 0, cropMarks: true }));
  const p = (await C.inspectPages(r.printPdf)).pages[0];
  assert.deepStrictEqual(nums(p.TrimBox), nums(p.BleedBox));
  assert.ok(p.content.includes(' l S'), 'crop mark strokes present');
});

test('non-ASCII titles keep the PDF parseable (merged and single)', async () => {
  const one = await C.processFigmaPdf(figmaLikePdf(842, 595), opts({ title: 'Section (1) नमस्ते' }));
  const merged = await C.mergePdfs([one.printPdf], 'Section (1) नमस्ते');
  for (const pdf of [one.printPdf, merged]) {
    const info = await C.inspectInfo(pdf);
    assert.strictEqual(info.Title, 'Section (1) नमस्ते');
  }
});
