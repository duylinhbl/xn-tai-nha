// Lớp nghiệp vụ màn Kết quả: ai xem được, chọn người, lọc phiếu theo ngày, lần trước, so sánh 2 lần, dựng nội dung PDF.
// Dữ liệu chỉ đọc, đi HIS → LIS → cầu nối → máy chủ; app không có chỗ nhập hay sửa kết quả.
import * as DL from './du_lieu.js';
import { ngayVN, gioVN } from '../chung/ngay.js';

// ---- danh sách người ----
// Trả { sdt, nguoi[] }. Mỗi người là một nhóm mã BN cùng CCCD (hoặc một mã BN), máy chủ đã gom.
export async function moDanhSach() {
  const r = await DL.dsNguoi();
  return { sdt: r.so_dien_thoai || null, nguoi: r.nguoi || [] };
}
export const nhanNguoi = n => n.ho_ten + (n.nam_sinh ? ' · ' + n.nam_sinh : '');

// ---- mở kết quả một người ----
// phieuIds trống: phiếu gần nhất. Trả { nguoi, phieuDs (mới trước), phieu[] (chi tiết phiếu đã chọn, mới trước) }.
export async function moNguoi(maBnHis, phieuIds = null) {
  if (phieuIds && phieuIds.length > 2) throw new Error('Chọn tối đa 2 lần');
  const r = await DL.moKetQua(maBnHis, phieuIds && phieuIds.length ? phieuIds : null);
  return { nguoi: r.nguoi || {}, phieuDs: r.phieu_ds || [], phieu: r.phieu || [] };
}
// Phiếu ngay trước phiếu đang xem (cũ hơn một lần); không có trả null.
export function lanTruoc(phieuDs, id) {
  const i = phieuDs.findIndex(p => p.id === id);
  return i >= 0 && i + 1 < phieuDs.length ? phieuDs[i + 1] : null;
}
// Lọc theo ngày kết quả, tuNgay/denNgay dạng yyyy-mm-dd (ô type=date), để trống là không giới hạn.
export function locTheoNgay(phieuDs, tuNgay, denNgay) {
  if (tuNgay && denNgay && tuNgay > denNgay) throw new Error('Từ ngày sau đến ngày');
  return phieuDs.filter(p => (!tuNgay || p.ngay_ket_qua >= tuNgay) && (!denNgay || p.ngay_ket_qua <= denNgay));
}
export const nhanPhieu = p => ngayVN(p.ngay_ket_qua) + (p.noi_chi_dinh ? ' · ' + p.noi_chi_dinh : '');

// ---- đọc số và mức ----
// "5,6" | "5.6" | " 120 " → số; "< 0,5", "Âm tính" → null.
export function docSo(s) {
  const t = String(s ?? '').trim().replace(/\s/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}
// Mức của một chỉ số: LIS báo thì lấy LIS; không báo thì tự so với chỉ số bình thường dạng "a - b", "< b", "> a".
export function mucChiSo(c) {
  if (c.muc) return c.muc;
  const v = docSo(c.ket_qua), cs = String(c.chi_so_binh_thuong || '').replace(/\s/g, '').replace(/,/g, '.');
  if (v === null || !cs) return null;
  let m = cs.match(/^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/);
  if (m) return v < Number(m[1]) ? 'thap' : v > Number(m[2]) ? 'cao' : null;
  m = cs.match(/^(<=?|≤)(\d+(?:\.\d+)?)$/);
  if (m) return (m[1] === '<' ? v >= Number(m[2]) : v > Number(m[2])) ? 'cao' : null;
  m = cs.match(/^(>=?|≥)(\d+(?:\.\d+)?)$/);
  if (m) return (m[1] === '>' ? v <= Number(m[2]) : v < Number(m[2])) ? 'thap' : null;
  return null;
}
export const KY_HIEU_MUC = { cao: '↑', thap: '↓', bat_thuong: '*' };

// Gom chỉ số theo nhóm, giữ thứ tự LIS trả về: [{ nhom, ds[] }]
export function nhomChiSo(chiSo) {
  const kq = [];
  for (const c of chiSo || []) {
    const ten = c.nhom || 'Xét nghiệm';
    let g = kq.find(x => x.nhom === ten);
    if (!g) { g = { nhom: ten, ds: [] }; kq.push(g); }
    g.ds.push({ ...c, muc: mucChiSo(c) });
  }
  return kq;
}

// ---- so sánh 2 lần ----
// Khớp theo mã xét nghiệm (không có mã thì theo tên). Cột trái là lần cũ, cột phải là lần mới.
// Trả { cu, moi, nhom: [{ nhom, ds: [{ ten, donVi, chiSoBinhThuong, cu, moi, xu: 'tang'|'giam'|'bang'|null }] }] }
const khoaChiSo = c => (c.ma_xn ? 'm:' + String(c.ma_xn).trim().toUpperCase() : 't:' + String(c.ten_xn || '').trim().toLowerCase());
export function soSanh(phieu) {
  if (!phieu || phieu.length !== 2) throw new Error('Chọn đúng 2 lần để so sánh');
  const [moi, cu] = [...phieu].sort((a, b) => (a.ngay_ket_qua < b.ngay_ket_qua ? 1 : a.ngay_ket_qua > b.ngay_ket_qua ? -1 : 0));
  const dong = new Map();
  const them = (c, ben) => {
    const k = khoaChiSo(c);
    if (!dong.has(k)) dong.set(k, { nhom: c.nhom || 'Xét nghiệm', ten: c.ten_xn, donVi: c.don_vi || '', chiSoBinhThuong: c.chi_so_binh_thuong || '', cu: null, moi: null });
    const d = dong.get(k);
    d[ben] = { ketQua: c.ket_qua, muc: mucChiSo(c) };
    if (ben === 'moi') { d.ten = c.ten_xn; d.nhom = c.nhom || d.nhom; d.donVi = c.don_vi || d.donVi; d.chiSoBinhThuong = c.chi_so_binh_thuong || d.chiSoBinhThuong; }
  };
  (moi.chi_so || []).forEach(c => them(c, 'moi'));
  (cu.chi_so || []).forEach(c => them(c, 'cu'));
  const nhom = [];
  for (const d of dong.values()) {
    const a = d.cu && docSo(d.cu.ketQua), b = d.moi && docSo(d.moi.ketQua);
    d.xu = a === null || b === null || a === undefined || b === undefined ? null : b > a ? 'tang' : b < a ? 'giam' : 'bang';
    let g = nhom.find(x => x.nhom === d.nhom);
    if (!g) { g = { nhom: d.nhom, ds: [] }; nhom.push(g); }
    g.ds.push(d);
  }
  return { cu, moi, nhom };
}
export const KY_HIEU_XU = { tang: '▲', giam: '▼', bang: '=' };

// ---- PDF (app tự dựng từ số liệu, không in từ LIS) ----
// Giờ phút ngày tháng năm theo giờ VN: 07:05 26/12/2026
export const gioDu = ts => (ts ? gioVN(ts) + '/' + new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(new Date(ts)) : '');
const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
export function tenTepPdf(nguoi, phieu) {
  const ten = khongDau(nguoi.ho_ten).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'KQ';
  return `KQXN_${ten}_${String(phieu.ngay_ket_qua || '').replace(/-/g, '')}.pdf`;
}
// Nội dung phiếu in theo mẫu phiếu bệnh viện: đầu phiếu, mã vạch số phiếu, thông tin người, bảng chỉ số, giờ, người duyệt.
const ngayChu = ts => {                     // "09h40 ngày 12 tháng 06 năm 2026" như mẫu phiếu bệnh viện; chỉ có ngày thì bỏ giờ
  if (!ts) return '';
  const coGio = String(ts).length > 10;
  const d = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(coGio ? ts : ts + 'T12:00:00+07:00'));
  const g = k => d.find(x => x.type === k).value;
  return (coGio ? `${g('hour')}h${g('minute')} ` : '') + `ngày ${g('day')} tháng ${g('month')} năm ${g('year')}`;
};
export function noiDungPdf(nguoi, phieu, inLuc = new Date()) {
  const gioi = { nam: 'Nam', nu: 'Nữ' }[nguoi.gioi_tinh] || '';
  return {
    dauTrai: ['CÔNG TY TNHH MTV CAO SU DẦU TIẾNG', 'BỆNH VIỆN ĐA KHOA CAO SU DẦU TIẾNG'],
    chuChim: 'Bệnh viện đa khoa Cao su Dầu Tiếng',
    diaChi: ['228 Hùng Vương, xã Dầu Tiếng, TP. Hồ Chí Minh', 'ĐT: 0274.3561.375 – 0274.3521.688'],
    maVach: phieu.ma_phieu_lis || '',
    tieuDe: 'PHIẾU KẾT QUẢ XÉT NGHIỆM',
    thongTin: [
      ['Họ tên', String(nguoi.ho_ten || '').toUpperCase()], ['Giới tính', gioi],
      nguoi.ngay_sinh ? ['Ngày sinh', ngayVN(nguoi.ngay_sinh)] : ['Năm sinh', String(nguoi.nam_sinh || '')], ['Mã BN', nguoi.ma_bn_his || ''],
      ['Khoa chỉ định', phieu.noi_chi_dinh || ''], ['Số phiếu', phieu.ma_phieu_lis || '']
    ].filter(x => x[1]),
    cot: ['TÊN XÉT NGHIỆM', 'KẾT QUẢ', 'ĐƠN VỊ', 'CHỈ SỐ BÌNH THƯỜNG'],
    nhom: nhomChiSo(phieu.chi_so).map(g => ({ nhom: g.nhom, dong: g.ds.map(c => {
      const m = mucChiSo(c);
      return { o: [c.ten_xn || '', (c.ket_qua ?? '') + (m ? ' ' + KY_HIEU_MUC[m] : ''), c.don_vi || '', c.chi_so_binh_thuong || ''], la_bat_thuong: !!m };
    }) })),
    thoiGian: [['Thời gian lấy mẫu', gioDu(phieu.lay_mau_luc)], ['Thời gian duyệt', gioDu(phieu.duyet_luc)]].filter(x => x[1]),
    ky: { ngay: ngayChu(phieu.duyet_luc || phieu.ngay_ket_qua), chucDanh: 'NGƯỜI DUYỆT KẾT QUẢ', ten: phieu.nguoi_duyet || '' },
    chanTrang: 'In từ app Xét nghiệm tại nhà lúc ' + gioDu(inLuc.toISOString())
  };
}

// Mã vạch Code 128 (bộ B) cho số phiếu: trả dãy độ rộng vạch/khoảng xen kẽ, bắt đầu bằng vạch. Chỉ nhận ký tự ASCII 32–126.
const C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 '
  + '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 '
  + '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 '
  + '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 '
  + '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 '
  + '114131 311141 411131 211412 211214 211232 2331112').split(' ');
export function maVach128(chu) {
  const s = String(chu || '');
  if (!s || /[^\x20-\x7e]/.test(s)) return [];
  const ma = [104, ...[...s].map(c => c.charCodeAt(0) - 32)];
  const kiem = ma.reduce((t, v, i) => t + v * (i || 1), 0) % 103;
  return [...ma, kiem, 106].flatMap(v => [...C128[v]].map(Number));
}
