// Minimal PDF writer: one full-bleed JPEG per A4 page. No dependencies.
window.buildPDF = function (pages) {
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let pos = 0;
  const push = (d) => {
    const b = typeof d === 'string' ? enc.encode(d) : d;
    chunks.push(b);
    pos += b.length;
  };
  const obj = (n, body) => { offsets[n] = pos; push(`${n} 0 obj\n${body}\nendobj\n`); };
  const PW = 595.28, PH = 841.89;
  push('%PDF-1.4\n');
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const font = 4 + pages.length * 3;
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  pages.forEach((p, i) => {
    const pg = 3 + i * 3, ct = pg + 1, im = pg + 2;
    obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${im} 0 R >> /Font << /F1 ${font} 0 R >> >> /Contents ${ct} 0 R >>`);
    let content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
    if(p.text){const lines=String(p.text).split('\n');content+='\nBT /F1 10 Tf 3 Tr';for(let j=0;j<lines.length;j++){if(!lines[j])continue;const text=lines[j],ascii=text.replace(/[^\x20-\x7e]/g,'?').replace(/[\\()]/g,'\\    const content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;');content+=`\n/Span << /ActualText <${window.InkText.pdfUnicode(text)}> >> BDC 1 0 0 1 40 ${PH-55-j*14} Tm (${ascii}) Tj EMC`;}content+='\nET';}
    obj(ct, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    offsets[im] = pos;
    push(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.data.length} >>\nstream\n`);
    push(p.data);
    push('\nendstream\nendobj\n');
  });
  const info = 3 + pages.length * 3;
  obj(info, '<< /Creator (Inkhand) /Producer (Inkhand local document generator) /Subject (Computer-generated handwriting design) >>');
  obj(font, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const count = font + 1;
  const xref = pos;
  let x = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let n = 1; n < count; n++) x += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
  push(x);
  push(`trailer\n<< /Size ${count} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
};
