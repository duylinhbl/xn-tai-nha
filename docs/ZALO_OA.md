# Gửi mã OTP qua Zalo OA (ZNS)

Khách đăng ký bằng số điện thoại; mã 6 số gửi qua tin ZNS của Zalo OA bệnh viện. Mã sống 5 phút, mỗi số xin tối đa 3 lần trong 10 phút. Máy quen 180 ngày không cần mã lại.

Phần mã đã dựng sẵn từ 0.7.0. Chưa có OA thì app vẫn chạy kênh giả (`otp_kenh = gia`, chế độ thử).

## 1. Việc của bệnh viện (anh Linh)

1. Tạo **Zalo Official Account** của bệnh viện và xác thực doanh nghiệp.
2. Tạo **ứng dụng** trên trang Zalo for Developers, liên kết với OA. Ghi lại **App ID** và **Secret Key**.
3. Đăng ký dịch vụ **ZNS** cho OA, nạp tiền tài khoản ZNS (Zalo tính phí mỗi tin gửi thành công, theo bảng giá lúc đăng ký).
4. Gửi **mẫu tin** ở mục 2 cho Zalo duyệt. Duyệt xong ghi lại **Template ID**.
5. Cấp quyền cho ứng dụng quản lý OA để lấy **Refresh Token** (mã làm mới). Đến bước này báo em, em hướng dẫn từng bước.

Không gửi các khoá này qua chat. Nạp thẳng vào máy chủ ở mục 3.

## 2. Mẫu tin ZNS gửi Zalo duyệt

- **Tên mẫu:** Mã xác thực đăng ký app Xét nghiệm tại nhà
- **Loại mẫu:** Xác thực (OTP)
- **Nội dung:**

  > Mã xác thực của bạn là <otp>. Mã dùng để đăng ký app Xét nghiệm tại nhà của Bệnh viện đa khoa Cao su Dầu Tiếng, có hiệu lực trong 5 phút. Không cung cấp mã này cho người khác.

- **Tham số:** `otp`, kiểu mã OTP, 6 ký tự số.
- **Nút:** không có.

Zalo đặt tên tham số khác `otp` thì ghi tên đó vào `ZALO_ZNS_TEN_THAM_SO` khi nạp khoá.

## 3. Nạp khoá vào máy chủ

Trên máy chủ, trong thư mục gói bản: `sudo bash nap-zalo.sh`. Lệnh hỏi lần lượt App ID, Secret Key, Template ID, Refresh Token (gõ ẩn, không hiện trên màn hình), ghi vào `/srv/xn/bi-mat-functions.env` (quyền 600), khởi động lại edge functions.

Gửi thử trước: lệnh hỏi "Gửi thử" thì chọn có. Khi đó ZNS chỉ gửi tới quản trị viên của OA, chưa tốn tiền gửi khách.

## 4. Máy chủ tự làm mới mã

- Mã truy cập của OA sống khoảng 25 giờ, mã làm mới sống 3 tháng và mỗi lần làm mới Zalo trả mã làm mới mới.
- Máy chủ giữ hai mã ở bảng `zalo_ma_truy_cap` (chỉ edge function đọc được), tự làm mới trước khi hết hạn 30 phút, mỗi lúc chỉ một lượt làm mới.
- ZNS báo mã hỏng giữa chừng thì làm mới rồi gửi lại một lần.
- Quá 3 tháng không có ai đăng ký thì mã làm mới hết hạn: cấp quyền lại ở mục 1 bước 5 và chạy lại `nap-zalo.sh`. Lỗi lần cuối ghi ở cột `loi_cuoi`.

## 5. Bật cho khách

Gửi thử đạt thì em làm, hỏi anh trước:
1. `otp_kenh = zalo`, `che_do_thu = 0`, gỡ các nút vai trò thử.
2. Bỏ chế độ gửi thử của ZNS.
3. Gỡ khoá IP phần khách để khách ngoài bệnh viện vào được.

Khách không dùng Zalo hoặc Zalo không gửi được: app báo "Không gửi được mã qua Zalo". Chưa có SMS dự phòng.
