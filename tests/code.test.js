const test = require('node:test');
const assert = require('node:assert');
const { loadCode } = require('./harness');

let nid = 0;
const node = (type, name, x = 0, y = 0, children, w = 842, h = 595) => ({
  type, id: String(++nid), name, width: w, height: h,
  absoluteTransform: [[1, 0, x], [0, 1, y]], children,
});
const names = (r) => r.frames.map(f => f.name);
const collect = (nodes) => JSON.parse(JSON.stringify(loadCode().collectFrames(nodes)));

test('section expands to its frames in reading order', () => {
  const sec = node('SECTION', 'Section 1', 0, 0, [
    node('FRAME', 'B', 0, 0, []), node('FRAME', 'C', 900, 0, []), node('FRAME', 'A', 0, 700, []),
  ]);
  const r = collect([sec]);
  assert.deepStrictEqual(names(r), ['B', 'C', 'A']);
  assert.strictEqual(r.container, 'Section 1');
  assert.deepStrictEqual(Object.keys(r.frames[0]).sort(), ['h', 'id', 'name', 'w']);
});

test('nested group/section frames are found, frame children are not', () => {
  const a = node('SECTION', 'S', 0, 0, [node('GROUP', 'G', 0, 0, [node('FRAME', 'X', 0, 0, [node('FRAME', 'inner', 5, 5, [])])])]);
  const b = node('SECTION', 'S2', 0, 1000, [node('SECTION', 'S3', 0, 1000, [node('FRAME', 'Y', 0, 1000, [])])]);
  assert.deepStrictEqual(names(collect([a, b])), ['X', 'Y']);
});

test('multi-select of frames, components and instances', () => {
  const r = collect([node('FRAME', 'F', 0, 0, []), node('COMPONENT', 'C', 900, 0, []), node('INSTANCE', 'I', 1800, 0, [])]);
  assert.deepStrictEqual(names(r), ['F', 'C', 'I']);
  assert.strictEqual(r.container, null);
});

test('non-frame selection', () => {
  const r = collect([node('TEXT', 't', 0, 0)]);
  assert.strictEqual(r.error, 'Select frames or a section.');
  assert.deepStrictEqual(r.frames, []);
});

test('empty selection', () => {
  assert.strictEqual(collect([]).error, 'Select frames or a section to export.');
});

test('row tolerance: a frame 1px off its row stays in that row', () => {
  const sec = node('SECTION', 'S', 0, 0, [
    node('FRAME', 'A', 0, 0, []), node('FRAME', 'B', 900, 1, []), node('FRAME', 'C', 1800, 0, []), node('FRAME', 'D', 0, 700, []),
  ]);
  assert.deepStrictEqual(names(collect([sec])), ['A', 'B', 'C', 'D']);
});

test('hidden frames are skipped, component sets are opened', () => {
  const hidden = node('FRAME', 'H', 0, 0, []); hidden.visible = false;
  const set = node('COMPONENT_SET', 'Set', 0, 500, [node('COMPONENT', 'V1', 0, 500, []), node('COMPONENT', 'V2', 900, 500, [])]);
  const sec = node('SECTION', 'S', 0, 0, [hidden, node('FRAME', 'F', 900, 0, []), set]);
  assert.deepStrictEqual(names(collect([sec])), ['F', 'V1', 'V2']);
});
