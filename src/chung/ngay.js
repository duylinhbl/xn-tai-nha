// Ngày giờ, tiền theo giờ Việt Nam. Thuần chuỗi, không đụng màn hình, không gọi máy chủ.
const VN = 'Asia/Ho_Chi_Minh';
const hai = n => String(n).padStart(2, '0');
// 'YYYY-MM-DD' của hôm nay theo giờ VN
export const homNay = (luc = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: VN }).format(luc);
// Ngày đầu tháng 'YYYY-MM-01', lệch n tháng
export function dauThang(iso = homNay(), lech = 0) {
  const [y, m] = iso.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + lech, 1));
  return `${t.getUTCFullYear()}-${hai(t.getUTCMonth() + 1)}-01`;
}
export const congNgay = (iso, n) => { const t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
// 'YYYY-MM-DD' → 'dd/mm/yyyy'
export const ngayVN = iso => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
export const ngayNgan = iso => ngayVN(iso).slice(0, 5);
export const thangVN = iso => { const [y, m] = String(iso).split('-'); return `${m}/${y}`; };
// Mốc thời gian → 'HH:mm dd/mm'
export function gioVN(ts) {
  if (!ts) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: VN, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date(ts)).map(x => [x.type, x.value]));
  return `${p.hour}:${p.minute} ${p.day}/${p.month}`;
}
// Đang gõ ô ngày: chỉ có số thì tự chèn "/" (1503 → 15/03), tối đa 8 số. Không để "/" cuối để xoá lùi không vướng.
// Khách tự gõ dấu (/ - . có trên bàn phím) thì giữ cách gõ đó, đổi - . thành /.
export function dinhDangKhiGo(s) {
  const v = String(s || '');
  if (/[/.-]/.test(v)) return v.replace(/[^\d/.-]/g, '').replace(/[.-]/g, '/').replace(/\/{2,}/g, '/').slice(0, 10);
  const so = v.replace(/\D/g, '').slice(0, 8);
  return [so.slice(0, 2), so.slice(2, 4), so.slice(4)].filter(Boolean).join('/');
}
// Tách ngày, tháng, năm từ chuỗi khách gõ: 'dd/mm/yyyy' (1 hoặc 2 chữ số, dấu / - .) hoặc 8 số liền. Không ra → null
function tachNgay(s) {
  const v = String(s || '').trim();
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/) || v.match(/^(\d{2})(\d{2})(\d{4})$/);
  return m ? { d: +m[1], mo: +m[2], y: +m[3] } : null;
}
// Lỗi ô ngày sinh, trống = đúng (sai tháng, ngày không có trong tháng, sau hôm nay, quá 120 năm).
export function loiNgaySinh(s, nay = homNay()) {
  const v = String(s || '').trim();
  if (!v) return 'Chưa nhập ngày sinh';
  const p = tachNgay(v);
  if (!p || p.mo < 1 || p.mo > 12) return 'Ngày sinh không hợp lệ';
  const cuoiThang = new Date(Date.UTC(p.y, p.mo, 0)).getUTCDate();
  if (p.d < 1 || p.d > cuoiThang) return 'Ngày sinh không hợp lệ';
  const iso = `${p.y}-${hai(p.mo)}-${hai(p.d)}`;
  if (iso > nay || p.y < +nay.slice(0, 4) - 120) return 'Ngày sinh không hợp lệ';
  return '';
}
// 'dd/mm/yyyy' (cho phép 1 chữ số, dấu - hoặc .) hoặc 8 số liền → 'YYYY-MM-DD'; sai → null
export function docNgayVN(s) {
  const p = tachNgay(s);
  if (!p) return null;
  const { d, mo, y } = p, t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return `${y}-${hai(mo)}-${hai(d)}`;
}
export const tuoi = (ngaySinh, nay = homNay()) => {
  if (!ngaySinh) return null;
  const [y, m, d] = ngaySinh.split('-').map(Number), [Y, M, D] = nay.split('-').map(Number);
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0);
};
export const tien = n => (Math.round(Number(n) || 0)).toLocaleString('vi-VN') + ' đ';
