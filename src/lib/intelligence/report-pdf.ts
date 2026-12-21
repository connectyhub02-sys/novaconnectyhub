import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFFont } from 'pdf-lib';
import { title, renderValue } from './report-format';

type Report = {
  requestId: string;
  sourceCheckedAt?: string;
  sandbox: boolean;
  warnings?: string[];
  result: unknown;
};

// Generate entirely on device, including collapsed records. No remote font or PDF service.
export async function buildConsultationPdf(name: string, receipt: Report) {
  const doc = await PDFDocument.create();
  doc.setTitle(name);
  doc.setAuthor('ConnectyHub');
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const supported = new Set(regular.getCharacterSet());
  const ink = rgb(0.06, 0.15, 0.28),
    blue = rgb(0.08, 0.3, 0.64),
    pale = rgb(0.92, 0.95, 0.99),
    muted = rgb(0.29, 0.38, 0.48);
  let page: PDFPage,
    y = 0;
  const draw = (text: string, x: number, top: number, size = 10, font = regular, color = ink) =>
    page.drawText(text, { x, y: top, font, color, size });
  const wrap = (text: string, width: number, font: PDFFont, size: number) => {
    const lines: string[] = [];
    for (const paragraph of text.normalize('NFC').split(/\r?\n/)) {
      let line = '',
        used = 0;
      for (const c of paragraph) {
        const safe = supported.has(c.codePointAt(0)!)
          ? c
          : 'U+' + c.codePointAt(0)!.toString(16).toUpperCase();
        const w = font.widthOfTextAtSize(safe, size);
        if (line && used + w > width) {
          lines.push(line);
          line = '';
          used = 0;
        }
        line += safe;
        used += w;
      }
      lines.push(line);
    }
    return lines;
  };
  const stamp = new Date(receipt.sourceCheckedAt ?? Date.now()).toLocaleString('pt-BR');
  function newPage() {
    page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 0, y: 785, width: 595, height: 57, color: ink });
    draw('ConnectyHub', 38, 805, 17, bold, rgb(1, 1, 1));
    draw(
      receipt.sandbox ? 'SIMULAÇÃO  /  DADOS FICTÍCIOS' : 'CONSULTAS  /  USO RESTRITO',
      391,
      806,
      9,
      bold,
      pale,
    );
    draw('Consulta  ' + receipt.requestId, 38, 27, 8, regular, muted);
    y = 752;
    for (const line of wrap(name, 517, bold, 15)) {
      draw(line, 38, y, 15, bold);
      y -= 19;
    }
    const checked = receipt.sourceCheckedAt;
    draw((checked ? 'Consulta em ' : 'Emissão em ') + stamp, 38, y - 1, 9, regular, muted);
    y -= 24;
  }
  function room(h: number) {
    if (y - h < 45) newPage();
  }
  function heading(text: string, level: number) {
    const lines = wrap(text, 496, bold, 10);
    room(lines.length * 14 + 53);
    const h = lines.length * 14 + 10;
    if (!level) page.drawRectangle({ x: 38, y: y - h, width: 519, height: h, color: pale });
    for (const line of lines) {
      draw(line, 47, y - 15, 10, bold, blue);
      y -= 14;
    }
    y -= 13;
  }
  function field(label: string, value: string) {
    const left = wrap(label, 157, regular, 9),
      right = wrap(value, 333, bold, 10);
    const count = Math.max(left.length, right.length);
    room(Math.min(590, count * 14 + 8));
    for (let i = 0; i < count; i++) {
      room(21);
      draw(left[i] ?? '', 47, y - 11, 9, regular, muted);
      draw(right[i] ?? '', 213, y - 11, 10, bold);
      y -= 14;
    }
    y -= 6;
  }
  function walk(data: unknown, level = 0, parent = '') {
    if (data == null || typeof data !== 'object') {
      field('Resultado', renderValue(data));
      return;
    }
    const entries = Object.entries(data),
      list = Array.isArray(data);
    if (!entries.length) field('Resultado', 'Nenhum registro encontrado.');
    for (const [key, v] of entries)
      if (v === null || typeof v !== 'object')
        field(list ? 'Registro ' + (Number(key) + 1) : title(key), renderValue(v));
    for (const [key, v] of entries) {
      if (v === null || typeof v !== 'object') continue;
      const label = list ? parent + '  /  ' + (Number(key) + 1) : title(key);
      // Keep short record labels and their scalar fields together at page breaks.
      const height = Object.entries(v).reduce((sum, [key, val]) => {
        if (val !== null && typeof val === 'object') return sum;
        return (
          sum +
          6 +
          14 *
            Math.max(wrap(title(key), 157, regular, 9).length, wrap(renderValue(val), 333, bold, 10).length)
        );
      }, 0);
      if (height < 560) room(37 + height);
      heading(label + (Array.isArray(v) ? ' (' + v.length + ')' : ''), level);
      walk(v, level + 1, label);
    }
  }
  newPage();
  for (const warning of receipt.warnings ?? []) {
    for (const line of wrap(warning, 510, regular, 9)) {
      room(15);
      draw(line, 38, y, 9, regular, muted);
      y -= 13;
    }
    y -= 7;
  }
  walk(receipt.result);
  const pages = doc.getPages();
  pages.forEach((p, i) =>
    p.drawText('Página ' + (i + 1) + ' de ' + pages.length, {
      x: 483,
      y: 27,
      font: regular,
      size: 9,
      color: muted,
    }),
  );
  return doc.save();
}
