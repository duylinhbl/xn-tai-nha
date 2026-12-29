// Lớp dữ liệu màn Kết quả: danh sách người gắn SĐT, mở phiếu kết quả, xác nhận lại SĐT bằng OTP.
import { mayChu, lay, goiHam, goiDichVu } from '../chung/may_chu.js';

export const dsNguoi = () => goiHam('ket_qua_nguoi_ds');
export const moKetQua = (maBnHis, phieuIds = null) => goiHam('ket_qua_mo', { p_ma_bn_his: maBnHis, p_phieu_ids: phieuIds });
export const guiOtp = soDienThoai => goiDichVu('otp-gui', { so_dien_thoai: soDienThoai });
export const xacNhanOtp = (soDienThoai, ma) => goiDichVu('otp-xac-nhan', { so_dien_thoai: soDienThoai, ma });
export const datPhien = async p => lay(await mayChu().auth.setSession(p));
