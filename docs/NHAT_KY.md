# Nhật ký phiên bản — app Xét nghiệm tại nhà

Mới nhất ở trên. Số theo chính.phụ.vá (docs/QUY_UOC.md mục 7). Chưa có bản dùng thật; mọi bản 0.x chỉ chạy trên dữ liệu giả.

## 0.7.0 (30/12/2026)

**Thêm (anh Linh chốt 30/12: đăng ký bằng mã nhắn qua Zalo)**
- Gửi OTP qua Zalo OA (ZNS) dựng sẵn, chờ OA của bệnh viện. Khoá Zalo nạp bằng `nap-zalo.sh` trên máy chủ, không qua chat. Hướng dẫn và mẫu tin ZNS: `docs/ZALO_OA.md`.
- Máy chủ tự làm mới mã truy cập Zalo trước khi hết hạn 30 phút, mỗi lúc một lượt; mã hỏng giữa chừng thì làm mới và gửi lại một lần. Bảng `zalo_ma_truy_cap` (chỉ edge function đọc ghi).
- Zalo không gửi được: báo "Không gửi được mã qua Zalo".
- Gửi thử chỉ tới quản trị viên OA (`ZALO_ZNS_CHE_DO=development`); edge function `zalo-thu` (chỉ khoá service_role) gửi một mã thử để kiểm khoá vừa nạp.

**Đổi**
- Mất mạng hoặc máy chủ không trả lời: app báo "Không kết nối được máy chủ" thay cho câu kỹ thuật "TypeError: Failed to fetch". Nhật ký lỗi vẫn ghi câu gốc.

**Chưa đổi**
- Vẫn kênh giả, chế độ thử, khoá IP phần khách. Bật Zalo khi OA gửi thử đạt (`docs/ZALO_OA.md` mục 5).

## 0.6.3 (30/12/2026)

**Đổi (anh Linh yêu cầu 30/12)**
- Viết đủ "Bệnh viện", không viết tắt "BV", "BVĐK": đầu phiếu PDF "BỆNH VIỆN ĐA KHOA CAO SU DẦU TIẾNG", tên app trên thanh đầu, tiêu đề trang, tên cài đặt (manifest), README.
- Chỉ đổi giao diện, không có tệp SQL, không đổi máy chủ.

## 0.6.2 (30/12/2026)

**Đổi (anh Linh yêu cầu 30/12)**
- PDF kết quả dựng lại theo mẫu phiếu bệnh viện: logo, "CÔNG TY TNHH MTV CAO SU DẦU TIẾNG / BV ĐA KHOA CAO SU DẦU TIẾNG", địa chỉ, điện thoại; mã vạch Code 128 của số phiếu LIS góc phải; tiêu đề PHIẾU KẾT QUẢ XÉT NGHIỆM; thông tin người bệnh hai cột (tên in hoa); bảng kẻ ô Tên xét nghiệm, Kết quả, Đơn vị, Chỉ số bình thường, chia nhóm; chỉ số ngoài ngưỡng in đậm đỏ có ↑↓; giờ lấy mẫu, giờ duyệt; ngày và NGƯỜI DUYỆT KẾT QUẢ bên phải; logo mờ giữa trang; số trang. Phiếu dài sang trang thì lặp đầu bảng.
- Phông PDF đổi sang Liberation Serif (cùng khổ Times New Roman của phiếu bệnh viện), bỏ Be Vietnam Pro trong `vendor/`.
- Câu chữ: bỏ dòng gợi ý và chữ thừa (màn trống "Không có", bỏ "(không bắt buộc)", bỏ dòng "Tài khoản Quản lý hành chính" ở đăng nhập nhân viên, "Bệnh viện đa khoa Cao su Dầu Tiếng"); câu báo lỗi của máy chủ và edge function viết ngắn, bỏ "anh/chị", "đề nghị", "vui lòng".

**Thêm**
- Báo khách có kết quả mới: 10 phút một lần máy chủ quét phiếu mới được hiện, gửi vào Thông báo của tài khoản khách có SĐT gắn với mã BN (kể cả mã cùng CCCD). Chỉ báo phiếu có kết quả trong 7 ngày; phiếu cũ của mã mới gắn SĐT chỉ đánh dấu. Bấm thông báo mở thẻ Kết quả.
- Khách chưa khai hồ sơ có thêm thẻ Thông báo.

**CSDL**: `0.6.2_cau_chu_ngan.sql` (thay câu báo lỗi trong 15 hàm, không đổi nghiệp vụ), `0.6.2_bao_ket_qua_moi.sql` (`phieu_ket_qua.da_bao_luc`, `thong_bao.phieu_ket_qua_id`, hàm `khach_theo_sdt`, `ket_qua_bao_moi`, hẹn giờ pg_cron `xn_ket_qua_bao_moi`, viết lại `thong_bao_ds`). Bài kiểm `ket_qua_lis.sql` thêm nhóm 10; `tu_van_goi_lai.sql` theo câu mới.
**Edge function**: chỉ đổi câu báo lỗi (`_chung/may_chu.ts`, `_chung/nhan_vien.ts`, `otp-gui`, `otp-xac-nhan`, `dang-nhap-khach`, `dang-nhap-nhan-vien`, `nhan-su-ds`).
**Thứ tự đưa lên**: SQL → edge function → giao diện. Quay lại: mục HOÀN TÁC trong 2 tệp SQL 0.6.2 (hoặc bản lưu `/srv/xn/.cu/`), edge function và giao diện 0.6.1.

## 0.6.1 (29/12/2026)

**Đổi (anh Linh chốt 29/12)**
- Khách chỉ đăng nhập bằng SĐT + mã OTP. Bỏ đăng nhập bằng SĐT/mã lịch + ngày sinh (dễ trùng người).
- Máy quen: nhập đúng OTP thì máy được nhớ. Đăng xuất rồi vào lại trên máy đó chỉ cần gõ SĐT, không hỏi mã. Đổi máy mới thì nhận mã lại. Máy 180 ngày không dùng thì phải nhận mã lại.
- Xem kết quả không đòi mã lần nữa (bỏ bước Xác nhận số điện thoại ở thẻ Kết quả của 0.6.0).
- CCCD trên phiếu LIS chỉ để gom: các mã BN cùng CCCD là một người, hiện chung dưới SĐT. Phiếu không SĐT mà CCCD trùng mã BN đã có SĐT thì vẫn lưu; không khớp gì thì bỏ qua.
- Ẩn thêm giang mai (giang mai, Syphilis, TPHA, RPR, VDRL, Treponema), cùng HIV.
- Màn đăng nhập khách: một ô Số điện thoại, nút Tiếp tục.

**Sửa lỗi**
- Màn so sánh 2 lần: dấu ▲▼ nằm cùng dòng với kết quả.

**CSDL**: `0.6.1_may_quen_gom_cccd.sql` (bảng `may_tin_cay`; bỏ `otp_phien`; `nguoi_benh.so_cccd`; hàm `cccd_chuan`, `ket_qua_ma_bn_cua_sdt`; viết lại `ket_qua_sdt_cua_toi`, `ket_qua_nguoi_ds`, `ket_qua_mo`, `ket_qua_nap` nhận thêm `so_cccd`), dữ liệu giả `0.6.1_thu_may_quen_gom_cccd.sql` (mã THU-BN0003 cùng CCCD chị Thử, có TPHA). Bài kiểm `tests/sql/ket_qua_lis.sql` sửa theo 0.6.1.
**Edge function**: `otp-xac-nhan` cấp mã máy; `dang-nhap-khach` đổi thành vào lại bằng SĐT + mã máy; `dang-nhap-thu` bỏ ghi phiên OTP.
**Thứ tự đưa lên**: SQL → edge function → giao diện. Quay lại: mục HOÀN TÁC trong 2 tệp SQL 0.6.1, edge function và giao diện 0.6.0.

## 0.6.0 (29/12/2026)

**Thêm**
- Thẻ Kết quả cho khách: xem kết quả xét nghiệm lấy từ LIS (anh Linh chốt 29/12). Dữ liệu đi một chiều HIS → LIS → cầu nối → app; app chỉ đọc, không có chỗ nhập hay sửa.
- Đăng nhập SĐT + mã xác nhận (giữ cơ chế OTP cũ). Chỉ phiên mở bằng mã mới xem được kết quả; phiên đăng nhập bằng ngày sinh phải xác nhận mã ở thẻ Kết quả.
- Một SĐT gắn nhiều mã BN: hiện danh sách họ tên và năm sinh, khách chọn người. Một người thì vào thẳng phiếu.
- Mặc định hiện phiếu gần nhất. Nút Lần trước, So sánh lần trước, Các lần (lọc từ ngày đến ngày, chọn 2 lần để so sánh). So sánh khớp theo mã xét nghiệm, ghi tăng/giảm.
- Tải PDF: app tự dựng phiếu từ số liệu (không in từ LIS), phông Be Vietnam Pro, thư viện jsPDF tự host trong `vendor/`, chỉ tải khi bấm.
- Xét nghiệm nhạy cảm (danh mục `dm_xn_nhay_cam`, bước đầu: HIV) không hiện, không vào PDF; phiếu chỉ còn xét nghiệm nhạy cảm thì ẩn cả phiếu.
- Mỗi lần khách mở phiếu ghi `xem_ket_qua_log`.
- Phím Quay lại về đúng màn con trước đó (trước đây về thẳng đầu thẻ). Áp dụng cho mọi thẻ.

**Đổi**
- Khách chưa khai hồ sơ (người khám tại viện chỉ xem kết quả): thẻ Kết quả và Hồ sơ. Khách có hồ sơ: thêm thẻ Kết quả.
- Màn đăng nhập khách: "Đăng ký mới" đổi thành "Mã xác nhận", "Đã đăng ký" đổi thành "Ngày sinh".

**CSDL**: `0.6.0_ket_qua_lis.sql` (bảng `nguoi_benh`, `nguoi_benh_sdt`, `phieu_ket_qua_ct`, `dm_xn_nhay_cam`, `otp_phien`, `xem_ket_qua_log`; `phieu_ket_qua` thêm `ma_phieu_lis`, `lay_mau_luc`, `duyet_luc`, `noi_chi_dinh`, `nguoi_duyet`, `cap_nhat_luc`, `file_path` cho trống; hàm `ket_qua_nguoi_ds`, `ket_qua_mo`, `ket_qua_nap` cho cầu nối). Dữ liệu giả `0.6.0_thu_ket_qua_lis.sql` (SĐT khách thử 0900000001, mã THU-). Bài kiểm `tests/sql/ket_qua_lis.sql`.
**Edge function**: `otp-xac-nhan`, `dang-nhap-thu`, `_chung/may_chu.ts` ghi phiên OTP vào `otp_phien`.
**Thứ tự đưa lên**: SQL → edge function → giao diện. Quay lại: chạy mục HOÀN TÁC trong 2 tệp SQL, đưa lại edge function và giao diện 0.5.2.

## 0.5.2 (21/12/2026)

**Thêm**
- Quản trị: nút "Nạp từ HIS" ở bảng giá. Chọn tệp xuất danh mục dịch vụ của HIS (.xlsx hoặc .txt tab), app so theo mã HIS, xem trước dòng đổi giá, mã không có trong tệp, mã HIS ngừng dùng, rồi cập nhật. Giá DV = cột GIAVIENPHI (anh Linh chốt 21/12). Chỉ đổi giá mã đã có trong app, không thêm, không xoá dịch vụ.
- Nhật ký giá: mọi lần đổi Giá DV (nạp tệp hoặc sửa tay) ghi vào `dm_dich_vu_gia_log`; Quản trị xem 30 lần gần nhất.
- Đọc .xlsx không cần thư viện ngoài (`src/chung/doc_bang.js`).
- Danh mục thật từ HIS (tệp xuất 21/12, Giá DV = GIAVIENPHI): thay 31 mã giả GIA-… bằng mã HIS (sửa tại chỗ, giữ id, lịch cũ không gãy, giá đã chốt giữ nguyên), thêm 7: Nhóm máu Rh(D), Sàng lọc trước sinh XN_62, NIPT 3/4/7/26/TWINS. Tổng 38. Chọn tạm, anh chưa chốt: CRP, AFP, CEA, PSA mã test nhanh; HBV XNLK_13; HCV XNLK_15; NIPT không lấy bản "+". Kế toán chỉnh giá sau khi họp soát xét.

**CSDL**: `0.5.2_nap_gia_his.sql` (bảng `dm_dich_vu_gia_log`, trigger `dm_dich_vu_ghi_gia`, hàm `dm_dich_vu_nap_gia`), `0.5.2_thay_gia_that.sql` (danh mục thật). Bài kiểm mới `tests/sql/nap_gia_his.sql`. Nạp máy chủ trước rồi mới đưa giao diện 0.5.2 lên.

## 0.5.1 (21/12/2026)

**Đổi**
- Giá khách thấy và chọn = Giá DV của HIS × 1,2, làm tròn lên hàng nghìn (anh Linh chốt 21/12). Màn khách, màn chốt dịch vụ, khung ký chỉ còn giá từng xét nghiệm và tổng, bỏ dòng phí lấy mẫu riêng.
- Bên trong vẫn tách tiền xét nghiệm (Giá DV, đối chiếu HIS) và phụ thu. Phần chênh do làm tròn nằm trong phụ thu, bệnh viện giữ; 14% và 6% vẫn tính trên Giá DV.
- Quản trị: bảng giá có cột Giá DV và Giá khách.
- Phí gọi thêm bác sĩ = 6% Giá DV làm tròn lên nghìn (anh chốt 21/12). Bác sĩ được đúng 6% Giá DV, phần chênh bệnh viện giữ.
- Giá trong app vẫn là giá giả (mã GIA-…), chưa nạp từ HIS.
- Bài kiểm `dang_nhap_nhan_vien` nhóm 12 tự tạo "Quản trị thử" trong giao dịch tự hoàn tác, chạy được cả khi đã nối QLHC (vai thử đã đóng).

**CSDL**: `0.5.1_gia_gom_phu_thu.sql` (hàm `gia_khach`, `gia_khach_hien_tai`, cột tính `gia` cho dm_dich_vu; `lich_dat_dich_vu.gia_khach`; viết lại `tinh_tien_lich`, `danh_muc_mo`, `lich_dat_mo`, `tu_van_yeu_cau`, `bao_cao_tinh`). Nạp lên máy chủ trước rồi mới đưa giao diện 0.5.1 lên GitHub.

## 0.5.0 (19/12/2026)

**Thêm**
- Nhân viên bệnh viện đăng nhập bằng số điện thoại và mật khẩu của phần mềm Quản lý hành chính (ô "Nhân viên bệnh viện đăng nhập"). Mật khẩu chỉ gửi tới máy chủ Quản lý hành chính; máy chủ XN nhận phiên, hỏi lại máy chủ đó rồi cấp phiên XN. Khớp QLHC 2.10.0 (view `giao_tiep.nhan_su_xn`, tài khoản `xn_dong_bo`). Thiết kế: `docs/DANG_NHAP_NHAN_VIEN.md`.
- Vai = vai QLHC cấp (Tổ trưởng, Tư vấn → Chăm sóc KH, Lấy mẫu, Kế toán đối chiếu) + vai cấp trong app (Nhận mẫu, Bác sĩ, Quản trị). Không có vai nào thì báo chưa được cấp vai.
- Màn Quản trị → Nhân sự và vai trong app: tìm người theo tên (gõ không dấu) hoặc SĐT, cấp/bỏ Nhận mẫu, Bác sĩ, Quản trị, xem lịch sử ai cấp, ai bỏ, lúc nào.
- Mỗi lần mở app, nhân viên lấy từ QLHC được kiểm lại: bị thu vai hoặc đã nghỉ thì đăng xuất ngay, báo lý do. App nhớ lần trước là nhân viên.
- Bác sĩ gọi lại tư vấn, theo thiết kế 04/12 và điểm chốt 19/12: chỉ nhờ khi đã có kết quả; khách chọn bác sĩ hoặc "bác sĩ nào cũng được", chọn gọi điện, nhắn tin hay video, viết câu hỏi; bác sĩ thấy ca của mình và ca chung (Nhận ca), mở hồ sơ khách của ca, bấm Gọi bằng điện thoại của máy, ghi kết quả. Chỉ trong giờ hành chính (T2 đến T6, thứ 7 và chủ nhật có công tắc, mặc định tắt). Gọi 3 lần không được thì đóng ca, báo khách giờ các lần gọi. Ca chờ quá 120 phút trong giờ báo tổ trưởng. Khách đánh giá trong 24 giờ, quá hạn ghi không tương tác. Gọi thêm bác sĩ khác: khách chuyển khoản, Kế toán xác nhận xong mới chuyển cho bác sĩ. Chia 6% đúng bảng trong `docs/TU_VAN_GOI_LAI.md`.
- Đọc thêm 2 cột nghề nghiệp của QLHC 2.11.0 (chịu được khi view chưa có). Màn cấp vai: nghề hiện cạnh tên; Cấp vai Bác sĩ mặc định lọc người có nghề bác sĩ, có nút bỏ lọc.
- Ô ngày sinh (đăng nhập khách, khai hồ sơ): bàn phím số trên điện thoại không có dấu "/", nên khách gõ liền 8 số (15031985), app tự chèn dấu khi gõ; vẫn nhận gõ có dấu / - . Ô chỉ có placeholder ddmmyyyy; sai báo "Ngày sinh không hợp lệ".
- Câu chữ 21/12: rút gọn toàn app theo kiểu phần mềm hành chính (thông báo "Đã lưu", bỏ dòng chú thích dưới ô và câu mô tả dài, màn trống "Không có", lỗi nhập liệu ngắn). Không đổi nghiệp vụ.
- Sửa 21/12 (`0.5.0_sua_quan_tri_dau.sql`): cấp quản trị XN đầu tiên bỏ qua tài khoản thử (trên máy chủ 19/12, "Quản trị thử" làm anh Linh không được cấp). Đã nối QLHC thì đóng vai cấp trong app của tài khoản thử, không nạp lại dữ liệu thử nhân viên.
- Vẫn chạy trên dữ liệu giả: "QLHC giả" là 10 tài khoản thử (SĐT 0911000001–0911000010, mật khẩu XnThu@2026). Nối QLHC thật bằng `may-chu/xn/noi-qlhc.sh`, sau khi QLHC làm xong `may-chu/xn/viec-qlhc-truoc-dang-nhap-xn.md`.

**CSDL**: `0.5.0_dang_nhap_nhan_vien.sql` (nhan_vien.nguon_id, nguon_dang_lam; dm_quyen_nguon, vai_noi_bo, nguon_nhan_su_thu, nhan_vien_dong_bo_log; hàm nhan_vien_dong_bo, vai_noi_bo_luu, vai_noi_bo_ds, vai_noi_bo_cap_quan_tri_dau; cấu hình nguon_nhan_su, nv_xac_thuc_url, nv_xac_thuc_key), `0.5.0_du_lieu_thu_nhan_vien.sql` (dữ liệu giả), `0.5.0_tu_van_goi_lai.sql` (tu_van thêm trạng thái, hình thức, câu hỏi và các mốc giờ; thanh_toan.tu_van_id; tu_van_lan_goi, xem_ho_so_log, thong_bao.tu_van_id; hàm giờ hành chính, các hàm tư vấn, tu_van_dinh_ky hẹn giờ pg_cron; viết lại thanh_toan_xac_nhan, thanh_toan_ds, lich_dat_mo, bao_cao_tinh; cấu hình tu_van_cho_toi_da_phut, tu_van_so_lan_goi, gio_lam_sang, gio_lam_chieu, lam_thu_7, lam_chu_nhat). Edge function mới: `dang-nhap-nhan-vien`, `nhan-vien-kiem-lai`, `nhan-su-ds`.
**Kiểm thử**: `tools/kiemtra.sh`: kiểm lớp 85/0, nghiệp vụ 125/0. Trên Postgres giả lập: `tests/sql/dang_nhap_nhan_vien.sql` (15 nhóm), `tests/sql/tu_van_goi_lai.sql` (10 nhóm), `tests/sql/luong_lich_dat.sql` đều KIEM_XONG; mục HOÀN TÁC của tệp đăng nhập chạy được, của tệp tư vấn chưa chạy thử. Hàm máy chủ kiểm kiểu bằng deno; đọc view thử qua tài khoản chỉ đọc đạt. Chưa chạy trên máy chủ VNETWORK, chưa xem trên trình duyệt thật.
**Quay lại**: tắt 3 edge function mới, chạy mục HOÀN TÁC của ba tệp SQL 0.5.0 (tu_van_goi_lai, dữ liệu thử, rồi dang_nhap), giao diện về commit 0.4.1.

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
