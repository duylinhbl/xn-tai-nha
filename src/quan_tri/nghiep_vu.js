// Lớp nghiệp vụ màn Quản trị: kiểm bảng giá trước khi lưu.
import * as DL from './du_lieu.js';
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
  return { cheDoThu: g.che_do_thu === '1', kenhOtp: g.otp_kenh === 'zalo' ? 'Zalo ZNS' : 'Mã giả (chưa gửi thật)' };
}
