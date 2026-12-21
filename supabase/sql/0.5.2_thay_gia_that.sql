-- 0.5.2 (21/12/2026): thay 31 giá giả (mã GIA-…) bằng mã và Giá DV thật của HIS, thêm 7 xét nghiệm của danh mục tại nhà.
-- Nguồn: tệp HIS xuất 21/12 (xetnghiem.xlsx), Giá DV = cột GIAVIENPHI (anh Linh chốt 21/12). Kế toán sẽ chỉnh giá sau khi họp soát xét.
-- Chọn tạm (anh chưa chốt, đổi được ở Quản trị): CRP, AFP, CEA, PSA = mã test nhanh; HBV tải lượng XNLK_13; HCV tải lượng XNLK_15;
-- sàng lọc trước sinh XN_62; NIPT chỉ bản thường, không lấy bản "+".
-- Sửa tại chỗ dòng cũ (giữ id) nên lịch đặt thử đang trỏ dịch vụ không gãy; giá đã chốt của lịch cũ giữ nguyên.
-- Chạy sau 0.5.2_nap_gia_his.sql (nhật ký giá ghi nguồn "HIS"). Chạy lại được. Không đụng vai, nhân viên, lịch.

do $$
declare v_doi int; v_them int;
begin
  perform set_config('xn.nguon_gia', 'nap_his', true);
  perform set_config('xn.ten_tep', 'xetnghiem.xlsx (HIS 21/12/2026)', true);
  update dm_dich_vu d set ma_his = x.ma, ten = x.ten, don_gia = x.gia, sua_luc = now()
    from (values
  ('GIA-CTM', 'XN_0042', 'Tổng phân tích tế bào máu (công thức máu)', 56550),
  ('GIA-MLANG', 'XN_0032', 'Máu lắng', 32240),
  ('GIA-ABO', 'XN_0013', 'Nhóm máu ABO', 54730),
  ('GIA-PT', 'XN_0038', 'PT (thời gian prothrombin)', 85500),
  ('GIA-APTT', 'XN_0039', 'APTT', 56550),
  ('GIA-GLU', 'XN_0008', 'Glucose', 29120),
  ('GIA-HBA1C', 'XN_0009', 'HbA1c', 131625),
  ('GIA-URE', 'XN_0012', 'Urê', 29120),
  ('GIA-CRE', 'XN_0007', 'Creatinin', 29120),
  ('GIA-AST', 'XN_0022', 'AST (GOT)', 29120),
  ('GIA-ALT', 'XN_0020', 'ALT (GPT)', 29120),
  ('GIA-GGT', 'XN_0023', 'GGT', 26000),
  ('GIA-AU', 'XN_0004', 'Acid uric', 29120),
  ('GIA-CHOL', 'XN_0006', 'Cholesterol toàn phần', 36400),
  ('GIA-TG', 'XN_0011', 'Triglycerid', 36400),
  ('GIA-HDL', 'XN_0058', 'HDL-C', 35490),
  ('GIA-DGD', 'XN_0003', 'Điện giải đồ (Na, K, Cl)', 39260),
  ('GIA-CRP', 'XN_0060', 'CRP (test nhanh)', 106250),
  ('GIA-NT', 'XN_0041', 'Tổng phân tích nước tiểu', 37180),
  ('GIA-HBSAG', 'XN_0027', 'HBsAg (test nhanh)', 73250),
  ('GIA-HCV', 'XN_0028', 'HCV Ab (test nhanh)', 73250),
  ('GIA-HP', 'XN_81', 'H. pylori Ab (test nhanh)', 71875),
  ('GIA-AFP', 'XN_123', 'AFP (test nhanh)', 112500),
  ('GIA-CEA', 'XN_122', 'CEA (test nhanh)', 106000),
  ('GIA-PSA', 'XN_121', 'PSA (test nhanh, nam)', 112625),
  ('GIA-TSH', 'XNLK_26', 'TSH', 125000),
  ('GIA-FT3', 'XNLK_24', 'Free T3', 125000),
  ('GIA-FT4', 'XNLK_25', 'Free T4', 125000),
  ('GIA-HBVPCR', 'XNLK_13', 'HBV tải lượng (Real-time PCR)', 400000),
  ('GIA-HCVPCR', 'XNLK_15', 'HCV tải lượng (Real-time PCR)', 600000),
  ('GIA-NIPTPRO', 'XNLK_09', 'NIPT Pro', 5980000)) as x(cu, ma, ten, gia)
   where d.ma_his = x.cu and not exists (select 1 from dm_dich_vu y where y.ma_his = x.ma);
  get diagnostics v_doi = row_count;
  insert into dm_dich_vu (ma_his, ten, nhom, don_gia, can_tu_van) values
  ('XN_0014', 'Nhóm máu Rh(D)', 'thuong_quy', 43550, false),
  ('XN_62', 'Sàng lọc trước sinh', 'cao_cap', 529000, true),
  ('XNLK_02', 'NIPT 3', 'cao_cap', 1500000, true),
  ('XNLK_03', 'NIPT 4', 'cao_cap', 1950000, true),
  ('XNLK_05', 'NIPT 7', 'cao_cap', 2470000, true),
  ('XNLK_07', 'NIPT 26', 'cao_cap', 3575000, true),
  ('XNLK_11', 'NIPT TWINS', 'cao_cap', 3640000, true)
  on conflict (ma_his) do nothing;
  get diagnostics v_them = row_count;
  raise notice 'Giá HIS: đổi % dòng giả, thêm % dòng', v_doi, v_them;
  perform set_config('xn.nguon_gia', '', true);
  perform set_config('xn.ten_tep', '', true);
end $$;

-- HOÀN TÁC: khôi phục bản CSDL lưu trước khi chạy (dung-xn.sh bước 0b). Không có lệnh đảo ngược riêng.
