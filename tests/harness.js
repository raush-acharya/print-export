// Test harness: runs the plugin's inline scripts in a Node vm context.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

// Run the <script> block in ui.html whose first line contains `marker`; return its exports.
function loadUiScript(marker) {
  const html = fs.readFileSync(path.join(ROOT, 'ui.html'), 'utf8');
  const re = /<script>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html))) {
    const firstLine = m[1].split('\n')[0];
    if (firstLine.includes(marker)) {
      const self = {};
      const ctx = vm.createContext({ self, TextEncoder, TextDecoder, Uint8Array, CompressionStream, DecompressionStream, Blob, Response, console, setTimeout, clearTimeout });
      vm.runInContext(m[1], ctx, { filename: 'ui.html#' + marker });
      return self;
    }
  }
  throw new Error('no script block with marker ' + marker);
}

// Run code.js with a stubbed `figma` global; return the context.
function loadCode(figmaStub) {
  const src = fs.readFileSync(path.join(ROOT, 'code.js'), 'utf8');
  const figma = Object.assign({
    showUI() {}, on() {}, notify() {}, closePlugin() {},
    ui: { postMessage() {}, onmessage: null },
    currentPage: { selection: [] },
    clientStorage: { async getAsync() { return null; }, async setAsync() {} },
  }, figmaStub || {});
  const ctx = vm.createContext({ figma, __html__: '', console });
  vm.runInContext(src, ctx, { filename: 'code.js' });
  return ctx;
}

module.exports = { loadUiScript, loadCode };
