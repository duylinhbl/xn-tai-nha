# Nhật ký phiên bản — app Xét nghiệm tại nhà

Mới nhất ở trên. Số theo chính.phụ.vá (docs/QUY_UOC.md mục 7). Chưa có bản dùng thật; mọi bản 0.x chỉ chạy trên dữ liệu giả.

## 0.4.1 (18/12/2026)

**Thay đổi**
- Đổi sang logo mới VRG Rubber Dầu Tiếng (hình lá xanh). Đầu trang, màn đăng nhập, biểu tượng trên màn hình điện thoại (cả loại bo tròn của Android), biểu tượng tab trình duyệt đều dùng hình lá trên nền trắng; bỏ logo DRC cũ.
- Màu chủ đạo theo màu logo: xanh logo #329140 cho hình và vạch trang trí; nút, liên kết dùng #2A7936 (chữ trắng 5,4:1); tiêu đề #1F5B28 (8,1:1). Chế độ tối: #58C568. Thanh trình duyệt (theme_color) #2A7936.
- Nguồn logo: tệp "logo copy.png" (logo dọc) trong thư mục Drive Thiết kế ấn phẩm. Sinh lại biểu tượng: `python3 tools/tao_icon.py <logo dọc .png> .`

**Kiểm thử**: tools/kiemtra.sh; chụp màn đăng nhập và màn Việc trên điện thoại (500px) và máy tính (1280px) sau khi lên trang.
**CSDL**: không đổi. **Quay lại**: giao diện về commit 0.4.0 (4ce9fe7).

## 0.4.0 (18/12/2026)

**Thay đổi**
- App chuyển sang máy chủ trong nước VNETWORK: dữ liệu ở `https://api-xn.benhviencaosudautieng.vn` (Supabase tự dựng, ngăn `/srv/xn`). Giao diện vẫn ở xn.benhviencaosudautieng.vn.
- Vẫn chế độ thử, OTP kênh giả, chỉ dữ liệu giả. Chưa bật Zalo OTP.
- Người đang đăng nhập bản cũ phải đăng nhập lại một lần (phiên cũ thuộc máy chủ cloud).

**Kiểm thử**: trên máy chủ chạy `may-chu/xn/dung-xn.sh`: kiểm luồng lịch đặt SQL đạt; HTTPS auth, REST, edge function đạt; đường quản trị bị chặn từ ngoài; chạy thử 9 vai bằng tài khoản giả + khách vãng lai: 10/10 đạt.
**CSDL**: không đổi (nạp đủ 0.1.0 → 0.3.0 lên máy chủ mới, kèm dữ liệu giả).
**Quay lại**: trong `config.js` đổi URL về `https://opdvpsmdenbvtsrvuatw.supabase.co`, KEY về khoá publishable cũ của dự án cloud (xem bản 0.3.1), chạy `tools/bump.sh va`. Dự án cloud vẫn giữ nguyên.

## 0.3.1 (13/12/2026)

**Sửa lỗi** (tìm ra khi bấm thử trên xn.benhviencaosudautieng.vn)
- Thẻ Báo cáo hiện với vai Chăm sóc khách hàng và Nhận mẫu nhưng bấm vào báo không có quyền. Nay chỉ hiện với các vai CSDL cho xem báo cáo (tổ trưởng, người lấy mẫu, bác sĩ, kế toán, quản trị); không mở thêm quyền.
- Nút Đăng xuất và số phiên bản màu trắng chìm vào hình trang trí sáng góc phải đầu trang. Nay có nền trắng đặc, chữ xanh đậm (tương phản 5,5:1).

**Kiểm thử thêm**: đối chiếu danh sách vai xem báo cáo giữa app và hàm `bao_cao_mo`; kiểm độ tương phản nút Đăng xuất và số phiên bản.
**CSDL**: không đổi. **Quay lại**: giao diện về commit 0.3.0.

## 0.3.0 (13/12/2026)

**Thêm**
- Giao diện đủ 8 màn hình theo 3 lớp (`src/`): đăng nhập (đăng ký mới bằng OTP, đăng nhập lại bằng SĐT/mã lịch + ngày sinh, nút vào thử theo vai trò khi bật chế độ thử), hồ sơ khách, đặt lịch, lịch của tôi, danh sách và chi tiết lịch đặt cho từng vai trò, kế toán xác nhận tiền, bác sĩ tư vấn, báo cáo tháng, quản trị danh mục và lỗi.
- Ký xác nhận trên máy nhân viên (khung ký, lưu ảnh vào kho `chu_ky`).
- Đóng gói `tools/thu_gon.sh`, đổi số bản `tools/bump.sh`, kiểm tra trước khi đẩy `tools/kiemtra.sh`.
- Kiểm thử: `tests/lop.test.js` (chặn gọi sai lớp), `tests/nghiep_vu.test.js` (luật nghiệp vụ, không cần mạng).

**Sửa lỗi** (`supabase/sql/0.3.0_sua_nho_giao_dien.sql`)
- Khách hủy lịch chưa có ai nhận: trước đây không ai được báo, nay báo cả nhóm chăm sóc.
- Báo lỗi sai bước hiện tên bước bằng chữ ("đã giao mẫu") thay vì mã ("da_giao_mau").

**CSDL**: thêm hàm `trang_thai_ten`; thay `lich_dat_lay_de_sua`, `lich_dat_huy`.
**Quay lại**: chạy lại hai hàm đó trong `0.2.0_buoc_lich_dat.sql`, rồi `drop function trang_thai_ten(text);`. Giao diện quay về commit 0.2.x.

## 0.2.1 – 0.2.2 (13/12/2026)
- Edge function OTP đổi được kênh (`gia` để thử, `zalo` gửi Zalo ZNS); đăng nhập lại; đăng nhập thử theo vai trò.
- Bảng `cau_hinh_he_thong` (che_do_thu, otp_kenh). Dữ liệu thử: tài khoản giả các vai trò, 5 lịch đặt mẫu.

## 0.2.0 (13/12/2026)
- Hàm từng bước lịch đặt (đăng ký → xác nhận → phân việc → nhận việc → chốt DV → khách xác nhận → thu tiền → lấy mẫu → giao mẫu → nhận mẫu), tư vấn, báo cáo tháng, khoá sổ.
- Kiểm luồng SQL `tests/sql/luong_lich_dat.sql`.

## 0.1.0 (13/12/2026)
- CSDL khởi tạo 23 bảng, phân quyền theo vai trò, quy ước tên, sơ đồ CSDL.
