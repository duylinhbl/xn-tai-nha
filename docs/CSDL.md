# CSDL app Xét nghiệm tại nhà (bản 0.1.0, 13/12/2026)

Máy làm thử: Supabase `xn-tai-nha` (chỉ dữ liệu giả). Tệp tạo bảng: `supabase/sql/0.1.0_khoi_tao.sql`.
Quy ước tên: `docs/QUY_UOC.md` mục 3 và 8.

## 1. Từ điển: một khái niệm một tên

| Khái niệm | Tên trong CSDL | Tên trong JS | Ghi chú |
|---|---|---|---|
| Một lần lấy mẫu tại nhà của một khách | bảng `lich_dat` | `lichDat` | không dùng "đơn", "booking" |
| Mã in lên ống mẫu, khách dùng tra cứu | `ma_lich` | `maLich` | dạng XN2612-00001 |
| Khách đăng ký trên app | bảng `khach_hang` | `khachHang` | id = tài khoản đăng nhập |
| Nhân viên bệnh viện dùng app | bảng `nhan_vien` | `nhanVien` | id = tài khoản đăng nhập |
| Việc của nhân viên trên app | `vai_tro` | `vaiTro` | cham_soc, to_truong, lay_mau, nhan_mau, bac_si, ke_toan, quan_tri |
| Người lấy mẫu (= người thực hiện, hưởng 14%) | `nguoi_lay_mau` | `nguoiLayMau` | |
| Dịch vụ xét nghiệm trong bảng giá HIS | bảng `dm_dich_vu` | `dichVu` | giá ở `don_gia` |
| Dịch vụ gắn với một lịch | bảng `lich_dat_dich_vu`, cột `giai_doan` | | khach_chon → du_kien → chot |
| Tiền xét nghiệm / phụ thu / tổng | `tien_xet_nghiem`, `tien_phu_thu`, `tong_tien` | | tổng là cột tự tính |
| Mã bệnh nhân trong HIS | `ma_bn_his` | `maBnHis` | khoá khớp kết quả LIS |
| Tiền thu hoặc hoàn | bảng `thanh_toan` | `thanhToan` | Kế toán xác nhận tay |
| Người bệnh theo mã BN HIS (cả khám tại viện) | bảng `nguoi_benh` | `nguoi` | cầu nối LIS ghi, khách chỉ đọc |
| Cặp SĐT ↔ mã BN | bảng `nguoi_benh_sdt` | | chỉ từ phiếu LIS có SĐT |
| Một phiếu kết quả LIS / một chỉ số | `phieu_ket_qua` / `phieu_ket_qua_ct` | `phieu` / `chiSo` | |
| Bác sĩ gọi tư vấn | bảng `tu_van`, người là `nguoi_tu_van` | `tuVan` | |
| Người đó bên QLHC (`nguoi_dung.id`) | `nhan_vien.nguon_id` | `nguonId` | trống = tài khoản tạo trong XN (thử, nội bộ) |
| Dòng nhân sự QLHC gửi sang (view `giao_tiep.nhan_su_xn`) | `nguon_nhan_su_thu` khi thử | `dongNhanSu` | 8 cột, cùng hình dạng view |
| Đối chiếu nhân viên XN với QLHC | hàm `nhan_vien_dong_bo`, nhật ký `nhan_vien_dong_bo_log` | `dongBoNhanVien` | 0.5.0 |
| Vai cấp trong app XN (nhận mẫu, bác sĩ, quản trị) | bảng `vai_noi_bo` | `vaiNoiBo` | QLHC không cấp các vai này |
| Một lần bác sĩ gọi khách | bảng `tu_van_lan_goi` | `lanGoi` | kết quả `da_tu_van` / `khong_lien_lac` |

## 2. Bảng

**Danh mục**
- `dm_dich_vu` (ma_his, ten, nhom thuong_quy|tam_soat|cao_cap, don_gia, can_tu_van, hoat_dong)
- `dm_cau_hoi_suc_khoe` (thu_tu, noi_dung, kieu co_khong|chon_mot|chon_nhieu|nhap_chu, lua_chon, la_bat_buoc)
- `dm_dieu_khoan` (phien_ban, noi_dung): nội dung đồng ý xử lý dữ liệu, sửa là thêm phiên bản mới
- `cau_hinh_phu_thu` (20 / 14 / 6, 24 giờ): mỗi dòng không sửa, đổi tỷ lệ là thêm dòng mới

**Con người**
- `nhan_vien`, `nhan_vien_vai_tro` (một người nhiều vai trò)
- `khach_hang` (ho_ten, ngay_sinh, gioi_tinh, so_dien_thoai, so_cccd, dia_chi), `khach_hang_dong_y` (khách đồng ý điều khoản nào, lúc nào)

**Lịch đặt**
- `lich_dat`: mã lịch, khách, địa chỉ lấy mẫu, ngày và buổi hẹn, trạng thái, 3 người phụ trách (`nguoi_cham_soc`, `nguoi_lay_mau`, `nguoi_nhan_mau`), `ma_bn_his`, tiền, `la_khoa_dich_vu`, cách khách xác nhận
- `lich_dat_dich_vu`: dịch vụ khách chọn, NV chăm sóc dự kiến, người lấy mẫu chốt (chốt thì có `don_gia` = Giá DV và `gia_khach` lúc đó)
- `lich_dat_tra_loi`: câu trả lời sức khỏe (nhạy cảm)
- `lich_dat_log`: mọi bước ai làm lúc nào, kể cả mở khoá dịch vụ (có lý do)
- `xem_suc_khoe_log`: ai xem câu trả lời sức khỏe lúc nào

**Tiền, tư vấn, báo cáo**
- `thanh_toan` (loai thu|hoan, hinh_thuc qr|tien_mat, so_tien, trang_thai cho_xac_nhan|da_xac_nhan|huy, nguoi_thu, nguoi_xac_nhan)
- `tu_van` (nguoi_tu_van, la_goi_them, tien_goi_them, phan_hoi hai_long|chua_hai_long|khong_tuong_tac từ 0.5.0)
- `ky_bao_cao` (một dòng một tháng, khoá sổ), `ky_bao_cao_ct` (tiền hưởng từng lịch từng người, chụp lúc khoá sổ)

**Kết quả** (0.6.0, cầu nối đọc LIS ghi vào qua `ket_qua_nap`, chỉ khoá service gọi được):
- `nguoi_benh` (ma_bn_his, ho_ten, ngay_sinh, nam_sinh, gioi_tinh, so_cccd): một mã BN của HIS. Các mã cùng `so_cccd` (cột cmt của LIS) là một người.
- `nguoi_benh_sdt` (ma_bn_his, so_dien_thoai): cặp SĐT ↔ mã BN, chỉ lấy từ phiếu LIS có SĐT. Phiếu không SĐT chỉ lưu khi mã BN đã có cặp hoặc CCCD trùng mã đã có cặp.
- `phieu_ket_qua` (ma_bn_his, ma_phieu_lis, ngay_ket_qua, lay_mau_luc, duyet_luc, noi_chi_dinh, nguoi_duyet, da_ky): `da_ky` = được hiện cho khách. Tạm bỏ ký số (29/12) nên cầu nối đặt true khi phiếu đã duyệt trên LIS. `file_path` không còn dùng cho phiếu mới. `da_bao_luc` (0.6.2): lúc đã báo khách có kết quả mới; hàm hẹn giờ `ket_qua_bao_moi()` 10 phút một lần gửi `thong_bao` (cột `phieu_ket_qua_id`) cho tài khoản khách tìm qua `khach_theo_sdt(sdt)`.
- `phieu_ket_qua_ct` (nhom, ma_xn, ten_xn, ket_qua, don_vi, chi_so_binh_thuong, muc thap|cao|bat_thuong): từng chỉ số. LIS sửa kết quả thì nạp lại cùng `ma_phieu_lis`, chỉ số ghi đè.
- `dm_xn_nhay_cam` (tu_khoa): khớp mã, tên hoặc nhóm xét nghiệm thì không hiện.
- `may_tin_cay` (so_dien_thoai, ma_bam, tao_luc, dung_luc): máy đã nhập đúng OTP (0.6.1). Vào lại bằng SĐT + mã máy, 180 ngày không dùng thì hết hạn. Chỉ edge function đụng tới. (`otp_phien` của 0.6.0 đã bỏ.)
- `xem_ket_qua_log`: ai xem phiếu nào lúc nào.
Khách đọc chỉ qua `ket_qua_nguoi_ds()` (danh sách người theo SĐT của tài khoản, gom theo CCCD) và `ket_qua_mo(ma_bn_his, phieu_ids)` (danh sách phiếu + chi tiết phiếu chọn, tối đa 2).

**Đăng nhập nhân viên** (0.5.0, `docs/DANG_NHAP_NHAN_VIEN.md`): `nhan_vien` thêm `nguon_id`, `ten_khoa_phong`, `nguon_dang_lam`, `dong_bo_luc`; `dm_quyen_nguon` (quyền QLHC → vai XN); `vai_noi_bo` (vai cấp trong app theo người QLHC, có lịch sử); `nguon_nhan_su_thu` (đứng thay view QLHC khi thử, chỉ edge function đọc); `nhan_vien_dong_bo_log`.

**Bác sĩ gọi lại** (0.5.0, `docs/TU_VAN_GOI_LAI.md`): `tu_van` thêm `trang_thai` (cho_thanh_toan | cho_goi | da_tu_van | khong_lien_lac | huy), `hinh_thuc` (goi | nhan | video), `cau_hoi`, `la_khach_chon`, `nhan_luc`, `cho_tu_luc`, `bao_bac_si_luc`, `bao_qua_han_luc`, `ket_thuc_luc`; `thanh_toan.tu_van_id` (tiền gọi thêm bác sĩ); `tu_van_lan_goi` (mỗi lần gọi: kết quả, ghi chú); `xem_ho_so_log` (ai mở hồ sơ khách); `thong_bao.tu_van_id`; `lich_dat_log.hanh_dong` thêm goi_them_bac_si, huy_goi_them_bac_si. Cấu hình giờ hành chính trong `cau_hinh_he_thong`: gio_lam_sang, gio_lam_chieu (dạng HH:MM-HH:MM), lam_thu_7, lam_chu_nhat (1/0), tu_van_cho_toi_da_phut, tu_van_so_lan_goi.

**Hệ thống**: `thong_bao`, `thiet_bi` (nhận thông báo đẩy), `otp_ma` (chỉ lưu mã đã băm), `zalo_ma_truy_cap` (mã truy cập và mã làm mới Zalo OA, 0.7.0), `dang_nhap_log` (sai 5 lần khoá 15 phút), `loi_app`.

## 3. Trạng thái lịch đặt (thứ tự cứng)

```
cho_goi ─NV chăm sóc gọi, ghi dịch vụ dự kiến→ da_xac_nhan ─tổ trưởng chỉ định→ da_phan_viec
  ─người lấy mẫu bấm Nhận việc→ da_nhan_viec ─chốt dịch vụ, khách xác nhận, khoá→ da_chot_dv
  ─thu tiền (QR hoặc tiền mặt)→ da_thu_tien ─lấy mẫu→ da_lay_mau ─giao về lab→ da_giao_mau
  ─nhân viên nhận mẫu gõ mã BN→ da_nhan_mau
Từ cho_goi đến da_chot_dv (chưa thu tiền): → huy (có lý do). Đã thu tiền thì không hủy trên app.
```

## 4. Ai xem được gì (RLS)

| Bảng | Khách | Chăm sóc, tổ trưởng, nhận mẫu, kế toán, quản trị | Người lấy mẫu, bác sĩ |
|---|---|---|---|
| lich_dat, lich_dat_dich_vu, thanh_toan, tu_van | lịch của mình | tất cả | lịch được giao |
| lich_dat_tra_loi (sức khỏe) | của mình | chỉ qua `suc_khoe_xem()` khi là người chăm sóc/lấy mẫu được giao, có ghi nhật ký | như cột trái |
| khach_hang | của mình | tất cả | khách của lịch được giao |
| ky_bao_cao_ct | không | tổ trưởng, kế toán, quản trị | phần của mình |
| otp_ma, dang_nhap_log, zalo_ma_truy_cap | không | không | không (chỉ hàm máy chủ) |

Ghi dữ liệu: không bảng nghiệp vụ nào cho ghi thẳng. Mọi bước đi qua hàm SQL (tệp 0.2.0), hàm tự kiểm vai trò, trạng thái và ghi `lich_dat_log` trong cùng giao dịch.

## 5. Tính tiền (giữ đúng quy tắc đã duyệt)

- Từ 0.5.1: giá khách mỗi dịch vụ = Giá DV (HIS, không phải giá BHYT) × 1,2, làm tròn lên hàng nghìn (hàm `gia_khach`). Khách chỉ thấy giá này và tổng.
- `tien_xet_nghiem` = tổng Giá DV; `tien_phu_thu` = tổng giá khách − `tien_xet_nghiem` (gồm 20% và phần chênh làm tròn).
- Báo cáo: người thực hiện 14% Giá DV; bác sĩ hoặc bệnh viện 6% Giá DV; phần chênh làm tròn bệnh viện giữ.
- Chia nội bộ lúc khoá sổ tháng: 14% cho `nguoi_lay_mau`; 6% cho bác sĩ nếu khách bấm Hài lòng hoặc đã được gọi mà quá 24 giờ không phản hồi; bệnh viện giữ 6% nếu không gọi bác sĩ hoặc khách bấm Chưa hài lòng.
- Chỉ tính lịch đã giao mẫu về lab trong tháng. NV chăm sóc trước mắt chưa chia phụ thu.
