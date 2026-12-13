// Lớp nghiệp vụ màn Báo cáo tháng: chọn tháng, ai được khoá, cộng tổng theo vai.
import * as DL from './du_lieu.js';
import { coVaiTro } from '../chung/phien.js';
import { dauThang, homNay } from '../chung/ngay.js';

export const thangMacDinh = () => dauThang(homNay());
export const doiThang = (thang, lech) => dauThang(thang, lech);
export const moBaoCao = thang => DL.mo(thang);
// Chỉ khoá được tháng đã qua, người khoá là kế toán hoặc quản trị
export const khoaDuoc = (bc, thang) => !bc.da_khoa && thang < thangMacDinh() && coVaiTro('ke_toan', 'quan_tri');
export const xemTatCa = () => coVaiTro('to_truong', 'ke_toan', 'quan_tri');
export const khoa = thang => DL.khoa(thang);
export function tongTheoVai(tongHop) {
  const t = { thuc_hien: 0, bac_si: 0, benh_vien: 0 };
  tongHop.forEach(x => { t[x.vai] = (t[x.vai] || 0) + Number(x.so_tien); });
  return t;
}
