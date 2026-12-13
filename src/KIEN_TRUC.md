# Kiến trúc mã nguồn giao diện

Mỗi màn hình là một thư mục, trong đó đúng 3 tệp theo 3 lớp:

| Lớp | Tệp | Được làm | Không được |
|---|---|---|---|
| Giao diện | `giao_dien.js` | vẽ HTML, bắt sự kiện, gọi lớp nghiệp vụ | gọi máy chủ, import `du_lieu.js` |
| Nghiệp vụ | `nghiep_vu.js` | kiểm dữ liệu nhập, luật (ai được làm bước nào, tính tiền hiển thị), gọi lớp dữ liệu | đụng `document`/`window`/`localStorage` |
| Dữ liệu | `du_lieu.js` | gọi CSDL qua `chung/may_chu.js` (rpc, bảng, kho, edge function) | chứa luật nghiệp vụ |

`tests/lop.test.js` đọc mọi tệp và báo lỗi nếu vi phạm bảng trên.

## Thư mục

- `khung/` — vỏ app: kết nối, đăng nhập, thanh trên, thanh dưới theo vai trò, thông báo. Điểm vào đóng gói: `khung/giao_dien.js`.
- `khach/` — hồ sơ, đặt lịch, lịch của tôi (khách hàng).
- `lich_dat/` — danh sách và chi tiết lịch đặt cho nhân viên, mọi bước làm việc.
- `ke_toan/`, `tu_van/`, `bao_cao/`, `quan_tri/` — màn hình theo vai trò.
- `chung/` — dùng chung:
  - `may_chu.js` (lớp dữ liệu dùng chung, chỉ `du_lieu.js` được import)
  - `phien.js`, `ngay.js`, `nhan.js` (nghiệp vụ dùng chung: phiên, ngày giờ, tiền, nhãn tiếng Việt)
  - `khung.js`, `hinh.js`, `the_lich.js`, `ung_dung.js` (giao diện dùng chung)

## Đi giữa các màn hình

Giao diện màn này không import giao diện màn khác (trừ `khung`). Muốn mở màn khác thì gọi `app().moThe(ma)` / `app().moLich(id)` / `app().quayLai()` từ `chung/ung_dung.js`.

## Sửa xong thì

1. `tools/thu_gon.sh` (đóng gói lại `app.js`, `app.min.js`, `style.min.css`; không sửa tay các tệp này).
2. `tools/kiemtra.sh` (đóng gói + kiểm số bản + chạy kiểm thử).
