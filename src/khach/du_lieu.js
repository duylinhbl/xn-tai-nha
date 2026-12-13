// Lớp dữ liệu màn Khách: danh mục, hồ sơ, đăng ký lịch, lịch của tôi.
import { goiHam } from '../chung/may_chu.js';

export const moDanhMuc = () => goiHam('danh_muc_mo');
export const luuHoSo = h => goiHam('khach_hang_luu', {
  p_ho_ten: h.ho_ten, p_ngay_sinh: h.ngay_sinh, p_gioi_tinh: h.gioi_tinh, p_so_cccd: h.so_cccd, p_dia_chi: h.dia_chi, p_dieu_khoan_id: h.dieu_khoan_id
});
export const dangKyLich = l => goiHam('lich_dat_dang_ky', {
  p_dia_chi_lay_mau: l.dia_chi_lay_mau, p_ngay_hen: l.ngay_hen, p_buoi_hen: l.buoi_hen, p_ghi_chu: l.ghi_chu,
  p_tra_loi: l.tra_loi, p_dich_vu_ids: l.dich_vu_ids
});
export const dsLichCuaToi = () => goiHam('lich_dat_ds', { p_loai: 'cua_toi' });
