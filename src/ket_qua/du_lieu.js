// Lớp dữ liệu màn Kết quả: danh sách người gắn SĐT của khách, mở phiếu kết quả.
import { goiHam } from '../chung/may_chu.js';

export const dsNguoi = () => goiHam('ket_qua_nguoi_ds');
export const moKetQua = (maBnHis, phieuIds = null) => goiHam('ket_qua_mo', { p_ma_bn_his: maBnHis, p_phieu_ids: phieuIds });
