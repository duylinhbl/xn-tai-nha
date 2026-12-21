// Lớp nghiệp vụ màn Quản trị: kiểm bảng giá trước khi lưu; nhân sự và vai cấp trong app.
import * as DL from './du_lieu.js';
import { VAI_TRO, nhan } from '../chung/nhan.js';
import { ngayVN } from '../chung/ngay.js';
export const dsDichVu = () => DL.dsDichVu();
export function kiemDichVu(f) {
  const ten = String(f.ten || '').trim(), ma_his = String(f.ma_his || '').trim().toUpperCase();
  const don_gia = Number(String(f.don_gia || '').replace(/[.,\s]/g, ''));
  if (ten.length < 2) throw new Error('Nhập tên dịch vụ');
  if (!ma_his) throw new Error('Nhập mã dịch vụ trên HIS');
  if (!Number.isInteger(don_gia) || don_gia < 0) throw new Error('Đơn giá là số đồng, không âm');
  if (!['thuong_quy', 'tam_soat', 'cao_cap'].includes(f.nhom)) throw new Error('Chọn nhóm');
  return { ten, ma_his, don_gia, nhom: f.nhom, hoat_dong: !!(f.hoat_dong && f.hoat_dong.length) };
}
export const luuDichVu = (id, f) => { const g = kiemDichVu(f); return id ? DL.suaDichVu(id, g) : DL.themDichVu(g); };
export const dsLoi = () => DL.dsLoi();
export async function cauHinh() {
  const ds = await DL.docCauHinh();
  const g = Object.fromEntries(ds.map(x => [x.khoa, x.gia_tri]));
  return { cheDoThu: g.che_do_thu === '1', kenhOtp: g.otp_kenh === 'zalo' ? 'Zalo ZNS' : 'Mã giả (chưa gửi thật)',
           gio: await DL.gioHanhChinh(), choToiDaPhut: Number(g.tu_van_cho_toi_da_phut || 120), soLanGoi: Number(g.tu_van_so_lan_goi || 3) };
}
// Bác sĩ nhận tư vấn thứ 7, chủ nhật: mặc định tắt, chờ Ban lãnh đạo duyệt mới bật
export const luuNgayTuVan = (thu7, chuNhat) => DL.luuNgayTuVan(!!thu7, !!chuNhat);

// ---- Nhân sự và vai cấp trong app ----
// Vai do phần mềm Quản lý hành chính cấp (Tổ trưởng, Tư vấn, Lấy mẫu, Kế toán đối chiếu): chỉ hiện, sửa ở QLHC.
// Vai cấp trong app: Nhận mẫu, Bác sĩ, Quản trị.
export const VAI_NOI_BO = ['nhan_mau', 'bac_si', 'quan_tri'];
const VAI_QLHC = { xn_to_truong: 'to_truong', xn_tu_van: 'cham_soc', xn_lay_mau: 'lay_mau', xn_ke_toan: 'ke_toan' };
export const tenVaiQlhc = ma => nhan(VAI_TRO, VAI_QLHC[ma]) || ma;
const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export async function moNhanSu() {
  const r = await DL.dsNhanSu();
  return { nguon: r.nguon, ds: r.nhan_su || [], coNghe: !!r.co_cot_nghe };
}
// Nghề nghiệp từ QLHC 2.11.0 (danh mục dm_nghe_nghiep). QLHC 2.10.0 chưa có cột này: coNghe = false, không lọc theo nghề.
export const NGHE_BAC_SI = 'bac_si';
export const tenNghe = n => n.ten_nghe_nghiep || '';
// Đang cấp vai Bác sĩ (loc 'bac_si'): chỉ hiện người có nghề bác sĩ; nguồn chưa có cột nghề thì hiện tất cả.
export const locTheoNghe = (loc, coNghe) => loc === 'bac_si' && coNghe;
export const soChuaCoNghe = ds => ds.filter(n => !n.nghe_nghiep_ma).length;
// Cấp vai Bác sĩ cho người QLHC ghi nghề khác: nhắc (không chặn, vì có thể y sĩ được giao tư vấn)
export const nhacNgheBacSi = n => n.nghe_nghiep_ma && n.nghe_nghiep_ma !== NGHE_BAC_SI
  ? 'Phần mềm Quản lý hành chính ghi nghề ' + tenNghe(n) + ', không phải Bác sĩ' : '';
// Tìm theo tên (gõ không dấu cũng được) hoặc SĐT; loc: 'tat_ca' | 'co_vai' (có vai trong app hoặc vai QLHC) | 'bac_si' (nghề bác sĩ)
export function locNhanSu(ds, tuKhoa = '', loc = 'tat_ca', coNghe = true) {
  const k = khongDau(tuKhoa).trim(), so = String(tuKhoa).replace(/\D/g, '');
  return ds.filter(n => (loc !== 'co_vai' || n.vai_xn.length || n.vai_qlhc.length)
    && (!locTheoNghe(loc, coNghe) || n.nghe_nghiep_ma === NGHE_BAC_SI)
    && (!k || khongDau(n.ho_ten).includes(k) || (so.length >= 3 && String(n.so_dien_thoai || '').includes(so))));
}
// Lý do người này chưa vào app được (để quản trị biết), trống = vào được
export function canhBaoNhanSu(n) {
  if (!n.dang_lam) return 'Đã nghỉ trên phần mềm Quản lý hành chính';
  if (!n.co_tai_khoan_qlhc) return 'Chưa có tài khoản Quản lý hành chính nên chưa đăng nhập được';
  if (!n.vai_xn.length && !n.vai_qlhc.length) return 'Chưa có vai nào';
  return '';
}
export function dongLichSu(v) {
  return nhan(VAI_TRO, v.vai_tro) + ': cấp ' + ngayVN(v.cap_luc) + (v.nguoi_cap ? ' (' + v.nguoi_cap + ')' : ' (lúc triển khai)')
    + (v.ket_thuc_luc ? ', bỏ ' + ngayVN(v.ket_thuc_luc) + (v.nguoi_ket_thuc ? ' (' + v.nguoi_ket_thuc + ')' : '') : '');
}
export function kiemVaiNoiBo(chon) {
  const ds = [...new Set(chon || [])];
  if (ds.some(v => !VAI_NOI_BO.includes(v))) throw new Error('Chỉ cấp trong app được vai Nhận mẫu, Bác sĩ, Quản trị');
  return ds.sort();
}
export const luuVaiNoiBo = (nguonId, chon) => DL.luuVaiNoiBo(nguonId, kiemVaiNoiBo(chon));
