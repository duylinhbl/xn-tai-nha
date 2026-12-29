# Đề nghị kênh App QLHC: thêm cột "Thực hiện XN" và quyền XN tại nhà

Người đề nghị: kênh App xét nghiệm tại nhà, theo ý anh Linh 18/12/2026:
"mở db thêm 1 cột là thực hiện xn, đánh dấu có hoặc ko … qua bảng phân quyền thêm 1 cột ai tổ trưởng, ai tư vấn và ai đi lấy mẫu", và "kế toán nằm trong quy trình nên phải có hiện diện".

Mục đích: app XN mỗi đêm đọc bảng người dùng QLHC để tạo/tắt tài khoản nhân viên XN. QLHC là nơi khai duy nhất; chị Thảo khai ở màn Người dùng và phân quyền.

## 1. Cơ sở dữ liệu QLHC (theo quy ước 2.6.0)

1. Cột mới trên `nguoi_dung`:
   - `thuc_hien_xn boolean not null default false` — người này có làm XN tại nhà hay không.
2. Thêm dòng vào `dm_quyen` (`theo_khoa = false`, không gán mặc định cho chức danh nào trong `chuc_danh_quyen`, cấp riêng từng người qua `nguoi_dung_quyen`):

   | ma | ten | mo_ta |
   |---|---|---|
   | `xn_to_truong` | Tổ trưởng XN tại nhà | Phân việc, duyệt lịch, xem báo cáo tổ XN tại nhà |
   | `xn_tu_van` | Tư vấn XN tại nhà | Gọi, tư vấn khách, chốt dịch vụ |
   | `xn_lay_mau` | Lấy mẫu XN tại nhà | Nhận việc, đến nhà khách lấy mẫu |
   | `xn_ke_toan` | Kế toán đối chiếu XN tại nhà | Chỉ đối chiếu tiền thu với lịch đã làm |

   Đã chốt 4 quyền trên. Nhận mẫu, bác sĩ đọc kết quả và quản trị XN không khai ở QLHC: quản trị XN bật trong app XN, chỉ cho người có tick "Thực hiện XN".

3. `luu_nguoi_dung(...)` nhận thêm `p_thuc_hien_xn boolean`, chỉ quản trị QLHC lưu được (như các cột khác).
4. View chỉ đọc cho app XN, ví dụ `v_nhan_su_xn`: `id, ho_ten, so_dien_thoai, auth_id, hoat_dong, thuc_hien_xn, khoa_phong (tên), quyen_xn text[]` (mảng mã quyền `xn_%` hiệu lực, tính bằng `co_quyen_cua`), kèm mã băm mật khẩu từ `auth.users` để nhân viên đăng nhập XN cùng mật khẩu QLHC.
5. Một vai trò CSDL riêng chỉ đọc, ví dụ `xn_dong_bo` (đăng nhập bằng mật khẩu đặt trên máy chủ, không qua API công khai), chỉ `select` trên `v_nhan_su_xn`. Không cấp gì khác.

## 2. Màn hình QLHC (Tài khoản → Người dùng và phân quyền)

- Thêm ô tick **Thực hiện XN tại nhà** cạnh ô "Không xếp trực".
- 4 quyền `xn_*` tự hiện trong danh sách tick quyền vì màn lấy từ `dm_quyen`; chỉ cần thứ tự hiển thị gọn (`thu_tu` sau `gan_icd`).
- Bộ lọc danh sách nên có "Đang làm XN" để chị Thảo dò nhanh.

## 3. Bên XN sẽ làm (kênh XN, không đụng QLHC)

- `nhan_vien` thêm `nguon_id uuid unique` = `nguoi_dung.id` của QLHC (khóa đồng bộ, vì SĐT có thể đổi).
- Việc chạy mỗi đêm 01:00 trên máy chủ (trước sao lưu 01:30), đọc `v_nhan_su_xn` qua `xn_dong_bo`:
  - `thuc_hien_xn = có` và đang làm: tạo/cập nhật tài khoản XN, tên đăng nhập là SĐT, mật khẩu như QLHC; vai theo quyền: `xn_to_truong→to_truong`, `xn_tu_van→cham_soc`, `xn_lay_mau→lay_mau`, `xn_ke_toan→ke_toan` (chỉ xem và đối chiếu).
  - Bỏ tick, nghỉ việc, hay mất quyền: tắt tài khoản/vai đó bên XN, giữ lịch sử (lịch cũ vẫn ghi tên người làm).
  - Ghi kết quả vào nhật ký XN; `kiem-tra` báo nếu đêm nào không đồng bộ được.
- Vai nhận mẫu, bác sĩ, quản trị XN do quản trị XN bật tay trong app XN, chỉ cho người có tick "Thực hiện XN"; đồng bộ đêm không xóa các vai này.
- Khi chạy thật: bỏ đăng nhập thử theo vai (dang-nhap-thu), xóa dữ liệu giả.

## Thứ tự

1. Kênh QLHC thêm cột, quyền, view, vai trò đọc, ô tick (bản QLHC mới).
2. Chị Thảo tick người làm XN và cấp quyền.
3. Kênh XN dựng việc đồng bộ đêm, chạy thử một lần, anh Linh xem danh sách trước khi bật.
