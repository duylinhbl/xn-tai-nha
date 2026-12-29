-- 0.6.1 dữ liệu GIẢ: gom theo CCCD và ẩn giang mai. Mã THU-, như 0.6.0. Nạp sau 0.6.1_may_quen_gom_cccd.sql.
-- Nguyễn Thị Thử (THU-BN0001) có CCCD 079185000001. Mã THU-BN0003 cùng CCCD, phiếu không SĐT: gom vào chị Thử (4 lần).
-- Phiếu THU-P07 có TPHA (giang mai): không hiện.
update nguoi_benh set so_cccd = '079185000001' where ma_bn_his = 'THU-BN0001';
select ket_qua_nap($j$[
 {"ma_bn_his":"THU-BN0003","ho_ten":"Nguyễn Thị Thử","ngay_sinh":"1985-03-15","gioi_tinh":"nu","so_cccd":"079 185 000 001",
  "ma_phieu_lis":"THU-P07","ngay_ket_qua":"2024-03-02","lay_mau_luc":"2024-03-02T07:20:00+07","noi_chi_dinh":"Khoa Khám bệnh","da_duyet":true,"chi_so":[
   {"nhom":"Sinh hóa","ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"8,1","don_vi":"mmol/L","chi_so_binh_thuong":"3,9 - 6,4","muc":"cao"},
   {"nhom":"Miễn dịch","ma_xn":"TPHA","ten_xn":"TPHA định tính","ket_qua":"Âm tính"}]}
]$j$::jsonb);
-- HOÀN TÁC: delete from phieu_ket_qua where ma_phieu_lis = 'THU-P07'; delete from nguoi_benh where ma_bn_his = 'THU-BN0003';
--           update nguoi_benh set so_cccd = null where ma_bn_his = 'THU-BN0001';
