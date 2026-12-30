# Dựng app XN tại nhà lên máy chủ VNETWORK

Gói này dựng ngăn `/srv/xn` (api-xn.benhviencaosudautieng.vn) với **dữ liệu giả**, chế độ thử bật, OTP kênh giả. Không đụng `/srv/qlhc`, tên miền hanhchinh, tường lửa, SSH. Supabase cloud của XN giữ nguyên làm đường lùi.

## Trong gói
| Tệp | Việc |
|---|---|
| `dung-xn.sh` | Kiểm trước → override storage → chép functions → `bat-app xn` → nạp SQL 0.1.0→0.3.0 → kiểm luồng (KIEM_XONG) → kiểm HTTPS/REST/function → chạy thử vai trò → `kiem-tra`. Lỗi là dừng, in `DUNG_XN_LOI`. Xong in `DUNG_XN_XONG` và khoá công khai. |
| `docker-compose.override.yml` | Sửa kiểm tra sức khoẻ storage của ngăn XN (gọi 127.0.0.1 bằng node, không qua "localhost"). |
| `thu-vai-tro.py` | 9 tài khoản giả (khách + 8 vai nhân viên) đăng nhập qua `dang-nhap-thu`, gọi hàm của vai mình, kiểm vai không được xem báo cáo bị chặn. Chỉ đọc. |
| `quay-lai-xn.sh` | Dừng XN. `--lam-lai` cất CSDL giả để dựng lại từ đầu. |
| `sql/`, `functions/`, `tests/` | Chép từ mã app bản 0.3.1. |

## Chạy (phiên Claude Code trên máy anh làm)
```
scp xn-dung.tar.gz quantri@103.151.241.245:/tmp/
ssh quantri@103.151.241.245 "rm -rf /tmp/xn-dung && mkdir /tmp/xn-dung && tar -xzf /tmp/xn-dung.tar.gz -C /tmp/xn-dung && sudo bash /tmp/xn-dung/dung-xn.sh"
```
Chạy lại an toàn: SQL đã nạp được ghi dấu ở `/srv/xn/.sql-da-nap` và bỏ qua.

## Sau khi xong
- App vẫn trỏ Supabase cloud cho tới khi đưa `config.js` bản 0.4.0 lên GitHub (URL `https://api-xn.benhviencaosudautieng.vn`, KEY = khoá công khai in cuối `dung-xn.sh`).
- Người dùng đăng nhập lại một lần (khoá ký phiên khác cloud).
- Bản sao lưu đầu của XN chạy lúc 01:30 đêm nay; trước đó `kiem-tra` báo thiếu sao lưu XN là đúng.
- Trước khi cho khách thật: gắn Zalo OA (khoá vào `/srv/xn/bi-mat-functions.env`), đổi `otp_kenh` sang `zalo`, tắt `che_do_thu`, xoá dữ liệu giả.

## Lên bản 0.5.0: đăng nhập nhân viên, cấp vai trong app, bác sĩ gọi lại (CHƯA chạy, chờ anh duyệt)
Gói `xn-0.5.0.tar.gz` (cùng thư mục với gói cũ). Vẫn chế độ thử, dữ liệu giả; KHÔNG đụng `/srv/qlhc`.
- Thêm: SQL `0.5.0_dang_nhap_nhan_vien.sql`, `0.5.0_du_lieu_thu_nhan_vien.sql`, `0.5.0_tu_van_goi_lai.sql`; functions `dang-nhap-nhan-vien`, `nhan-vien-kiem-lai`, `nhan-su-ds`, `_chung/` mới; bài kiểm `tests/dang_nhap_nhan_vien.sql`, `tests/tu_van_goi_lai.sql`; `thu-vai-tro.py` thêm 11 bài đăng nhập nhân viên; `docker-compose.override.noi-qlhc.yml`; `noi-qlhc.sh`.
- Chạy giống lần đầu (dung-xn.sh bỏ qua SQL đã nạp, nạp 3 tệp 0.5.0, chép lại functions, chạy lại kiểm thử):
```
scp xn-0.5.0.tar.gz quantri@103.151.241.245:/tmp/
ssh quantri@103.151.241.245 "rm -rf /tmp/xn-050 && mkdir /tmp/xn-050 && tar -xzf /tmp/xn-0.5.0.tar.gz -C /tmp/xn-050 && sudo bash /tmp/xn-050/dung-xn.sh"
```
- Đúng khi in `KIEM_XONG dang_nhap_nhan_vien`, `KIEM_XONG tu_van_goi_lai`, "Hẹn giờ việc tư vấn định kỳ", `THU_VAI_TRO: 10/10`, `THU_NHAN_VIEN: 11/11`, `DUNG_XN_XONG`.
- Sau đó đưa giao diện 0.5.0 lên GitHub (config.js, sw.js, index.html, app.js, app.min.js, app.min.js.map, style.css, style.min.css, src/, docs/, tests/, supabase/). Chạy máy chủ trước giao diện.
- Bản quay lại: `dung-xn.sh` lưu CSDL XN trước khi lên bản ở `/srv/xn/.cu/<lần chạy>/csdl-truoc.dump`, cùng override và functions cũ.
- Quay lại: xoá 3 thư mục functions mới, chép `_chung` cũ từ `/srv/xn/.cu/<lần chạy>/functions/`, chạy mục HOÀN TÁC 3 tệp SQL 0.5.0 (tu_van_goi_lai, dữ liệu thử, dang_nhap), xoá 3 dòng 0.5.0 trong `/srv/xn/.sql-da-nap`.

## Lên bản 0.5.1: giá khách đã gồm 20% (CHƯA chạy, chờ anh duyệt)
Mã nguồn nhánh `ban-0.5.1` (hoặc gói `xn-0.5.1.tar.gz`). Thêm SQL `0.5.1_gia_gom_phu_thu.sql`; bài kiểm `tests/luong_lich_dat.sql` đổi số tiền mong đợi (CTM + Glucose: tổng 103.000, phụ thu 17.330, chênh làm tròn 196 bệnh viện giữ). Cũng nạp `0.5.0_sua_quan_tri_dau.sql` nếu máy chủ chưa có (đóng vai cấp trong app của tài khoản thử).
```
scp xn-0.5.1.tar.gz quantri@103.151.241.245:/tmp/
ssh quantri@103.151.241.245 "rm -rf /tmp/xn-051 && mkdir /tmp/xn-051 && tar -xzf /tmp/xn-0.5.1.tar.gz -C /tmp/xn-051 && sudo bash /tmp/xn-051/dung-xn.sh"
```
- Đúng khi in `KIEM_XONG` cho 3 bài kiểm và `DUNG_XN_XONG`.
- Chạy máy chủ trước, rồi mới đưa giao diện 0.5.1 lên GitHub (giao diện đọc cột `gia` mới; đưa trước thì giá hiện 0 đ, bảng giá quản trị báo lỗi).
- Quay lại: mục HOÀN TÁC cuối `0.5.1_gia_gom_phu_thu.sql`, xoá dòng 0.5.1 trong `/srv/xn/.sql-da-nap`.

## Lên bản 0.5.2: giá thật từ HIS, nạp bảng giá ở Quản trị
Mã nguồn nhánh `ban-0.5.2`: gom và chạy bằng `sudo bash <thư mục mã nguồn>/may-chu/xn/goi-tu-ma-nguon.sh`. Thêm SQL `0.5.2_nap_gia_his.sql`, `0.5.2_thay_gia_that.sql`; bài kiểm `tests/nap_gia_his.sql`.
- Đúng khi in 4 dòng `KIEM_XONG`, `THU_VAI_TRO` đạt hết, `DUNG_XN_XONG`; kiểm thêm: `select ma_his, don_gia, gia(d) from dm_dich_vu d where ma_his = 'XN_0042'` ra `XN_0042|56550|68000`, và không còn mã `GIA-%`.
- Quay lại: khôi phục `/srv/xn/.cu/<lần chạy>/csdl-truoc.dump`.

## Nối QLHC thật (sau khi kênh QLHC làm xong `viec-qlhc-truoc-dang-nhap-xn.md`, và anh đồng ý)
1. Chạy lại `dung-xn.sh` khi đã có mạng `giao_tiep_xn`: nó tự đặt bản override gắn functions XN vào mạng đó.
2. `sudo bash noi-qlhc.sh kiem`: kiểm mạng (chỉ 2 container), Postgres QLHC không mở cổng, mật khẩu `xn_dong_bo` (`/srv/xn/bi-mat-dong-bo.env`, kênh QLHC đã đặt 19/12; chỉ chép từ `/srv/qlhc` khi `/srv/xn` chưa có), đọc được view 8 hoặc 10 cột, không đọc được bảng gốc, CORS, khoá công khai QLHC. Không đổi gì.
   Cuối bước kiểm in người tên "Bùi Lê Duy Linh" trong view (họ tên, khoa/phòng, nghề, 3 số cuối SĐT, mã) và lệnh bat kèm mã. Tên khác: `kiem --quan-tri-ten "Họ Tên"`.
3. `sudo bash noi-qlhc.sh bat --quan-tri-id <mã in ở bước kiểm>`: kiểm lại, cấp người đó vai Quản trị trong app, đổi `nguon_nhan_su` sang `qlhc`, chạy lại functions, thử phiên giả bị từ chối đúng (401).
4. Anh đăng nhập app XN bằng SĐT và mật khẩu QLHC, vào Quản trị cấp vai bác sĩ, nhận mẫu. Quay lại bản thử: `nguon_nhan_su = 'thu'`.

## Lên bản 0.6.0 (29/12/2026): thẻ Kết quả

Mã nguồn nhánh `ban-0.6.0`. Trên máy chủ:
```
rm -rf /tmp/xn-060 && mkdir /tmp/xn-060 && curl -fsSL https://codeload.github.com/duylinhbl/xn-tai-nha/tar.gz/refs/heads/ban-0.6.0 | tar -xz -C /tmp/xn-060 --strip-components=1 && sudo bash /tmp/xn-060/may-chu/xn/goi-tu-ma-nguon.sh
```
Thêm SQL `0.6.0_ket_qua_lis.sql` (bảng và hàm kết quả) và `0.6.0_thu_ket_qua_lis.sql` (dữ liệu giả mã THU-, SĐT khách thử 0900000001); bài kiểm `tests/ket_qua_lis.sql`; functions `otp-xac-nhan`, `dang-nhap-thu` ghi phiên OTP. `thu-vai-tro.py` kiểm khách thử thấy 2 người, mở được phiếu, không thấy HIV, không gọi được `ket_qua_nap`.
Xong thì mới đưa giao diện 0.6.0 lên main. Quay lại: `quay-lai-xn.sh` với bản lưu trong `/srv/xn/.cu/`.

## Lên bản 0.6.1 (29/12/2026): chỉ SĐT + OTP, máy quen, gom CCCD, ẩn giang mai

Mã nguồn nhánh `ban-0.6.1`, chạy như 0.6.0 (đổi ban-0.6.0 thành ban-0.6.1, thư mục /tmp/xn-061). Thêm SQL `0.6.1_may_quen_gom_cccd.sql`, `0.6.1_thu_may_quen_gom_cccd.sql`; functions `otp-xac-nhan`, `dang-nhap-khach`, `dang-nhap-thu`, `_chung` đổi. `thu-vai-tro.py` kiểm chị Thử 4 lần (gom CCCD), không thấy HIV và TPHA, mã máy giả bị từ chối.

## Lên bản 0.6.2 (30/12/2026): PDF theo mẫu bệnh viện, báo kết quả mới, rút gọn câu chữ

Mã nguồn nhánh `ban-0.6.2`, chạy như 0.6.1 (đổi thành ban-0.6.2, thư mục /tmp/xn-062). Thêm SQL `0.6.2_cau_chu_ngan.sql` (đổi câu báo lỗi trong 15 hàm), `0.6.2_bao_ket_qua_moi.sql` (cột `da_bao_luc`, `thong_bao.phieu_ket_qua_id`, hàm `ket_qua_bao_moi` hẹn giờ 10 phút). Functions chỉ đổi câu báo lỗi. `dung-xn.sh` giữ khoá IP phần khách (sau bat-app chép lại xn.caddy có @khach_ngoai; lần lên 30/12 chưa có bước này nên khoá hở khoảng 76 giây, máy anh chèn lại), nên `thu-vai-tro.py` báo phần xem kết quả bị chặn từ ngoài là đúng; dữ liệu kết quả kiểm bằng `tests/ket_qua_lis.sql` (10 nhóm). Không đụng cầu nối trên máy anh.

## Lên bản 0.7.0 (30/12/2026): dựng sẵn OTP qua Zalo OA, câu lỗi mạng

Mã nguồn nhánh `ban-0.7.0`, chạy như 0.6.2 (đổi thành ban-0.7.0, thư mục /tmp/xn-070). Thêm SQL `0.7.0_zalo_ma_truy_cap.sql` (bảng giữ mã Zalo, chỉ service_role), kiểm `tests/zalo_ma.sql` (4 nhóm). Functions: `otp-gui` gửi Zalo có tự làm mới mã, thêm `zalo-thu` (chỉ khoá service_role, gửi một mã thử). Kênh OTP vẫn `gia`, chế độ thử vẫn bật, khoá IP phần khách giữ nguyên. `dung-xn.sh` coi 403 không nội dung từ khoá IP là đúng (gọi edge function trong máy qua 127.0.0.1:8001 để kiểm).

Khi bệnh viện có OA: `sudo bash /tmp/xn-goi/nap-zalo.sh` (anh tự gõ khoá, gõ ẩn), xem `docs/ZALO_OA.md`.
