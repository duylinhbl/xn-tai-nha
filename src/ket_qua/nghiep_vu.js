// Lớp nghiệp vụ màn Kết quả: ai xem được, chọn người, lọc phiếu theo ngày, lần trước, so sánh 2 lần, dựng nội dung PDF.
// Dữ liệu chỉ đọc, đi HIS → LIS → cầu nối → máy chủ; app không có chỗ nhập hay sửa kết quả.
import * as DL from './du_lieu.js';
import { ngayVN, gioVN } from '../chung/ngay.js';

// ---- danh sách người ----
// Trả { canOtp, sdt, nguoi[] }. canOtp: phiên mở bằng SĐT + ngày sinh, phải xác nhận mã trước khi xem kết quả.
export async function moDanhSach() {
  const r = await DL.dsNguoi();
  return { canOtp: !!r.can_otp, sdt: r.so_dien_thoai || null, nguoi: r.nguoi || [] };
}
export const nhanNguoi = n => n.ho_ten + (n.nam_sinh ? ' · ' + n.nam_sinh : '');

// ---- xác nhận lại SĐT bằng OTP (dùng lại cơ chế đăng ký) ----
export async function guiMa(sdt) {
  if (!sdt) throw new Error('Tài khoản chưa có số điện thoại');
  const r = await DL.guiOtp(sdt);
  return { kenh: r.kenh, maThu: r.ma_thu || null };
}
export async function xacNhanMa(sdt, ma) {
  const so = String(ma || '').trim();
  if (!/^\d{6}$/.test(so)) throw new Error('Mã gồm 6 chữ số');
  const r = await DL.xacNhanOtp(sdt, so);
  await DL.datPhien(r.phien);
}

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
const CHU_MUC_PDF = { cao: 'Cao', thap: 'Thấp', bat_thuong: 'Bất thường' };   // phông PDF không có mũi tên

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
// Nội dung phiếu in: đầu phiếu, thông tin người, từng nhóm chỉ số. Lớp giao diện chỉ việc vẽ.
export function noiDungPdf(nguoi, phieu, inLuc = new Date()) {
  const gioi = { nam: 'Nam', nu: 'Nữ' }[nguoi.gioi_tinh] || '';
  return {
    donVi: 'BỆNH VIỆN ĐA KHOA CAO SU DẦU TIẾNG',
    diaChi: '228 Hùng Vương, xã Dầu Tiếng, TP. Hồ Chí Minh · 0274.3561.375',
    tieuDe: 'PHIẾU KẾT QUẢ XÉT NGHIỆM',
    thongTin: [
      ['Họ tên', nguoi.ho_ten || ''], ['Ngày sinh', nguoi.ngay_sinh ? ngayVN(nguoi.ngay_sinh) : String(nguoi.nam_sinh || '')],
      ['Giới tính', gioi], ['Nơi chỉ định', phieu.noi_chi_dinh || ''],
      ['Lấy mẫu', gioDu(phieu.lay_mau_luc)], ['Ngày kết quả', ngayVN(phieu.ngay_ket_qua)],
      ['Số phiếu', phieu.ma_phieu_lis || ''], ['Người duyệt', phieu.nguoi_duyet || '']
    ].filter(x => x[1]),
    cot: ['Xét nghiệm', 'Kết quả', 'Đơn vị', 'Chỉ số bình thường'],
    nhom: nhomChiSo(phieu.chi_so).map(g => ({ nhom: g.nhom, dong: g.ds.map(c => ({
      o: [c.ten_xn || '', (c.ket_qua ?? '') + (c.muc ? '  ' + CHU_MUC_PDF[c.muc] : ''), c.don_vi || '', c.chi_so_binh_thuong || ''], la_bat_thuong: !!c.muc })) })),
    chanTrang: 'Bản in từ app Xét nghiệm tại nhà lúc ' + gioDu(inLuc.toISOString()) + '. Kết quả gốc lưu tại Bệnh viện.'
  };
}
