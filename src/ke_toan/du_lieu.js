// Lớp dữ liệu màn Thu tiền (kế toán): khoản chờ xác nhận và 7 ngày qua, xác nhận một khoản.
import { goiHam } from '../chung/may_chu.js';
export const ds = () => goiHam('thanh_toan_ds');
export const xacNhan = id => goiHam('thanh_toan_xac_nhan', { p_thanh_toan_id: id });
