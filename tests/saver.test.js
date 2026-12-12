const test = require('node:test');
const assert = require('node:assert');
const { loadUiScript } = require('./harness');
const H = loadUiScript('export-helpers').ExportHelpers;

function fakeDir() {
  const files = {};
  return { files, async getFileHandle(name, o) {
    assert.ok(o && o.create);
    return { async createWritable() { let data; return { async write(d) { data = d; }, async close() { files[name] = data; } }; } };
  } };
}

test('folder picker: files are written into the chosen folder', async () => {
  const dir = fakeDir();
  const s = H.makeSaver({ showDirectoryPicker: async () => dir, download() { throw new Error('should not download'); }, wait: async () => {} });
  const t = await s.pickTarget();
  assert.strictEqual(t.kind, 'dir');
  await s.saveFile(t, 'Arsana.ai', new Uint8Array([1, 2]), 'application/postscript');
  assert.deepStrictEqual(Array.from(dir.files['Arsana.ai']), [1, 2]);
});

test('no picker available: falls back to downloads', async () => {
  const got = [];
  const s = H.makeSaver({ showDirectoryPicker: undefined, download: (b, n) => got.push(n), wait: async () => {} });
  const t = await s.pickTarget();
  assert.strictEqual(t.kind, 'download');
  await s.saveFile(t, 'a.pdf', new Uint8Array(1), 'application/pdf');
  assert.deepStrictEqual(got, ['a.pdf']);
});

test('picker blocked by Figma (SecurityError): falls back to downloads', async () => {
  const s = H.makeSaver({ showDirectoryPicker: async () => { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; }, download() {}, wait: async () => {} });
  assert.strictEqual((await s.pickTarget()).kind, 'download');
});

test('user cancels the picker: rejects with cancelled', async () => {
  const s = H.makeSaver({ showDirectoryPicker: async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; }, download() {}, wait: async () => {} });
  await assert.rejects(s.pickTarget(), /cancelled/);
});

test('saveFile reports when it replaced an existing file in the folder', async () => {
  const dir = fakeDir();
  dir.files['Arsana.ai'] = new Uint8Array([9]);
  const realGet = dir.getFileHandle.bind(dir);
  dir.getFileHandle = async (name, o) => {
    if (!o || !o.create) { if (!(name in dir.files)) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return {}; }
    return realGet(name, o);
  };
  const s = H.makeSaver({ showDirectoryPicker: async () => dir, download() {}, wait: async () => {} });
  const t = await s.pickTarget();
  assert.strictEqual((await s.saveFile(t, 'Arsana.ai', new Uint8Array([1]), 'x')).replaced, true);
  assert.strictEqual((await s.saveFile(t, 'Bibek.ai', new Uint8Array([1]), 'x')).replaced, false);
});
