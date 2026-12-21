// Đọc bảng tính thành mảng dòng (mỗi dòng là mảng ô dạng chữ). Thuần, không đụng màn hình, không thư viện ngoài.
// Nhận: .xlsx (Excel, đọc trang tính đầu), hoặc chữ tách bằng tab / dấu phẩy / chấm phẩy (.txt, .tsv, .csv).
// Dùng cho tệp xuất danh mục dịch vụ của HIS.

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

// ---- Giải nén zip (xlsx là zip các tệp XML) ----
function mucLucZip(b) {
  let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Tệp Excel hỏng');
  const so = u16(b, e + 10), m = new Map();
  let p = u32(b, e + 16);
  for (let k = 0; k < so; k++) {
    if (u32(b, p) !== 0x02014b50) throw new Error('Tệp Excel hỏng');
    const kieu = u16(b, p + 10), nen = u32(b, p + 20), dl = u16(b, p + 28), dx = u16(b, p + 30), dc = u16(b, p + 32), dau = u32(b, p + 42);
    m.set(new TextDecoder().decode(b.subarray(p + 46, p + 46 + dl)), { kieu, nen, dau });
    p += 46 + dl + dx + dc;
  }
  return m;
}
async function layTepZip(b, m, ten) {
  const t = m.get(ten);
  if (!t) return null;
  if (u32(b, t.dau) !== 0x04034b50) throw new Error('Tệp Excel hỏng');
  const bd = t.dau + 30 + u16(b, t.dau + 26) + u16(b, t.dau + 28), du = b.subarray(bd, bd + t.nen);
  if (t.kieu === 0) return new TextDecoder().decode(du);
  if (t.kieu !== 8) throw new Error('Tệp Excel nén kiểu lạ');
  const s = new Blob([du]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new TextDecoder().decode(await new Response(s).arrayBuffer());
}

// ---- XML tối giản (chỉ đủ cho xlsx) ----
const boMa = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, x) =>
  x[0] === '#' ? String.fromCodePoint(x[1] === 'x' || x[1] === 'X' ? parseInt(x.slice(2), 16) : +x.slice(1))
    : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[x.toLowerCase()]);
const chuTrong = xml => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => boMa(m[1])).join('');
const thuocTinh = (the, ten) => { const m = the.match(new RegExp('\\s' + ten + '="([^"]*)"')); return m ? boMa(m[1]) : null; };
const cot = r => { let n = 0; for (const c of r.replace(/\d+$/, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };

async function docXlsx(b) {
  const m = mucLucZip(b);
  const wb = await layTepZip(b, m, 'xl/workbook.xml');
  if (!wb) throw new Error('Không phải tệp Excel');
  const rid = thuocTinh((wb.match(/<sheet\s[^>]*>/) || [''])[0], 'r:id');
  const rels = (await layTepZip(b, m, 'xl/_rels/workbook.xml.rels')) || '';
  const rel = [...rels.matchAll(/<Relationship\s[^>]*>/g)].map(x => x[0]).find(x => thuocTinh(x, 'Id') === rid);
  let dich = rel ? thuocTinh(rel, 'Target') : 'worksheets/sheet1.xml';
  dich = dich.startsWith('/') ? dich.slice(1) : 'xl/' + dich;
  const ws = await layTepZip(b, m, dich);
  if (!ws) throw new Error('Tệp Excel không có trang tính');
  const ss = await layTepZip(b, m, 'xl/sharedStrings.xml');
  const chung = ss ? [...ss.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(x => chuTrong(x[1])) : [];
  const dong = [];
  for (const r of ws.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>|<row\b[^>]*\/>/g)) {
    const o = [];
    for (const c of (r[1] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const the = '<c' + c[1] + '>', kieu = thuocTinh(the, 't'), viTri = thuocTinh(the, 'r'), than = c[2] || '';
      const v = (than.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      const gt = kieu === 's' ? (chung[+v] ?? '') : kieu === 'inlineStr' ? chuTrong(than) : v == null ? '' : boMa(v);
      o[viTri ? cot(viTri) : o.length] = gt;
    }
    dong.push(Array.from(o, x => x ?? ''));
  }
  return dong;
}

// ---- Chữ: tab, hoặc CSV có ngoặc kép ----
function giaiMaChu(b) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2));
  return new TextDecoder('utf-8').decode(b).replace(/^\uFEFF/, '');
}
function tachCsv(dong, d) {
  const o = []; let cur = '', ngoac = false;
  for (let i = 0; i < dong.length; i++) {
    const c = dong[i];
    if (ngoac) { if (c === '"') { if (dong[i + 1] === '"') { cur += '"'; i++; } else ngoac = false; } else cur += c; }
    else if (c === '"') ngoac = true;
    else if (c === d) { o.push(cur); cur = ''; }
    else cur += c;
  }
  o.push(cur);
  return o;
}
export function docChu(chu) {
  const dong = chu.split(/\r?\n/).filter(x => x.trim() !== '');
  const mau = dong.slice(0, 20).join('\n');
  const d = mau.includes('\t') ? '\t' : (mau.split(';').length > mau.split(',').length ? ';' : ',');
  return dong.map(x => d === '\t' ? x.split('\t') : tachCsv(x, d));
}

// Tệp → mảng dòng. buf: ArrayBuffer hoặc Uint8Array; ten: tên tệp (để nhận đuôi)
export async function docBang(buf, ten = '') {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (/\.xls$/i.test(ten)) throw new Error('Tệp .xls cũ: lưu lại dạng .xlsx');
  if (b[0] === 0x50 && b[1] === 0x4b) return docXlsx(b);
  return docChu(giaiMaChu(b));
}
