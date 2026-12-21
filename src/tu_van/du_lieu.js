// Lớp dữ liệu màn Tư vấn (bác sĩ gọi lại): khách chờ gọi lại, nhận ca chung, hồ sơ khách của ca, ghi kết quả lần gọi.
import { goiHam } from '../chung/may_chu.js';
export const ds = () => goiHam('tu_van_ds');
export const nhanCa = id => goiHam('tu_van_nhan_ca', { p_tu_van_id: id });
export const hoSo = id => goiHam('tu_van_ho_so', { p_tu_van_id: id });
export const ghiLanGoi = (id, ketQua, ghiChu) => goiHam('tu_van_ghi_lan_goi', { p_tu_van_id: id, p_ket_qua: ketQua, p_ghi_chu: ghiChu });
export const gioHanhChinh = () => goiHam('gio_hanh_chinh');
