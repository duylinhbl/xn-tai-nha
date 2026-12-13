// Lớp dữ liệu màn Quản trị: bảng giá dịch vụ, lỗi app, cấu hình hệ thống.
import { mayChu, lay } from '../chung/may_chu.js';
export const dsDichVu = async () => lay(await mayChu().from('dm_dich_vu').select('id, ma_his, ten, nhom, don_gia, can_tu_van, hoat_dong').order('nhom').order('ten'));
export const suaDichVu = async (id, giaTri) => lay(await mayChu().from('dm_dich_vu').update(giaTri).eq('id', id));
export const themDichVu = async giaTri => lay(await mayChu().from('dm_dich_vu').insert(giaTri));
export const dsLoi = async () => lay(await mayChu().from('loi_app').select('id, luc, trang, thong_diep').order('luc', { ascending: false }).limit(50));
export const docCauHinh = async () => lay(await mayChu().from('cau_hinh_he_thong').select('khoa, gia_tri'));
