# Đăng nhập nhân viên bằng tài khoản Quản lý hành chính (bản 0.5.0)

Nhân viên bệnh viện vào app XN bằng đúng số điện thoại và mật khẩu của phần mềm Quản lý hành chính (QLHC). QLHC giữ danh sách nhân sự, mật khẩu và 4 vai XN (QLHC 2.10.0); app XN cấp thêm vai nhận mẫu, bác sĩ, quản trị. Khách hàng đăng nhập bằng SĐT + OTP, máy quen vào lại không cần OTP (0.6.1).

## 1. Luồng

```
Nhân viên gõ SĐT + mật khẩu trên app XN
  │ (1) trình duyệt gửi thẳng tới auth QLHC (api-hanhchinh), email = <SĐT>@bv.local như app QLHC
  ▼
QLHC trả phiên QLHC  ──(2) app XN gửi phiên đó (không gửi mật khẩu)──►  hàm dang-nhap-nhan-vien (máy chủ XN)
                                                                          │ (3) hỏi lại auth QLHC: phiên này của ai → auth_id
                                                                          │ (4) đọc giao_tiep.nhan_su_xn theo auth_id (tài khoản xn_dong_bo, chỉ đọc)
                                                                          │ (5) nhan_vien_dong_bo(): tạo/cập nhật nhân viên XN, bật/tắt vai
                                                                          ▼ (6) cấp phiên XN
App XN đặt phiên XN, (7) đăng xuất phiên QLHC vừa dùng (chỉ phiên đó, không đá người dùng khỏi QLHC ở máy khác)
```

Mỗi lần mở app, nhân viên lấy từ QLHC được kiểm lại qua hàm `nhan-vien-kiem-lai`: QLHC đã thu vai hoặc người đã nghỉ thì tắt nhân viên, thu hồi mọi phiên XN của người đó, app về màn đăng nhập kèm lý do. Quyền thật vẫn do CSDL XN quyết (`vai_tro_cua_toi()` đọc `nhan_vien_vai_tro`, chỉ khi `hoat_dong`), nên vai bị thu là hết tác dụng ngay ở lượt hỏi kế tiếp.

## 2. Vì sao chọn cách này

- **Mật khẩu chỉ một nơi giữ.** Máy chủ XN không nhận, không chép mã băm mật khẩu. Đổi, quên mật khẩu làm ở QLHC như hiện nay.
- **Hai máy chủ giữ khoá ký riêng.** Máy chủ XN không tin chữ ký phiên QLHC mà hỏi lại auth QLHC (`/auth/v1/user`), nên không phải dùng chung `JWT_SECRET` (dùng chung thì khoá quản trị bên này mở được bên kia).
- **Phiên XN là tài khoản riêng của XN** (`id` = `nguoi_dung_id` của QLHC, email `<id>@nv.xn.local`). Toàn bộ RLS, hàm SQL của XN chạy như cũ, không sửa.
- **Chỉ dùng phần Supabase mã nguồn mở** (auth, edge function, Postgres). Không cần SSO, OAuth hay dịch vụ ngoài.
- Cách khác đã cân nhắc: chép mã băm mật khẩu sang XN (lộ mật khẩu ra hai nơi, thiết kế 2.8.0 đã bỏ); dùng chung khoá ký JWT (rủi ro như trên); máy chủ XN nhận mật khẩu rồi hỏi QLHC (mật khẩu đi qua thêm một máy).

## 3. Ai được vào, vai gì

Vai của một nhân viên = **vai do QLHC cấp** (bảng `dm_quyen_nguon`) + **vai cấp trong app XN** (bảng `vai_noi_bo`):

| Nguồn | Vai | Ai cấp, ở đâu |
|---|---|---|
| QLHC `xn_to_truong` | `to_truong` | anh, chị Thảo tick ở màn Người dùng QLHC |
| QLHC `xn_tu_van` | `cham_soc` | như trên |
| QLHC `xn_lay_mau` | `lay_mau` | như trên |
| QLHC `xn_ke_toan` | `ke_toan` | như trên |
| app XN | `nhan_mau`, `bac_si`, `quan_tri` | quản trị XN, màn Quản trị → Nhân sự và vai trong app |

- **Được vào** khi QLHC báo còn làm (`dang_lam`) và có ít nhất một vai. Không có vai nào: "Tài khoản chưa được cấp vai trong app Xét nghiệm tại nhà".
- Mỗi lần đăng nhập / kiểm lại, `nhan_vien_vai_tro` được tính lại đúng bằng tập vai trên. Người nghỉ việc: tắt, hết vai; vai cấp trong app vẫn lưu, đi làm lại thì có lại.
- Vai cấp trong app gắn theo `nguoi_dung_id` QLHC, cấp được trước khi người đó đăng nhập lần đầu. Bỏ vai là đóng dòng (`ket_thuc_luc`, `nguoi_ket_thuc`), giữ lịch sử ai cấp, ai bỏ, lúc nào. Không bỏ được vai Quản trị của quản trị cuối cùng.
- Quản trị XN đầu tiên: `noi-qlhc.sh bat --quan-tri-sdt <SĐT>` gọi `vai_noi_bo_cap_quan_tri_dau()` lúc nối QLHC.
- Mọi lần đối chiếu ghi `nhan_vien_dong_bo_log`.

**View toàn viện:** QLHC 2.11.0 (lên máy chủ 19/12) đã trả mọi nhân viên, nên bác sĩ, nhận mẫu, quản trị XN hiện ra để cấp vai trong app.

## 4. Chạy thử ngay, nối QLHC sau bằng cấu hình

| Cấu hình | Chế độ thử (bây giờ) | Dùng thật (sau QLHC 2.8.0) |
|---|---|---|
| `cau_hinh_he_thong.nguon_nhan_su` | `thu` | `qlhc` |
| `cau_hinh_he_thong.nv_xac_thuc_url` | để trống = chính máy chủ XN | `https://api-hanhchinh.benhviencaosudautieng.vn` |
| `cau_hinh_he_thong.nv_xac_thuc_key` | để trống = khoá công khai XN | khoá công khai (anon) của QLHC |
| `/srv/xn/bi-mat-dong-bo.env` `XN_DONG_BO_MK` | không cần | mật khẩu `xn_dong_bo` (QLHC 2.10.0 đặt); functions tự ghép `postgres://xn_dong_bo:…@qlhc-db:5432/postgres` |
| Mạng docker `giao_tiep_xn` | không cần | chỉ Postgres QLHC (tên `qlhc-db`) và functions XN; `dung-xn.sh` tự gắn functions khi có mạng |
| `/srv/xn/bi-mat-functions.env` `NV_XAC_THUC_URL` | không cần | tuỳ chọn: địa chỉ auth QLHC gọi từ trong máy (để trống = dùng `nv_xac_thuc_url`) |

Không sửa mã app hay hàm máy chủ khi chuyển. Làm bằng `may-chu/xn/noi-qlhc.sh` (kiểm trước, chỉ đổi khi đủ điều kiện). Mã nằm ở `supabase/functions/_chung/nguon_nhan_su.ts`: nguồn `thu` đọc bảng `nguon_nhan_su_thu` (đúng 8 cột như view QLHC) và xác thực bằng auth của chính XN; nguồn `qlhc` đọc view `giao_tiep.nhan_su_xn` và xác thực bằng auth QLHC. Nguồn `thu` tự từ chối khi `che_do_thu` khác `1`.

**Nghề nghiệp (QLHC 2.11.0):** view thêm 2 cột cuối `nghe_nghiep_ma`, `ten_nghe_nghiep` (được trống). App đọc cả dòng nên chạy được với view 8 cột (2.10.0) lẫn 10 cột (2.11.0); thiếu cột hay trống thì nghề là trống. Màn Quản trị hiện nghề cạnh tên; nút "Cấp vai Bác sĩ" mặc định chỉ hiện người có nghề `bac_si`, có nút Bỏ lọc nghề, có nhắc khi cấp Bác sĩ cho người khác nghề. View chưa có cột nghề thì không lọc và ghi rõ trên màn. Chạy được cả khi view toàn viện hay chỉ người có vai XN.

**Tài khoản thử** (mật khẩu chung `XnThu@2026`, tệp `0.5.0_du_lieu_thu_nhan_vien.sql`; bảng thử có cả người chưa có vai, như view QLHC đã mở cho mọi nhân viên):

| SĐT | Người | Kết quả mong đợi |
|---|---|---|
| 0911000001 | Phạm Thu Hà, quyền Tư vấn | vào, vai Chăm sóc KH |
| 0911000002 | Võ Minh Tâm, Tổ trưởng + Lấy mẫu | vào, thấy việc giả của tổ trưởng |
| 0911000003 | Đỗ Thanh Bình, Lấy mẫu | vào |
| 0911000004 | Trịnh Thu Trang, Kế toán đối chiếu | vào |
| 0911000005 | BS Lâm Hoàng Nam, không quyền xn_*, vai Bác sĩ cấp trong app | vào, vai Bác sĩ |
| 0911000006 | Hồ Văn Nghỉ, đã nghỉ việc | từ chối: ngừng hoạt động |
| 0911000007 | Lê Thị Chưa, chưa có vai nào | từ chối: chưa được cấp vai (quản trị cấp vai trong app là vào được) |
| 0911000008 | Nguyễn Văn Mới, Lấy mẫu, chưa từng vào XN | vào, tự tạo nhân viên XN |
| 0911000009 | Quản trị thử, vai Quản trị cấp trong app | vào, thấy Quản trị → Nhân sự và vai |
| 0911000010 | Mai Quốc Huy, vai Nhận mẫu cấp trong app | vào, vai Nhận mẫu |

Nút "vào nhanh theo vai" (`dang-nhap-thu`) giữ nguyên cho chế độ thử.

## 5. Mã theo lớp

| Lớp | Tệp | Việc |
|---|---|---|
| Giao diện | `src/khung/giao_dien.js` | Ô "Nhân viên bệnh viện đăng nhập", form SĐT + mật khẩu, nhớ lần trước là nhân viên, kiểm lại vai khi mở app |
| Nghiệp vụ | `src/khung/nghiep_vu.js` | `emailNhanVien` (giống `emailTu` của QLHC), `mayChuXacThucNhanVien`, `dangNhapNhanVien`, `kiemLaiNhanVien`, câu báo lỗi |
| Dữ liệu | `src/khung/du_lieu.js`, `src/chung/may_chu.js` | `dangNhapNguonNhanVien` (kết nối tạm, không lưu phiên), `dangXuatNguonNhanVien` (scope local), `doiPhienNhanVien`, `kiemLaiNhanVien` |
| Máy chủ | `supabase/functions/dang-nhap-nhan-vien`, `nhan-vien-kiem-lai`, `nhan-su-ds`, `_chung/nguon_nhan_su.ts`, `_chung/nhan_vien.ts` | Xác thực lại, đọc nguồn, tạo tài khoản lần đầu, cấp phiên; danh sách nhân sự cho quản trị |
| Màn Quản trị | `src/quan_tri/*` | Nhân sự và vai trong app: tìm theo tên (gõ không dấu) hoặc SĐT, cấp/bỏ Nhận mẫu, Bác sĩ, Quản trị, xem lịch sử |
| CSDL | `supabase/sql/0.5.0_dang_nhap_nhan_vien.sql` | `nhan_vien.nguon_id`, `nguon_dang_lam`; `dm_quyen_nguon`, `vai_noi_bo`, `nguon_nhan_su_thu`, `nhan_vien_dong_bo_log`; hàm `nhan_vien_dong_bo`, `vai_noi_bo_luu`, `vai_noi_bo_ds`, `vai_noi_bo_cap_quan_tri_dau` |

Đồng bộ đêm 01:00 (thiết kế 2.8.0 mục 6.1) dùng lại đúng hàm `nhan_vien_dong_bo(dong, null, 'dong_bo_dem')`; chưa dựng trong bản này.

## 6. Kiểm thử

- `tests/nghiep_vu.test.js` mục 0.5.0: email khớp QLHC, mật khẩu chỉ tới QLHC, máy chủ XN chỉ nhận phiên, đăng xuất phiên QLHC chỉ phiên đó, sai mật khẩu, bị từ chối, kiểm lại vai.
- `tests/sql/dang_nhap_nhan_vien.sql`: 15 nhóm (tạo lần đầu, thêm/thu vai QLHC, cấp/bỏ vai trong app có hiệu lực ngay, cấp trước khi đăng nhập, nghỉ việc, mất dòng, đi làm lại, quản trị cuối cùng, nhật ký, quyền gọi hàm). Đúng khi báo `KIEM_XONG`.
- Trên máy chủ: `thu-vai-tro.py` thêm phần đăng nhập nhân viên bằng 8 tài khoản thử qua HTTPS.
