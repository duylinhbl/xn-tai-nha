// Nhãn tiếng Việt cho các mã lưu trong CSDL. Một mã, một nhãn, dùng chung mọi màn.
export const TRANG_THAI = {
  cho_goi: 'Chờ gọi xác nhận', da_xac_nhan: 'Đã xác nhận, chờ phân việc', da_phan_viec: 'Đã phân việc, chờ nhận',
  da_nhan_viec: 'Đã nhận việc', da_chot_dv: 'Đã chốt dịch vụ, chờ thu tiền', da_thu_tien: 'Đã thu tiền, chờ lấy mẫu',
  da_lay_mau: 'Đã lấy mẫu', da_giao_mau: 'Mẫu đang về lab', da_nhan_mau: 'Lab đã nhận mẫu', huy: 'Đã hủy'
};
// Thứ tự các bước để vẽ thanh tiến độ
export const THU_TU_BUOC = ['cho_goi', 'da_xac_nhan', 'da_phan_viec', 'da_nhan_viec', 'da_chot_dv', 'da_thu_tien', 'da_lay_mau', 'da_giao_mau', 'da_nhan_mau'];
export const BUOI = { sang: 'Sáng', chieu: 'Chiều' };
export const GIOI_TINH = { nam: 'Nam', nu: 'Nữ' };
export const NHOM_DV = { thuong_quy: 'Thường quy', tam_soat: 'Tầm soát', cao_cap: 'Chuyên sâu' };
export const HINH_THUC = { qr: 'Chuyển khoản QR', tien_mat: 'Tiền mặt' };
export const TRANG_THAI_TIEN = { cho_xac_nhan: 'Chờ kế toán xác nhận', da_xac_nhan: 'Kế toán đã xác nhận', huy: 'Đã hủy' };
export const VAI_TRO = {
  cham_soc: 'Chăm sóc khách hàng', to_truong: 'Tổ trưởng xét nghiệm', lay_mau: 'Người lấy mẫu', nhan_mau: 'Nhận mẫu tại lab',
  bac_si: 'Bác sĩ tư vấn', ke_toan: 'Kế toán', quan_tri: 'Quản trị'
};
// Vai được mở báo cáo tháng. Phải khớp danh sách trong hàm bao_cao_mo trên CSDL (tests/nghiep_vu.test.js đối chiếu).
export const VAI_XEM_BAO_CAO = ['to_truong', 'ke_toan', 'quan_tri', 'lay_mau', 'bac_si'];
export const VAI_BAO_CAO = { thuc_hien: 'Người lấy mẫu', bac_si: 'Bác sĩ tư vấn', benh_vien: 'Bệnh viện giữ lại' };
export const HANH_DONG = {
  dang_ky: 'Khách đăng ký', xac_nhan: 'Chăm sóc xác nhận', phan_viec: 'Phân việc', nhan_viec: 'Nhận việc', chot_dv: 'Khách xác nhận dịch vụ',
  mo_khoa_dv: 'Mở khoá dịch vụ', thu_tien: 'Thu tiền', xac_nhan_tien: 'Kế toán xác nhận tiền', lay_mau: 'Lấy mẫu', giao_mau: 'Giao mẫu về lab',
  nhan_mau: 'Lab nhận mẫu', huy: 'Hủy lịch', sua: 'Sửa',
  goi_them_bac_si: 'Khách đồng ý trả tiền gọi thêm bác sĩ', huy_goi_them_bac_si: 'Khách hủy gọi thêm bác sĩ'
};
export const PHAN_HOI = { hai_long: 'Hài lòng', chua_hai_long: 'Chưa hài lòng', khong_tuong_tac: 'Không đánh giá sau 24 giờ' };
// Hình thức khách chọn khi nhờ tư vấn (thiết kế 04/12). Bác sĩ liên hệ bằng điện thoại của mình.
export const HINH_THUC_TU_VAN = { goi: 'Gọi điện', nhan: 'Nhắn tin', video: 'Gọi video' };
export const TRANG_THAI_TU_VAN = { cho_thanh_toan: 'Chờ trả tiền gọi thêm', cho_goi: 'Đang chờ bác sĩ gọi lại', da_tu_van: 'Đã tư vấn', khong_lien_lac: 'Bác sĩ gọi không liên lạc được', huy: 'Đã hủy' };
export const nhan = (bang, ma) => (bang && bang[ma]) || ma || '';
