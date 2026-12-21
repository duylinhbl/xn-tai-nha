-- Kiểm luồng lịch đặt từ đăng ký đến báo cáo, chạy trong một giao dịch rồi tự hoàn tác bằng RAISE ở cuối.
-- Kết quả mong đợi: lỗi 'KIEM_XONG ...' (nghĩa là mọi bước qua). Lỗi khác = hỏng.
-- Dùng SĐT 0909999991 để không đụng khách thử 0900000001 của 0.2.2.
do $$
declare
  v_kh uuid := gen_random_uuid(); v_cs uuid := gen_random_uuid(); v_tt uuid := gen_random_uuid();
  v_lm uuid := gen_random_uuid(); v_lm2 uuid := gen_random_uuid(); v_nm uuid := gen_random_uuid();
  v_kt uuid := gen_random_uuid(); v_bs uuid := gen_random_uuid();
  v_lich jsonb; v_id uuid; v_tien jsonb; v_tv jsonb; v_bc jsonb; v_sk jsonb; v_tt_id uuid; v_loi text; v_dv bigint[];
  v_ct int; v_dk bigint;
begin
  -- tài khoản giả
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
  select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u::text || '@thu.local',
         case when u = v_kh then '{"so_dien_thoai":"0909999991"}'::jsonb else '{}'::jsonb end
  from unnest(array[v_kh, v_cs, v_tt, v_lm, v_lm2, v_nm, v_kt, v_bs]) u;
  insert into nhan_vien (id, ho_ten) values (v_cs,'CS Giả'),(v_tt,'TT Giả'),(v_lm,'LM Giả'),(v_lm2,'LM2 Giả'),(v_nm,'NM Giả'),(v_kt,'KT Giả'),(v_bs,'BS Giả');
  insert into nhan_vien_vai_tro values (v_cs,'cham_soc'),(v_tt,'to_truong'),(v_tt,'lay_mau'),(v_lm,'lay_mau'),(v_lm2,'lay_mau'),(v_nm,'nhan_mau'),(v_kt,'ke_toan'),(v_bs,'bac_si');
  select max(id) into v_dk from dm_dieu_khoan;
  select array_agg(id) into v_dv from dm_dich_vu where ma_his in ('XN_0042','XN_0008');
  if coalesce(array_length(v_dv,1),0) <> 2 then raise exception 'Danh mục thử không khớp: %', v_dv; end if;

  -- 1. khách khai hồ sơ + đăng ký
  perform set_config('request.jwt.claims', json_build_object('sub', v_kh, 'role','authenticated')::text, true);
  perform khach_hang_luu('Khách Giả', '1980-05-01', 'nu', '079180000001', '1 Đường Thử', v_dk);
  begin perform lich_dat_dang_ky('1 Đường Thử', current_date + 1, 'sang', null, '[]', v_dv); v_loi := null;
  exception when others then v_loi := sqlerrm; end;
  if coalesce(v_loi,'') not like 'Chưa trả lời câu hỏi%' then raise exception 'Thiếu chặn câu hỏi bắt buộc: %', v_loi; end if;
  v_lich := lich_dat_dang_ky('1 Đường Thử', current_date + 1, 'sang', 'gọi trước 30p',
    (select jsonb_agg(jsonb_build_object('cau_hoi_id', id, 'tra_loi', case kieu when 'co_khong' then '"khong"'::jsonb when 'chon_nhieu' then '["khong_co"]'::jsonb else '"kham_dinh_ky"'::jsonb end))
       from dm_cau_hoi_suc_khoe where la_bat_buoc), v_dv);
  v_id := (v_lich->>'id')::uuid;
  if (v_lich->>'ma_lich') !~ '^XN\d{4}-\d{5}$' then raise exception 'Mã lịch sai: %', v_lich; end if;
  if (select count(*) from thong_bao where lich_dat_id = v_id and nguoi_nhan = v_cs) <> 1 then raise exception 'Chưa báo chăm sóc'; end if;

  -- 2. người lấy mẫu chưa được giao không xem được sức khỏe
  perform set_config('request.jwt.claims', json_build_object('sub', v_lm)::text, true);
  begin perform suc_khoe_xem(v_id); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception 'Lộ câu trả lời sức khỏe cho người không được giao'; end if;

  -- 3. chăm sóc xem sức khỏe (ghi nhật ký) rồi xác nhận
  perform set_config('request.jwt.claims', json_build_object('sub', v_cs)::text, true);
  v_sk := suc_khoe_xem(v_id);
  if jsonb_array_length(v_sk) = 0 or (select count(*) from xem_suc_khoe_log where lich_dat_id = v_id and nguoi_xem = v_cs) <> 1 then raise exception 'Xem sức khỏe không ghi nhật ký'; end if;
  perform lich_dat_xac_nhan(v_id, v_dv, 'Khách nhịn ăn được');

  -- 4. sai vai trò bị chặn; tổ trưởng phân việc
  begin perform lich_dat_phan_viec(v_id, v_lm); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception 'Chăm sóc phân việc được (sai)'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_tt)::text, true);
  begin perform lich_dat_phan_viec(v_id, v_kt); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception 'Giao cho người không lấy mẫu được (sai)'; end if;
  perform lich_dat_phan_viec(v_id, v_lm2);
  perform lich_dat_phan_viec(v_id, v_lm);   -- đổi người trước khi nhận

  -- 5. người lấy mẫu nhận việc, chốt DV; thu tiền trước khi khách xác nhận bị chặn
  perform set_config('request.jwt.claims', json_build_object('sub', v_lm2)::text, true);
  begin perform lich_dat_nhan_viec(v_id); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception 'Người không được giao nhận việc được'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_lm)::text, true);
  perform lich_dat_nhan_viec(v_id);
  v_tien := lich_dat_chot_dv(v_id, v_dv);
  -- (0.5.2, giá HIS) giá khách = Giá DV × 1,2 làm tròn lên nghìn: CTM 56.550 → 68.000, Glucose 29.120 → 35.000; tổng 103.000
  if (v_tien->>'tien_xet_nghiem')::numeric <> 85670 or (v_tien->>'tien_phu_thu')::numeric <> 17330 or (v_tien->>'tong_tien')::numeric <> 103000 then
    raise exception 'Tính tiền sai: %', v_tien; end if;
  if (select string_agg(gia_khach::text, ',' order by gia_khach) from lich_dat_dich_vu where lich_dat_id = v_id and giai_doan = 'chot') <> '35000,68000'
     or not exists (select 1 from jsonb_array_elements(lich_dat_mo(v_id)->'dich_vu') x where x->>'giai_doan' = 'chot' and (x->>'gia')::numeric = 35000) then
    raise exception 'Giá khách từng dịch vụ sai'; end if;
  begin perform lich_dat_thu_tien(v_id, 'qr'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception 'Thu tiền trước khi khách xác nhận (sai thứ tự)'; end if;

  -- 6. khách xác nhận trên máy mình → khoá; tổ trưởng mở khoá có lý do; khách xác nhận lại
  perform set_config('request.jwt.claims', json_build_object('sub', v_kh)::text, true);
  perform lich_dat_khach_xac_nhan(v_id, 'tren_may_khach');
  perform set_config('request.jwt.claims', json_build_object('sub', v_tt)::text, true);
  begin perform lich_dat_mo_khoa_dv(v_id, ''); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception 'Mở khoá không lý do được'; end if;
  perform lich_dat_mo_khoa_dv(v_id, 'Khách thêm xét nghiệm');
  perform set_config('request.jwt.claims', json_build_object('sub', v_lm)::text, true);
  perform lich_dat_chot_dv(v_id, v_dv);
  perform lich_dat_khach_xac_nhan(v_id, 'ky_tren_may_nv', v_id::text || '/chu_ky.png');

  -- 7. thu tiền, lấy mẫu, giao mẫu
  perform lich_dat_thu_tien(v_id, 'qr');
  perform lich_dat_lay_mau(v_id);
  perform lich_dat_giao_mau(v_id);
  begin perform lich_dat_huy(v_id, 'thử'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception 'Hủy được sau khi thu tiền (sai)'; end if;
  if v_loi not like '%đã giao mẫu%' then raise exception 'Lỗi sai bước chưa hiện tên bước bằng chữ: %', v_loi; end if;

  -- 8. kế toán xác nhận tiền; nhận mẫu gõ mã BN
  perform set_config('request.jwt.claims', json_build_object('sub', v_kt)::text, true);
  select id into v_tt_id from thanh_toan where lich_dat_id = v_id;
  perform thanh_toan_xac_nhan(v_tt_id);
  perform set_config('request.jwt.claims', json_build_object('sub', v_nm)::text, true);
  perform lich_dat_nhan_mau(v_id, ' bn001 ');
  if (select ma_bn_his from lich_dat where id = v_id) <> 'BN001' then raise exception 'Mã BN chưa chuẩn hoá'; end if;
  -- (0.5.0) chỉ nhờ tư vấn khi có kết quả; giờ hành chính mở cả ngày để bài kiểm không phụ thuộc giờ chạy
  insert into phieu_ket_qua (ma_bn_his, lich_dat_id, ngay_ket_qua, file_path, da_ky) values ('BN001', v_id, current_date, 'thu/BN001.pdf', true);
  update cau_hinh_he_thong set gia_tri = case khoa when 'gio_lam_sang' then '00:00-12:00' when 'gio_lam_chieu' then '12:00-23:59' else '1' end
   where khoa in ('gio_lam_sang','gio_lam_chieu','lam_thu_7','lam_chu_nhat');

  -- 9. khách nhờ tư vấn; bác sĩ gọi; khách hài lòng; lần 2 phải đồng ý trả thêm
  perform set_config('request.jwt.claims', json_build_object('sub', v_kh)::text, true);
  v_tv := tu_van_yeu_cau(v_id);
  perform set_config('request.jwt.claims', json_build_object('sub', v_bs)::text, true);
  if jsonb_array_length(tu_van_ds()) < 1 then raise exception 'Bác sĩ không thấy yêu cầu'; end if;
  perform tu_van_da_goi((v_tv->>'id')::uuid);
  perform set_config('request.jwt.claims', json_build_object('sub', v_kh)::text, true);
  perform tu_van_phan_hoi((v_tv->>'id')::uuid, 'hai_long');
  v_tv := tu_van_yeu_cau(v_id);
  if not coalesce((v_tv->>'can_dong_y')::boolean, false) or (v_tv->>'tien_goi_them')::numeric <> 6000 then raise exception 'Gọi thêm chưa hỏi đồng ý: %', v_tv; end if;

  -- 10. báo cáo tháng (tháng này, chưa khoá): 14% = 11994 cho LM, 5140 cho BS, chênh làm tròn 196 bệnh viện giữ
  perform set_config('request.jwt.claims', json_build_object('sub', v_kt)::text, true);
  v_bc := bao_cao_mo(current_date);
  select count(*) into v_ct from jsonb_array_elements(v_bc->'chi_tiet') x
   where x->>'ma_lich' = v_lich->>'ma_lich' and ((x->>'vai' = 'thuc_hien' and (x->>'so_tien')::numeric = 11994 and x->>'ho_ten' = 'LM Giả')
     or (x->>'vai' = 'bac_si' and (x->>'so_tien')::numeric = 5140 and x->>'ho_ten' = 'BS Giả')
     or (x->>'vai' = 'benh_vien' and (x->>'so_tien')::numeric = 196));
  if v_ct <> 3 then raise exception 'Báo cáo chia tiền sai: %', v_bc->'chi_tiet'; end if;
  begin perform bao_cao_khoa(current_date); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception 'Khoá sổ tháng chưa qua được (sai)'; end if;

  -- 11. người lấy mẫu chỉ thấy phần mình trong báo cáo
  perform set_config('request.jwt.claims', json_build_object('sub', v_lm)::text, true);
  v_bc := bao_cao_mo(current_date);
  if exists (select 1 from jsonb_array_elements(v_bc->'chi_tiet') x where x->>'ho_ten' <> 'LM Giả') then raise exception 'Người lấy mẫu thấy phần người khác'; end if;

  -- 12. (0.3.0) khách hủy lịch chưa ai nhận thì nhóm chăm sóc được báo
  perform set_config('request.jwt.claims', json_build_object('sub', v_kh)::text, true);
  v_lich := lich_dat_dang_ky('1 Đường Thử', current_date + 2, 'chieu', null,
    (select jsonb_agg(jsonb_build_object('cau_hoi_id', id, 'tra_loi', case kieu when 'co_khong' then '"khong"'::jsonb when 'chon_nhieu' then '["khong_co"]'::jsonb else '"kham_dinh_ky"'::jsonb end))
       from dm_cau_hoi_suc_khoe where la_bat_buoc), v_dv);
  perform lich_dat_huy((v_lich->>'id')::uuid, 'bận đột xuất');
  if not exists (select 1 from thong_bao where lich_dat_id = (v_lich->>'id')::uuid and nguoi_nhan = v_cs and tieu_de like 'Khách hủy%') then
    raise exception 'Khách hủy lịch chờ gọi mà nhóm chăm sóc không được báo'; end if;

  raise exception 'KIEM_XONG: % bước nhật ký, % thông báo', (select count(*) from lich_dat_log where lich_dat_id = v_id), (select count(*) from thong_bao where lich_dat_id = v_id);
end $$;
