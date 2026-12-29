// An image that carries its own SMask ignores the soft mask set with `gs` (PDF spec), so
// Figma wraps background-blur images in a transparency group. Inlining that group must not
// leave the image directly under the mask, or it covers the whole page.
const test = require('node:test');
const assert = require('node:assert');
const zlib = require('node:zlib');
const { loadUiScript } = require('./harness');
const C = loadUiScript('print-core').PrintCore;

function build(objs) {
  let out = '%PDF-1.4\n'; const xref = [];
  objs.forEach((o, i) => { xref.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xp = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + xref.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xp}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(out, 'latin1'));
}
const stream = (dict, s) => `<< ${dict} /Length ${s.length} >>\nstream\n${s}\nendstream`;
const NESTED = 'q 10 10 20 20 re W n 0 0 50 50 re f Q';
const pdf = (pageContent, mask) => build([
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Contents 4 0 R /Resources << /XObject << /F 5 0 R >> /ExtGState << /M << /SMask << /Type /Mask /S /Alpha /G 8 0 R >> >> /N << /SMask /None >> >> >> >>',
  stream('', pageContent),
  stream('/Type /XObject /Subtype /Form /BBox [0 0 100 100] /Group << /S /Transparency >> /Resources << /XObject << /I 6 0 R >> >>', 'q 100 0 0 100 0 0 cm /I Do Q'),
  stream('/Type /XObject /Subtype /Image /Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceRGB /SMask 7 0 R', 'abc'),
  stream('/Type /XObject /Subtype /Image /Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceGray', 'z'),
  // nested clip: not a simple shape, so the mask stays a mask
  stream('/Type /XObject /Subtype /Form /BBox [0 0 100 100] /Group << /S /Transparency >>', mask || NESTED),
]);

// Subtype of what the artwork stream draws last, looked up by resource name.
async function drawn(content) {
  const r = await C.processFigmaPdf(pdf(content), { cropMarks: false, cmyk: true });
  const raw = Buffer.from(r.printPdf).toString('latin1');
  const art = [];
  for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    try { art.push(zlib.inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1')); } catch (e) { /* not deflated */ }
  }
  const name = art.map(s => [...s.matchAll(/\/(Im\w+) Do/g)].pop()).find(Boolean)[1];
  const num = raw.match(new RegExp(`/${name} (\\d+) 0 R`))[1];
  return raw.match(new RegExp(`(?:^|\\n)${num} 0 obj([\\s\\S]*?)stream`))[1].match(/\/Subtype\s*\/(\w+)/)[1];
}

test('image with its own transparency under a kept mask is drawn through a group', async () => {
  assert.strictEqual(await drawn('q /M gs /F Do Q'), 'Form');
});
test('image outside any mask is drawn directly', async () => {
  assert.strictEqual(await drawn('q /F Do Q'), 'Image');
  assert.strictEqual(await drawn('q /M gs Q q /F Do Q'), 'Image');
  assert.strictEqual(await drawn('q /M gs /N gs /F Do Q'), 'Image');
});

// Illustrator ignores this kind of mask, so blur-layer masks have to become clip paths.
test('mask made of a fill plus its stroke clipped to that fill becomes a clip', async () => {
  const mask = 'q 10 10 40 30 re f n Q q 10 10 40 30 re W n q 8 8 44 4 re f n Q Q';
  const r = await C.processFigmaPdf(pdf('q /M gs /F Do Q', mask), { cropMarks: false, cmyk: true });
  assert.strictEqual(r.info.masksToClips, 1);
  assert.strictEqual(r.info.masksKept, 0);
});
test('mask clipped to some other shape stays a mask', async () => {
  const r = await C.processFigmaPdf(pdf('q /M gs /F Do Q'), { cropMarks: false, cmyk: true });
  assert.strictEqual(r.info.masksToClips, 0);
  assert.strictEqual(r.info.masksKept, 1);
});
