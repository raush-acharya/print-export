// Builds a minimal single-page PDF shaped like Figma's export (one page, one content stream).
function figmaLikePdf(w, h) {
  const content = `0 0.5 0.2 rg 0 0 ${w} ${h} re f\n1 0.84 0 rg 10 10 100 50 re f\n`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << >> /Contents 4 0 R >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let out = '%PDF-1.4\n';
  const xref = [];
  objs.forEach((o, i) => { xref.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xp = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + xref.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xp}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(out, 'latin1'));
}
module.exports = { figmaLikePdf };
