// Lớp dữ liệu màn Tư vấn (bác sĩ): yêu cầu chưa ai nhận và của mình, ghi đã gọi.
import { goiHam } from '../chung/may_chu.js';
export const ds = () => goiHam('tu_van_ds');
export const daGoi = id => goiHam('tu_van_da_goi', { p_tu_van_id: id });
