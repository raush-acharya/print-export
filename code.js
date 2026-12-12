// Print Export — Figma side.
// Clones the selected frame, grows it by the bleed (so artwork that runs off the
// edge is really exported), exports it as PDF and hands the bytes to the UI, which
// does the print processing (CMYK, masks -> clips, crop marks, .ai variant).

const EXPORTABLE = ['FRAME', 'COMPONENT', 'INSTANCE'];

figma.showUI(__html__, { width: 400, height: 720, themeColors: true });

const CONTAINERS = ['SECTION', 'GROUP', 'COMPONENT_SET'];

// Expand the selection into the frames to export. Sections and groups are opened
// (at any depth); frames are never opened. Sorted in reading order on the canvas.
function collectFrames(nodes) {
  if (!nodes.length) return { frames: [], container: null, error: 'Select frames or a section to export.' };
  const found = [];
  const walk = (n) => {
    if (n.visible === false) return;
    if (EXPORTABLE.indexOf(n.type) !== -1) found.push(n);
    else if (CONTAINERS.indexOf(n.type) !== -1 && n.children) n.children.forEach(walk);
  };
  nodes.forEach(walk);
  if (!found.length) return { frames: [], container: null, error: 'Select frames or a section.' };
  // Reading order: group into rows (frames whose tops are within half the smallest
  // frame height share a row), rows top to bottom, each row left to right.
  const X = (n) => n.absoluteTransform[0][2], Y = (n) => n.absoluteTransform[1][2];
  const tol = Math.min.apply(null, found.map(n => n.height)) / 2;
  found.sort((a, b) => Y(a) - Y(b));
  const rows = [];
  for (const n of found) {
    const row = rows[rows.length - 1];
    if (row && Y(n) - Y(row[0]) <= tol) row.push(n); else rows.push([n]);
  }
  found.length = 0;
  for (const row of rows) found.push.apply(found, row.sort((a, b) => X(a) - X(b)));
  const container = nodes.length === 1 && CONTAINERS.indexOf(nodes[0].type) !== -1 ? nodes[0].name : null;
  return { frames: found.map(n => ({ id: n.id, name: n.name, w: n.width, h: n.height })), container };
}

function sendSelection() {
  figma.ui.postMessage({ type: 'selection', sel: collectFrames(figma.currentPage.selection) });
}

figma.on('selectionchange', sendSelection);

async function exportWithBleed(id, bleedUnits) {
  const node = await figma.getNodeByIdAsync(id);
  if (!node || EXPORTABLE.indexOf(node.type) === -1) throw new Error('The selected frame is gone.');

  let clone = node.clone();
  if (clone.type === 'INSTANCE') clone = clone.detachInstance();
  figma.currentPage.appendChild(clone);
  // park it far away so it never flashes over the user's work
  clone.x = -1e6;
  clone.y = -1e6;
  try {
    if ('layoutMode' in clone && clone.layoutMode !== 'NONE') clone.layoutMode = 'NONE';
    const kids = clone.children.slice();
    if (bleedUnits > 0) {
      clone.resizeWithoutConstraints(node.width + 2 * bleedUnits, node.height + 2 * bleedUnits);
      for (const k of kids) { k.x += bleedUnits; k.y += bleedUnits; }
    }
    clone.clipsContent = true;
    const bytes = await clone.exportAsync({ format: 'PDF', useAbsoluteBounds: true });
    return bytes;
  } finally {
    clone.remove();
  }
}

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'init') {
    const settings = await figma.clientStorage.getAsync('settings');
    figma.ui.postMessage({ type: 'settings', settings: settings || null });
    sendSelection();
  } else if (msg.type === 'save-settings') {
    await figma.clientStorage.setAsync('settings', msg.settings);
  } else if (msg.type === 'export') {
    try {
      const bytes = await exportWithBleed(msg.id, msg.bleedUnits);
      figma.ui.postMessage({ type: 'pdf', bytes, req: msg.req });
    } catch (e) {
      figma.ui.postMessage({ type: 'error', message: String(e && e.message || e), req: msg.req });
    }
  } else if (msg.type === 'notify') {
    figma.notify(msg.text, { timeout: 4000 });
  } else if (msg.type === 'close') {
    figma.closePlugin();
  }
};
