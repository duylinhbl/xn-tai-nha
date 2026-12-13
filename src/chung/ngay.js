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
// 'dd/mm/yyyy' (cho phép 1 chữ số, dấu - hoặc .) → 'YYYY-MM-DD'; sai → null
export function docNgayVN(s) {
  const m = String(s || '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const d = +m[1], mo = +m[2], y = +m[3], t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return `${y}-${hai(mo)}-${hai(d)}`;
}
export const tuoi = (ngaySinh, nay = homNay()) => {
  if (!ngaySinh) return null;
  const [y, m, d] = ngaySinh.split('-').map(Number), [Y, M, D] = nay.split('-').map(Number);
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0);
};
export const tien = n => (Math.round(Number(n) || 0)).toLocaleString('vi-VN') + ' đ';
