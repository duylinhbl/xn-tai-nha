-- 0.6.0 dữ liệu GIẢ để thử màn Kết quả khi chưa có cầu nối LIS. Mọi mã BN và số phiếu bắt đầu bằng THU-.
-- Tên bắt đầu bằng "thu_" để luôn nạp SAU 0.6.0_ket_qua_lis.sql, sắp theo kiểu nào cũng vậy.
-- SĐT 0900000001 = khách thử (Bản thử → Khách hàng). Một SĐT hai người: mẹ có 3 lần xét nghiệm, con có 1 lần.
-- Phiếu THU-P04 có HIV (nhạy cảm, không hiện). Phiếu THU-P05 chỉ có HIV nên ẩn cả phiếu. Phiếu THU-P06 không SĐT, mã lạ: bỏ qua.
select ket_qua_nap($j$[
 {"ma_bn_his":"THU-BN0001","ho_ten":"Nguyễn Thị Thử","ngay_sinh":"1985-03-15","gioi_tinh":"nu","so_dien_thoai":"0900000001",
  "ma_phieu_lis":"THU-P01","ngay_ket_qua":"2025-06-08","lay_mau_luc":"2025-06-08T07:10:00+07","duyet_luc":"2025-06-08T10:05:00+07",
  "noi_chi_dinh":"Khoa Khám bệnh","nguoi_duyet":"Nguyễn Văn Duyệt","da_duyet":true,"chi_so":[
   {"nhom":"Huyết học","ma_xn":"WBC","ten_xn":"Số lượng bạch cầu (WBC)","ket_qua":"7,2","don_vi":"G/L","chi_so_binh_thuong":"4 - 10"},
   {"nhom":"Huyết học","ma_xn":"HGB","ten_xn":"Huyết sắc tố (HGB)","ket_qua":"118","don_vi":"g/L","chi_so_binh_thuong":"120 - 160","muc":"thap"},
   {"nhom":"Sinh hóa","ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"7,4","don_vi":"mmol/L","chi_so_binh_thuong":"3,9 - 6,4","muc":"cao"},
   {"nhom":"Sinh hóa","ma_xn":"CHOL","ten_xn":"Cholesterol toàn phần","ket_qua":"6,1","don_vi":"mmol/L","chi_so_binh_thuong":"< 5,2","muc":"cao"},
   {"nhom":"Sinh hóa","ma_xn":"TG","ten_xn":"Triglycerid","ket_qua":"2,9","don_vi":"mmol/L","chi_so_binh_thuong":"0,46 - 1,88","muc":"cao"}]},
 {"ma_bn_his":"THU-BN0001","ho_ten":"Nguyễn Thị Thử","ngay_sinh":"1985-03-15","gioi_tinh":"nu","so_dien_thoai":"0900000001",
  "ma_phieu_lis":"THU-P02","ngay_ket_qua":"2026-06-12","lay_mau_luc":"2026-06-12T07:30:00+07","duyet_luc":"2026-06-12T09:40:00+07",
  "noi_chi_dinh":"Khoa Khám bệnh","nguoi_duyet":"Nguyễn Văn Duyệt","da_duyet":true,"chi_so":[
   {"nhom":"Huyết học","ma_xn":"WBC","ten_xn":"Số lượng bạch cầu (WBC)","ket_qua":"6,8","don_vi":"G/L","chi_so_binh_thuong":"4 - 10"},
   {"nhom":"Huyết học","ma_xn":"HGB","ten_xn":"Huyết sắc tố (HGB)","ket_qua":"124","don_vi":"g/L","chi_so_binh_thuong":"120 - 160"},
   {"nhom":"Sinh hóa","ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"6,6","don_vi":"mmol/L","chi_so_binh_thuong":"3,9 - 6,4","muc":"cao"},
   {"nhom":"Sinh hóa","ma_xn":"HBA1C","ten_xn":"HbA1c","ket_qua":"6,4","don_vi":"%","chi_so_binh_thuong":"4 - 6","muc":"cao"},
   {"nhom":"Sinh hóa","ma_xn":"CHOL","ten_xn":"Cholesterol toàn phần","ket_qua":"5,6","don_vi":"mmol/L","chi_so_binh_thuong":"< 5,2","muc":"cao"}]},
 {"ma_bn_his":"THU-BN0001","ho_ten":"Nguyễn Thị Thử","ngay_sinh":"1985-03-15","gioi_tinh":"nu","so_dien_thoai":"0900000001",
  "ma_phieu_lis":"THU-P03","ngay_ket_qua":"2026-12-26","lay_mau_luc":"2026-12-26T07:05:00+07","duyet_luc":"2026-12-26T10:20:00+07",
  "noi_chi_dinh":"Xét nghiệm tại nhà","nguoi_duyet":"Nguyễn Văn Duyệt","da_duyet":true,"chi_so":[
   {"nhom":"Huyết học","ma_xn":"WBC","ten_xn":"Số lượng bạch cầu (WBC)","ket_qua":"6,5","don_vi":"G/L","chi_so_binh_thuong":"4 - 10"},
   {"nhom":"Huyết học","ma_xn":"HGB","ten_xn":"Huyết sắc tố (HGB)","ket_qua":"131","don_vi":"g/L","chi_so_binh_thuong":"120 - 160"},
   {"nhom":"Sinh hóa","ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"5,8","don_vi":"mmol/L","chi_so_binh_thuong":"3,9 - 6,4"},
   {"nhom":"Sinh hóa","ma_xn":"HBA1C","ten_xn":"HbA1c","ket_qua":"5,9","don_vi":"%","chi_so_binh_thuong":"4 - 6"},
   {"nhom":"Sinh hóa","ma_xn":"CHOL","ten_xn":"Cholesterol toàn phần","ket_qua":"4,9","don_vi":"mmol/L","chi_so_binh_thuong":"< 5,2"},
   {"nhom":"Sinh hóa","ma_xn":"TG","ten_xn":"Triglycerid","ket_qua":"1,7","don_vi":"mmol/L","chi_so_binh_thuong":"0,46 - 1,88"}]},
 {"ma_bn_his":"THU-BN0002","ho_ten":"Trần Gia Bảo","ngay_sinh":"2016-09-02","gioi_tinh":"nam","so_dien_thoai":"0900000001",
  "ma_phieu_lis":"THU-P04","ngay_ket_qua":"2026-11-20","lay_mau_luc":"2026-11-20T08:00:00+07","duyet_luc":"2026-11-20T11:00:00+07",
  "noi_chi_dinh":"Khoa Nhi","nguoi_duyet":"Nguyễn Văn Duyệt","da_duyet":true,"chi_so":[
   {"nhom":"Huyết học","ma_xn":"WBC","ten_xn":"Số lượng bạch cầu (WBC)","ket_qua":"11,6","don_vi":"G/L","chi_so_binh_thuong":"4 - 10","muc":"cao"},
   {"nhom":"Miễn dịch","ma_xn":"CRP","ten_xn":"CRP","ket_qua":"12","don_vi":"mg/L","chi_so_binh_thuong":"< 5","muc":"cao"},
   {"nhom":"Miễn dịch","ma_xn":"HIVAB","ten_xn":"HIV Ab test nhanh","ket_qua":"Âm tính","chi_so_binh_thuong":"Âm tính"}]},
 {"ma_bn_his":"THU-BN0002","ho_ten":"Trần Gia Bảo","so_dien_thoai":"0900000001","ma_phieu_lis":"THU-P05","ngay_ket_qua":"2026-11-21","da_duyet":true,
  "chi_so":[{"nhom":"Miễn dịch","ma_xn":"HIVAB","ten_xn":"HIV Ab test nhanh","ket_qua":"Âm tính"}]},
 {"ma_bn_his":"THU-BN0009","ho_ten":"Người không có SĐT","ma_phieu_lis":"THU-P06","ngay_ket_qua":"2026-12-01","da_duyet":true,
  "chi_so":[{"ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"5,0"}]}
]$j$::jsonb);

-- HOÀN TÁC (xoá sạch dữ liệu thử kết quả)
-- delete from phieu_ket_qua where ma_phieu_lis like 'THU-%'; delete from nguoi_benh where ma_bn_his like 'THU-%';
