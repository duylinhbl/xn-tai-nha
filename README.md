# App Xét nghiệm tại nhà — BVĐK Cao su Dầu Tiếng

Khách đặt lịch lấy mẫu xét nghiệm tại nhà; nhân viên bệnh viện gọi xác nhận, phân việc, lấy mẫu, thu tiền, nhận mẫu, tư vấn và làm báo cáo tháng. Bản 0.x chỉ chạy trên dữ liệu giả.

- Quy trình theo bản 03/12, thiết kế theo bản Word 04/12.
- Giao diện kiểu app QLHC bệnh viện (PWA, cài được lên điện thoại).
- Máy chủ thử: Supabase gói miễn phí. Trước khi dùng thật phải chuyển sang máy chủ trong nước.

## Tài liệu

- `docs/QUY_UOC.md` — ba lớp, đặt tên, phiên bản.
- `docs/CSDL.md`, `docs/so-do-csdl.html` — bảng, trạng thái, sơ đồ.
- `src/KIEN_TRUC.md` — mã nguồn giao diện.
- `docs/NHAT_KY.md` — các bản đã ra.

## Chạy thử trên máy

App là trang tĩnh, mở bằng bất kỳ máy chủ web nào ở thư mục gốc, ví dụ:

```
python3 -m http.server 8080
```

rồi vào http://localhost:8080. `config.js` đã trỏ sẵn vào CSDL thử.

Khi `che_do_thu = '1'` (bảng `cau_hinh_he_thong`) màn đăng nhập có nút vào thử theo vai trò, và OTP dùng kênh giả (mã luôn hiện trên màn hình). Khách thử có sẵn: SĐT 0900000001, ngày sinh 15/03/1985.

## Sửa mã

1. Sửa trong `src/` (không sửa `app.js`, `app.min.js`, `style.min.css`).
2. `tools/bump.sh va|phu|chinh` khi ra bản mới, ghi `docs/NHAT_KY.md`.
3. `tools/kiemtra.sh` — đóng gói lại, kiểm số bản, chạy kiểm thử.
4. Thay đổi CSDL: tệp `supabase/sql/<số bản>_<việc>.sql`, có mục HOÀN TÁC; chạy lại `tests/sql/luong_lich_dat.sql` trên CSDL thử (đúng khi báo `KIEM_XONG`).

## Gửi OTP qua Zalo (chưa bật)

Phần mã đã sẵn (`supabase/functions/_chung/otp_kenh.ts`). Để bật cần:

1. **Zalo Official Account của bệnh viện, đã xác thực** (OA doanh nghiệp).
2. **Mẫu tin ZNS loại OTP** được Zalo duyệt, có tham số tên `otp` (khác tên thì đặt `ZALO_ZNS_TEN_THAM_SO`).
3. **Phí**: Zalo tính theo mỗi tin ZNS gửi thành công, theo bảng giá Zalo Business lúc đăng ký; cần nạp tiền vào tài khoản ZNS của OA.
4. Đặt 2 khoá bí mật cho edge function: `ZALO_OA_ACCESS_TOKEN`, `ZALO_ZNS_TEMPLATE_OTP`.
5. Đổi `otp_kenh` trong `cau_hinh_he_thong` từ `gia` sang `zalo`.

Còn thiếu: access token của OA hết hạn sau một thời gian; bản này chưa tự làm mới token (sẽ làm khi có OA thật để thử).

## Trước khi dùng thật

- Nhập bảng giá thật từ HIS vào `dm_dich_vu` (đang là giá giả mã `GIA-*`).
- Số tài khoản bệnh viện cho mã QR chuyển khoản (đang là khung chờ).
- Đặt `che_do_thu = '0'`, xoá dữ liệu thử của `0.2.2_du_lieu_thu.sql`.
- Máy chủ trong nước, tên miền của bệnh viện.
- Kết quả xét nghiệm từ LIS: kênh "Đọc KQXN lên app" làm; app này chỉ hiện.
