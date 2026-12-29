const test = require('node:test');
const assert = require('node:assert');
const { loadUiScript } = require('./harness');
const H = loadUiScript('export-helpers').ExportHelpers;
const plain = (v) => JSON.parse(JSON.stringify(v));

const DEFAULTS = { sizeMode: 'frame', preset: '', width: 30, widthUnit: 'in', unit: 'mm', bleedOn: true, bleed: 0.25, bleedUnit: 'in',
  marks: true, output: 'files', wantPdf: true, wantAi: true, cmyk: true, table: null };

test('migrateSettings(null) gives the defaults', () => {
  assert.deepStrictEqual(plain(H.migrateSettings(null)), DEFAULTS);
});

test('migrateSettings keeps old values and maps px preset to frame mode', () => {
  const r = H.migrateSettings({ preset: 'px', width: 30, unit: 'in', bleed: 3, bleedUnit: 'mm', marks: false, wantPdf: true, wantAi: false, cmyk: true, table: 'x' });
  assert.strictEqual(r.sizeMode, 'frame');
  assert.strictEqual(r.bleed, 3);
  assert.strictEqual(r.bleedUnit, 'mm');
  assert.strictEqual(r.marks, false);
  assert.strictEqual(r.wantAi, false);
  assert.strictEqual(r.table, 'x');
  assert.strictEqual(r.bleedOn, true);
  assert.strictEqual(r.unit, 'mm');
});

test('migrateSettings: old plain custom width (the old default) opens as size-from-frame', () => {
  const r = H.migrateSettings({ preset: '', width: 30, unit: 'in', bleed: 0.25, bleedUnit: 'in', marks: true, wantPdf: true, wantAi: true, cmyk: true, table: '' });
  assert.strictEqual(r.sizeMode, 'frame');
});

test('migrateSettings maps an old named preset to width mode', () => {
  const r = H.migrateSettings({ preset: '30,in', width: 30, unit: 'in', bleed: 0.25, bleedUnit: 'in', marks: true, wantPdf: true, wantAi: true, cmyk: true, table: '' });
  assert.strictEqual(r.sizeMode, 'width');
  assert.strictEqual(r.preset, '30,in');
  assert.strictEqual(r.width, 30);
  assert.strictEqual(r.widthUnit, 'in');
});

test('runBatch continues past a failure', async () => {
  const calls = [];
  const r = await H.runBatch([{ name: 'A' }, { name: 'B' }, { name: 'C' }],
    async (f) => { if (f.name === 'B') throw new Error('boom'); return f.name; },
    (i, n, name) => calls.push([i, n, name]));
  assert.deepStrictEqual(plain(r.ok), ['A', 'C']);
  assert.deepStrictEqual(plain(r.failed), [{ name: 'B', message: 'boom' }]);
  assert.deepStrictEqual(calls, [[1, 3, 'A'], [2, 3, 'B'], [3, 3, 'C']]);
});

test('runBatch is sequential', async () => {
  let running = 0, max = 0;
  await H.runBatch([1, 2, 3].map(n => ({ name: String(n) })), async () => {
    running++; max = Math.max(max, running);
    await new Promise(r => setTimeout(r, 5));
    running--;
  }, () => {});
  assert.strictEqual(max, 1);
});

test('frameJob: size from frame, bleed on/off', () => {
  const s = Object.assign({}, DEFAULTS);
  const f = { w: 842, h: 595 };
  assert.deepStrictEqual(plain(H.frameJob(f, s)), { wPt: 842, hPt: 595, bleedUnits: 18, cropMarks: true });
  assert.strictEqual(H.frameJob(f, Object.assign({}, s, { bleedOn: false })).bleedUnits, 0);
});

test('frameJob: width mode scales each frame by its own ratio', () => {
  const s = Object.assign({}, DEFAULTS, { sizeMode: 'width', width: 210, widthUnit: 'mm', bleed: 3, bleedUnit: 'mm' });
  const j = H.frameJob({ w: 595, h: 842 }, s);
  assert.ok(Math.abs(j.wPt - 595.2756) < 0.01);
  assert.ok(Math.abs(j.hPt - 842.3) < 0.1);
  assert.ok(Math.abs(j.bleedUnits - 8.5 * 595 / 595.2756) < 0.01);
});

test('ft is a display unit: formats sizes, names files and is remembered', () => {
  assert.strictEqual(H.fmtLen(2160, 'ft'), '2.5');
  assert.strictEqual(H.fileNames(['Banner'], { unit: 'ft', cmyk: false, sizes: [[2592, 5184]] })[0].pdf, 'Banner - 3x6ft.pdf');
  assert.strictEqual(H.migrateSettings(Object.assign({}, DEFAULTS, { unit: 'ft' })).unit, 'ft');
});
