// Lớp dữ liệu màn Báo cáo tháng: mở báo cáo, khoá kỳ.
import { goiHam } from '../chung/may_chu.js';
export const mo = thang => goiHam('bao_cao_mo', { p_thang: thang });
export const khoa = thang => goiHam('bao_cao_khoa', { p_thang: thang });
