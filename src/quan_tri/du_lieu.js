// Lớp dữ liệu màn Quản trị: bảng giá dịch vụ, lỗi app, cấu hình hệ thống, nhân sự và vai cấp trong app.
import { mayChu, lay, goiHam, goiDichVu } from '../chung/may_chu.js';
export const dsDichVu = async () => lay(await mayChu().from('dm_dich_vu').select('id, ma_his, ten, nhom, don_gia, gia, can_tu_van, hoat_dong').order('nhom').order('ten'));
export const suaDichVu = async (id, giaTri) => lay(await mayChu().from('dm_dich_vu').update(giaTri).eq('id', id));
export const themDichVu = async giaTri => lay(await mayChu().from('dm_dich_vu').insert(giaTri));
export const dsLoi = async () => lay(await mayChu().from('loi_app').select('id, luc, trang, thong_diep').order('luc', { ascending: false }).limit(50));
export const docCauHinh = async () => lay(await mayChu().from('cau_hinh_he_thong').select('khoa, gia_tri'));
export const gioHanhChinh = () => goiHam('gio_hanh_chinh');
export const luuNgayTuVan = (thu7, chuNhat) => goiHam('gio_hanh_chinh_luu', { p_lam_thu_7: thu7, p_lam_chu_nhat: chuNhat });
// Nhân sự QLHC ghép vai trong app và lịch sử cấp (hàm máy chủ nhan-su-ds, chỉ quản trị)
export const dsNhanSu = () => goiDichVu('nhan-su-ds', {});
export const luuVaiNoiBo = (nguonId, vai) => goiHam('vai_noi_bo_luu', { p_nguon_id: nguonId, p_vai: vai });
