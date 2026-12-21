// Lớp nghiệp vụ màn Quản trị: kiểm bảng giá trước khi lưu; nhân sự và vai cấp trong app.
import * as DL from './du_lieu.js';
import { VAI_TRO, nhan } from '../chung/nhan.js';
import { ngayVN } from '../chung/ngay.js';
import { docBang } from '../chung/doc_bang.js';
const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const dsDichVu = () => DL.dsDichVu();
export function kiemDichVu(f) {
  const ten = String(f.ten || '').trim(), ma_his = String(f.ma_his || '').trim().toUpperCase();
  const don_gia = Number(String(f.don_gia || '').replace(/[.,\s]/g, ''));
  if (ten.length < 2) throw new Error('Chưa nhập tên dịch vụ');
  if (!ma_his) throw new Error('Chưa nhập mã HIS');
  if (!Number.isInteger(don_gia) || don_gia < 0) throw new Error('Giá DV không hợp lệ');
  if (!['thuong_quy', 'tam_soat', 'cao_cap'].includes(f.nhom)) throw new Error('Chọn nhóm');
  return { ten, ma_his, don_gia, nhom: f.nhom, hoat_dong: !!(f.hoat_dong && f.hoat_dong.length) };
}
export const luuDichVu = (id, f) => { const g = kiemDichVu(f); return id ? DL.suaDichVu(id, g) : DL.themDichVu(g); };
export const dsLoi = () => DL.dsLoi();

// ---- Nạp bảng giá từ tệp xuất danh mục dịch vụ của HIS (.xlsx hoặc .txt tab) ----
// Giá DV = cột GIAVIENPHI (không dùng GIABHYT). Chỉ đổi giá mã HIS đã có trong app; không thêm, không xoá dịch vụ.
export const COT_HIS = { ma: 'MADICHVU', ten: 'TENDICHVU', gia: 'GIAVIENPHI', trangThai: 'TRANGTHAIDICHVU' };
const docSoTien = s => {
  const g = String(s ?? '').trim().replace(/\s/g, '');
  if (!g) return null;
  const n = /^\d{1,3}([.,]\d{3})+$/.test(g) ? Number(g.replace(/[.,]/g, '')) : Number(g.replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n) : NaN;
};
export function docDongHis(dong) {
  const i = dong.findIndex(r => r.some(o => String(o).trim().toUpperCase() === COT_HIS.ma));
  if (i < 0) throw new Error('Tệp không có cột ' + COT_HIS.ma);
  const tieu = dong[i].map(o => String(o).trim().toUpperCase()), vt = k => tieu.indexOf(COT_HIS[k]);
  if (vt('gia') < 0) throw new Error('Tệp không có cột ' + COT_HIS.gia);
  const ds = [], co = new Set();
  for (const r of dong.slice(i + 1)) {
    const ma = String(r[vt('ma')] ?? '').trim().toUpperCase();
    if (!ma) continue;
    if (co.has(ma)) throw new Error('Trùng mã ' + ma);
    co.add(ma);
    const gia = docSoTien(r[vt('gia')]);
    if (Number.isNaN(gia) || gia < 0) throw new Error('Giá không hợp lệ: ' + ma);
    const tt = vt('trangThai') < 0 ? '' : khongDau(r[vt('trangThai')]).trim();
    ds.push({ ma_his: ma, ten: String(r[vt('ten')] ?? '').trim(), gia_dv: gia || null, dang_dung: !tt.startsWith('khong') });
  }
  if (!ds.length) throw new Error('Tệp không có dòng nào');
  return ds;
}
export const docTepHis = async (buf, ten) => docDongHis(await docBang(buf, ten));
// So bảng giá app với tệp HIS: doi (đổi giá), giu (không đổi), thieu (không có trong tệp hoặc giá 0), ngung (HIS ghi không sử dụng)
export function soSanhGiaHis(dsApp, dsHis) {
  const his = new Map(dsHis.map(x => [x.ma_his, x]));
  const kq = { doi: [], giu: 0, thieu: [], ngung: [] };
  for (const d of dsApp) {
    const h = his.get(String(d.ma_his).trim().toUpperCase());
    if (!h || !h.gia_dv) { kq.thieu.push(d); continue; }
    if (!h.dang_dung) kq.ngung.push(d);
    if (Number(d.don_gia) !== h.gia_dv) kq.doi.push({ id: d.id, ma_his: d.ma_his, ten: d.ten, gia_cu: Number(d.don_gia), gia_moi: h.gia_dv });
    else kq.giu++;
  }
  return kq;
}
export async function napGiaHis(doi, tenTep) {
  if (!doi.length) throw new Error('Không có giá thay đổi');
  return DL.napGiaHis(doi.map(x => ({ ma_his: x.ma_his, gia: x.gia_moi })), String(tenTep || '').slice(0, 200));
}
export const dsLichSuGia = () => DL.dsLichSuGia().catch(() => []);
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
  ? 'Nghề: ' + tenNghe(n) : '';
// Tìm theo tên (gõ không dấu cũng được) hoặc SĐT; loc: 'tat_ca' | 'co_vai' (có vai trong app hoặc vai QLHC) | 'bac_si' (nghề bác sĩ)
export function locNhanSu(ds, tuKhoa = '', loc = 'tat_ca', coNghe = true) {
  const k = khongDau(tuKhoa).trim(), so = String(tuKhoa).replace(/\D/g, '');
  return ds.filter(n => (loc !== 'co_vai' || n.vai_xn.length || n.vai_qlhc.length)
    && (!locTheoNghe(loc, coNghe) || n.nghe_nghiep_ma === NGHE_BAC_SI)
    && (!k || khongDau(n.ho_ten).includes(k) || (so.length >= 3 && String(n.so_dien_thoai || '').includes(so))));
}
// Lý do người này chưa vào app được (để quản trị biết), trống = vào được
export function canhBaoNhanSu(n) {
  if (!n.dang_lam) return 'Đã nghỉ việc';
  if (!n.co_tai_khoan_qlhc) return 'Chưa có tài khoản QLHC';
  if (!n.vai_xn.length && !n.vai_qlhc.length) return 'Chưa có vai nào';
  return '';
}
export function dongLichSu(v) {
  return nhan(VAI_TRO, v.vai_tro) + ': cấp ' + ngayVN(v.cap_luc) + (v.nguoi_cap ? ' (' + v.nguoi_cap + ')' : ' (lúc triển khai)')
    + (v.ket_thuc_luc ? ', bỏ ' + ngayVN(v.ket_thuc_luc) + (v.nguoi_ket_thuc ? ' (' + v.nguoi_ket_thuc + ')' : '') : '');
}
export function kiemVaiNoiBo(chon) {
  const ds = [...new Set(chon || [])];
  if (ds.some(v => !VAI_NOI_BO.includes(v))) throw new Error('Vai không hợp lệ');
  return ds.sort();
}
export const luuVaiNoiBo = (nguonId, chon) => DL.luuVaiNoiBo(nguonId, kiemVaiNoiBo(chon));
