# Bác sĩ gọi lại tư vấn (bản 0.5.0)

Căn cứ: thiết kế 04/12 (claude.ai, `thiet-ke-app-xn.md`, phụ lục "Tài liệu thiết kế và triển khai", sơ đồ luồng 2) và các điểm anh Linh chốt tối 19/12.
App không gọi điện: bác sĩ bấm Gọi là mở trình gọi điện của máy mình. Khách không có nút gọi.

## Luồng

1. **Khách** chỉ nhờ được khi lịch đã có phiếu kết quả đã ký. Chọn bác sĩ (người có vai Bác sĩ trong app) hoặc "Bác sĩ nào cũng được", chọn bác sĩ liên hệ bằng gọi điện, nhắn tin hay gọi video, viết câu hỏi (không bắt buộc). App báo "Bác sĩ sẽ gọi lại"; ngoài giờ thì báo bác sĩ sẽ gọi trong giờ hành chính.
2. **Giờ hành chính** (cấu hình): thứ 2 đến thứ 6, 7h00 đến 11h30 và 13h00 đến 17h00. Thứ 7, chủ nhật có công tắc ở màn Quản trị, mặc định tắt, chờ Ban lãnh đạo duyệt mới bật. Khách nhờ ngoài giờ: thông báo cho bác sĩ được giữ lại, đầu giờ làm mới gửi. Bác sĩ chỉ Nhận ca chung trong giờ.
3. **Bác sĩ** (thẻ Tư vấn): "Ca của tôi" (khách chọn mình hoặc tổ trưởng chuyển) và "Ca chung chưa ai nhận". Ca chung chỉ hiện tên khách; bấm Nhận ca mới mở được hồ sơ. Màn tự tải lại 30 giây một lần.
4. **Hồ sơ khách**: họ tên, tuổi, giới, SĐT; hình thức khách muốn, câu hỏi; 10 lịch gần nhất với dịch vụ đã chốt, phiếu kết quả đã ký, ghi chú; các lần gọi và ghi chú tư vấn trước. Không có CCCD, địa chỉ, câu trả lời sức khỏe, tiền. Mỗi lần mở ghi `xem_ho_so_log`.
5. **Ghi kết quả**: Đã tư vấn (bắt buộc ghi chú) thì xong ca, mời khách đánh giá. Không liên lạc được thì ca vẫn chờ; đủ 3 lần (cấu hình `tu_van_so_lan_goi`) thì đóng ca, app báo khách "bác sĩ đã gọi 3 lần (giờ từng lần) nhưng không nghe máy". Khách nhờ lại được, vẫn miễn phí.
6. **Chờ quá lâu**: quá 120 phút tính trong giờ hành chính (`tu_van_cho_toi_da_phut`) thì báo tổ trưởng một lần. Tổ trưởng mở lịch, bấm Chuyển bác sĩ; đồng hồ chờ tính lại.
7. **Đánh giá**: khách bấm Hài lòng hoặc Chưa hài lòng trong 24 giờ kể từ lúc bác sĩ tư vấn xong. Quá 24 giờ không bấm thì ghi "không tương tác".
8. **Gọi thêm bác sĩ khác**: app hiện số tiền phải trả thêm (6% tiền xét nghiệm làm tròn lên nghìn từ 0.5.1, khách chỉ thấy số tiền; bác sĩ được đúng 6%, phần chênh bệnh viện giữ). Khách đồng ý thì hiện khung chuyển khoản; Kế toán xác nhận tiền về xong app mới chuyển cho bác sĩ. Khách hủy được khi chưa chuyển khoản. Bác sĩ đã tư vấn lịch đó không nhận được ca gọi thêm.

Việc định kỳ `tu_van_dinh_ky()` chạy bằng pg_cron 10 phút một lần: gửi thông báo ca ngoài giờ khi vào giờ, báo tổ trưởng ca chờ quá lâu, ghi "không tương tác".

## Tiền (chia 6% trong phụ thu 20%)

| Trường hợp | 6% thuộc về |
|---|---|
| Khách bấm Hài lòng | Bác sĩ |
| Bác sĩ tư vấn xong, khách không đánh giá quá 24 giờ | Bác sĩ |
| Khách bấm Chưa hài lòng | Bệnh viện |
| Không nhờ tư vấn | Bệnh viện |
| Bác sĩ gọi 3 lần không liên lạc được | Bệnh viện |
| Gọi thêm (khoản Kế toán đã xác nhận) | Theo phản hồi riêng của bác sĩ đó, cùng quy tắc trên |

## Thông báo

Thông báo trong app có `tu_van_id`: bác sĩ chạm là mở thẳng ca. **Thông báo đẩy ra màn hình khoá chưa có** (cần khoá VAPID và hàm gửi), làm ở đợt sau.

## Còn chờ quyết

- Thứ 7, chủ nhật: chờ Ban lãnh đạo duyệt rồi bật công tắc.
- "Không tương tác" hiện tính là không bấm đánh giá trong 24 giờ; thiết kế ghi định nghĩa chính xác do lãnh đạo chốt.
- Khách đã trả tiền gọi thêm mà bác sĩ gọi 3 lần không được: hiện bệnh viện giữ; có hoàn tiền không là điểm "Còn cần" của thiết kế.
- Nhắn tin, gọi video: bác sĩ làm bằng điện thoại của mình (Zalo hoặc ứng dụng khác), app chỉ ghi khách muốn cách nào.
- Bác sĩ mở file PDF phiếu kết quả: chờ kênh "Đọc KQXN lên app" làm phần lưu file.

## Mã

- CSDL: `supabase/sql/0.5.0_tu_van_goi_lai.sql`.
- Giao diện 3 lớp: `src/tu_van/*` (bác sĩ), `src/lich_dat/*` (khách nhờ, đánh giá, gọi thêm; tổ trưởng chuyển ca), `src/ke_toan/*` (nhãn tiền gọi thêm), `src/quan_tri/*` (giờ nhận tư vấn).
- Kiểm: `tests/sql/tu_van_goi_lai.sql` (10 nhóm), `tests/sql/luong_lich_dat.sql`, `tests/nghiep_vu.test.js` mục 0.5.0.
