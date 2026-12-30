# Việc kênh QLHC còn phải làm để app XN đăng nhập bằng tài khoản QLHC

Người gửi: kênh App xét nghiệm tại nhà, cập nhật 19/12/2026 23:30. Đã đối chiếu với QLHC 2.11.0 (commit 117786c, tệp SQL 2.11.0 phần 5) đang chạy trên máy chủ.

## Đã khớp, không phải làm thêm

- View `giao_tiep.nhan_su_xn` 10 cột: 8 cột 2.10.0 giữ nguyên tên, kiểu, thứ tự, thêm `nghe_nghiep_ma`, `ten_nghe_nghiep` ở cuối. App XN đọc được (cũng đọc được nếu quay về 8 cột).
- View trả mọi người dùng toàn viện (102 người), kể cả người chưa có vai XN và tài khoản đã khoá. Bác sĩ, nhận mẫu, quản trị XN giờ hiện ra để cấp vai trong app XN.
- Mã vai `xn_to_truong`, `xn_tu_van`, `xn_lay_mau`, `xn_ke_toan` khớp. Tài khoản `xn_dong_bo` chỉ đọc view, không đọc được bảng gốc.
- Cổng đăng nhập QLHC đã cho app XN gọi (CORS). Khoá công khai QLHC: kênh XN tự đọc trong `/srv/qlhc/.env` lúc nối.

## Còn thiếu

### 1. Đường mạng để máy chủ XN đọc CSDL QLHC (bắt buộc)

Cổng Postgres QLHC không mở ra ngoài là đúng. Hai app đang ở hai mạng docker riêng, nên functions của XN chưa tới được Postgres QLHC. Trong mã QLHC chưa thấy phần này; nếu đã làm thẳng trên máy chủ thì báo lại, `noi-qlhc.sh kiem` cũng sẽ kiểm.

1. `docker network create giao_tiep_xn`
2. Trong `/srv/qlhc/docker-compose.override.yml`, gắn service `db` vào mạng đó với tên gọi `qlhc-db`, rồi `docker compose up -d db`:
   ```yaml
   services:
     db:
       networks:
         default: {}
         giao_tiep_xn:
           aliases: [qlhc-db]
   networks:
     giao_tiep_xn:
       external: true
   ```
   Không publish cổng 5432. Không gắn service nào khác của QLHC vào mạng này.
3. Phần XN (kênh XN làm): `dung-xn.sh` thấy mạng `giao_tiep_xn` thì tự gắn functions XN vào.

### 2. Báo nơi đã lưu mật khẩu xn_dong_bo

Tệp SQL 2.10.0 hướng dẫn ghi `XN_DONG_BO_MK=...` vào `/srv/xn/bi-mat-dong-bo.env`. Tin trước đó từ kênh QLHC nói mật khẩu lưu ở `/srv/qlhc`. Báo giúp đúng đường dẫn. `noi-qlhc.sh` tìm ở cả hai chỗ, chép về `/srv/xn/bi-mat-dong-bo.env` quyền 600, không in ra. Nếu đã ghi bằng `sudo tee` thì tệp đang đọc được bởi mọi người dùng máy: nên `chmod 600`.

## Sau khi xong (kênh XN làm, khi anh đồng ý)

1. Lên app XN 0.5.0 trên máy chủ (`dung-xn.sh`): có mạng `giao_tiep_xn` thì functions XN tự vào mạng.
2. `sudo bash noi-qlhc.sh kiem`: kiểm mạng, mật khẩu, đọc view, CORS. Không đổi gì ở QLHC.
3. `sudo bash noi-qlhc.sh bat --quan-tri-sdt <SĐT của anh>`: cấp anh vai Quản trị trong app XN, đổi XN sang nhân sự QLHC. Anh đăng nhập, vào Quản trị cấp vai bác sĩ, nhận mẫu trước khi cho mọi người dùng.
