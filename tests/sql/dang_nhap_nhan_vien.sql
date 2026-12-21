-- Kiểm đăng nhập nhân viên (0.5.0): hàm nhan_vien_dong_bo (đối chiếu với QLHC) và vai cấp trong app (vai_noi_bo_luu).
-- Tự hoàn tác bằng RAISE ở cuối. Kết quả mong đợi: lỗi 'KIEM_XONG ...'. Lỗi khác = hỏng.
do $$
declare
  v_nguon uuid := gen_random_uuid(); v_la uuid := gen_random_uuid(); v_moi uuid := gen_random_uuid(); v_qt uuid := gen_random_uuid();
  v_tk uuid := gen_random_uuid(); v_tk_moi uuid := gen_random_uuid(); v_admin uuid := gen_random_uuid(); v_ke uuid := gen_random_uuid();
  v_thu uuid := gen_random_uuid();
  r jsonb; v_so int; v_co_qt boolean; v_loi text;
  dong jsonb;
begin
  dong := jsonb_build_object('nguoi_dung_id', v_nguon, 'ho_ten', 'Nguyễn Kiểm Thử', 'so_dien_thoai', '0919999001', 'ten_khoa_phong', 'Khoa Thử', 'dang_lam', true);
  insert into auth.users (id, instance_id, aud, role, email) select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u::text || '@kiem.local'
    from unnest(array[v_tk, v_tk_moi, v_admin, v_ke]) u;
  insert into nhan_vien (id, ho_ten) values (v_admin, 'QT Kiểm'), (v_ke, 'KT Kiểm');
  insert into nhan_vien_vai_tro values (v_admin, 'quan_tri'), (v_ke, 'ke_toan');

  -- 1. người lạ, còn làm, không quyền xn_*, không vai trong app → từ chối
  r := nhan_vien_dong_bo(jsonb_build_object('nguoi_dung_id', v_la, 'dang_lam', true, 'vai', '[]'::jsonb));
  if (r->>'duoc_vao')::boolean or r->>'ly_do' <> 'chua_cap_vai' then raise exception '1. người chưa có vai: %', r; end if;
  r := nhan_vien_dong_bo(jsonb_build_object('nguoi_dung_id', v_la, 'dang_lam', true, 'vai', '["xn_la","qlhc_quan_tri"]'::jsonb));
  if (r->>'duoc_vao')::boolean then raise exception '1b. quyền lạ được tính: %', r; end if;

  -- 2. lần đầu có xn_lay_mau: xin tạo tài khoản, rồi tạo nhân viên
  r := nhan_vien_dong_bo(dong || '{"vai":["xn_lay_mau"]}');
  if not coalesce((r->>'can_tai_khoan')::boolean, false) or exists (select 1 from nhan_vien where nguon_id = v_nguon) then raise exception '2a. phải xin tạo tài khoản: %', r; end if;
  r := nhan_vien_dong_bo(dong || '{"vai":["xn_lay_mau"]}', v_tk);
  if not (r->>'duoc_vao')::boolean or r->'vai' <> '["lay_mau"]'::jsonb or (r->>'nhan_vien_id')::uuid <> v_tk then raise exception '2b. tạo nhân viên: %', r; end if;
  if not exists (select 1 from nhan_vien where id = v_tk and nguon_id = v_nguon and hoat_dong and nguon_dang_lam and ten_khoa_phong = 'Khoa Thử') then raise exception '2c. hồ sơ nhân viên sai'; end if;

  -- 3. QLHC thêm tổ trưởng, đổi SĐT, đổi tên
  r := nhan_vien_dong_bo(dong || '{"vai":["xn_lay_mau","xn_to_truong"],"so_dien_thoai":"0919999002","ho_ten":"Nguyễn Kiểm Thử Mới"}', null, 'dong_bo_dem');
  if r->'vai' <> '["lay_mau","to_truong"]'::jsonb then raise exception '3. thêm vai: %', r; end if;
  if (select so_dien_thoai || '|' || ho_ten from nhan_vien where id = v_tk) <> '0919999002|Nguyễn Kiểm Thử Mới' then raise exception '3b. không cập nhật SĐT/tên'; end if;

  -- 4. quản trị XN cấp Nhận mẫu trong app: có tác dụng ngay, vai QLHC giữ nguyên
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  r := vai_noi_bo_luu(v_nguon, array['nhan_mau']);
  if not (r->>'co_tai_khoan')::boolean or (r->>'so_thay_doi')::int <> 1 then raise exception '4. cấp vai: %', r; end if;
  if array(select vai_tro from nhan_vien_vai_tro where nhan_vien_id = v_tk order by 1) <> array['lay_mau','nhan_mau','to_truong'] then raise exception '4b. vai sau khi cấp sai'; end if;
  r := vai_noi_bo_luu(v_nguon, array['nhan_mau']);
  if (r->>'so_thay_doi')::int <> 0 then raise exception '4c. lưu lại y nguyên mà sinh dòng: %', r; end if;
  begin perform vai_noi_bo_luu(v_nguon, array['to_truong']); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null or v_loi not like 'Chỉ cấp trong app%' then raise exception '4d. cấp được vai của QLHC trong app: %', v_loi; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_ke, 'role', 'authenticated')::text, true);
  begin perform vai_noi_bo_luu(v_nguon, array['bac_si']); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception '4e. người không phải quản trị cấp được vai'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  -- 5. QLHC thu Lấy mẫu → còn Tổ trưởng + Nhận mẫu
  r := nhan_vien_dong_bo(dong || '{"vai":["xn_to_truong"]}', null, 'kiem_lai');
  if r->'vai' <> '["nhan_mau","to_truong"]'::jsonb then raise exception '5. thu vai QLHC, giữ vai trong app: %', r; end if;

  -- 6. QLHC thu hết quyền xn_* nhưng còn vai trong app → vẫn vào
  r := nhan_vien_dong_bo(dong || '{"vai":[]}');
  if not (r->>'duoc_vao')::boolean or r->'vai' <> '["nhan_mau"]'::jsonb then raise exception '6. còn vai trong app: %', r; end if;

  -- 7. nghỉ việc → tắt, hết mọi vai; vai cấp trong app vẫn lưu
  r := nhan_vien_dong_bo(dong || '{"dang_lam":false,"vai":["xn_lay_mau"]}');
  if (r->>'duoc_vao')::boolean or r->>'ly_do' <> 'nghi_viec' or r->'vai' <> '[]'::jsonb then raise exception '7. nghỉ việc: %', r; end if;
  if not exists (select 1 from vai_noi_bo where nguon_id = v_nguon and vai_tro = 'nhan_mau' and ket_thuc_luc is null) then raise exception '7b. mất vai cấp trong app khi nghỉ'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_tk, 'role', 'authenticated')::text, true);
  if vai_tro_cua_toi() <> '{}' then raise exception '7c. người nghỉ vẫn còn vai: %', vai_tro_cua_toi(); end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  perform vai_noi_bo_luu(v_nguon, array['nhan_mau','bac_si']);
  if (select hoat_dong from nhan_vien where id = v_tk) then raise exception '7d. cấp vai cho người đã nghỉ làm mở lại tài khoản'; end if;

  -- 8. không còn dòng trong view → tắt, lý do khong_tim_thay, giữ tên cũ
  r := nhan_vien_dong_bo(jsonb_build_object('nguoi_dung_id', v_nguon, 'dang_lam', false, 'khong_tim_thay', true));
  if (r->>'duoc_vao')::boolean or r->>'ly_do' <> 'khong_tim_thay' or (select ho_ten from nhan_vien where id = v_tk) <> 'Nguyễn Kiểm Thử' then raise exception '8. mất dòng: %', r; end if;

  -- 9. đi làm lại, có Lấy mẫu từ QLHC → lấy mẫu + 2 vai trong app
  r := nhan_vien_dong_bo(dong || '{"vai":["xn_lay_mau"]}');
  if not (r->>'duoc_vao')::boolean or r->'vai' <> '["bac_si","lay_mau","nhan_mau"]'::jsonb then raise exception '9. đi làm lại: %', r; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_tk, 'role', 'authenticated')::text, true);
  if array(select unnest(vai_tro_cua_toi()) order by 1) <> array['bac_si','lay_mau','nhan_mau'] then raise exception '9b. vai hiệu lực sai: %', vai_tro_cua_toi(); end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  -- 10. bác sĩ chưa từng vào XN, không quyền xn_*: cấp trước trong app → lần đầu đăng nhập vào được với vai Bác sĩ
  r := vai_noi_bo_luu(v_moi, array['bac_si']);
  if (r->>'co_tai_khoan')::boolean then raise exception '10. người chưa vào XN mà báo có tài khoản: %', r; end if;
  r := nhan_vien_dong_bo(jsonb_build_object('nguoi_dung_id', v_moi, 'ho_ten', 'BS Kiểm', 'dang_lam', true, 'vai', '[]'::jsonb));
  if not coalesce((r->>'can_tai_khoan')::boolean, false) then raise exception '10b. bác sĩ cấp trong app phải được tạo tài khoản: %', r; end if;
  r := nhan_vien_dong_bo(jsonb_build_object('nguoi_dung_id', v_moi, 'ho_ten', 'BS Kiểm', 'dang_lam', true, 'vai', '[]'::jsonb), v_tk_moi);
  if not (r->>'duoc_vao')::boolean or r->'vai' <> '["bac_si"]'::jsonb then raise exception '10c. bác sĩ vào lần đầu: %', r; end if;

  -- 11. bỏ vai trong app: đóng dòng, ghi người bỏ, có tác dụng ngay
  perform vai_noi_bo_luu(v_moi, '{}');
  if exists (select 1 from vai_noi_bo where nguon_id = v_moi and ket_thuc_luc is null)
     or not exists (select 1 from vai_noi_bo where nguon_id = v_moi and vai_tro = 'bac_si' and ket_thuc_luc is not null and nguoi_ket_thuc = v_admin and nguoi_cap = v_admin)
     then raise exception '11. bỏ vai không đóng dòng đúng'; end if;
  if (select hoat_dong from nhan_vien where id = v_tk_moi) or exists (select 1 from nhan_vien_vai_tro where nhan_vien_id = v_tk_moi) then raise exception '11b. bỏ vai mà vẫn vào được'; end if;
  if jsonb_array_length(vai_noi_bo_ds()) < 3 then raise exception '11c. quản trị không đọc được lịch sử vai'; end if;

  -- 12. quản trị đầu tiên lúc triển khai; không bỏ được quản trị cuối cùng
  -- (sửa 21/12) quản trị của tài khoản thử không tính: có "Quản trị thử" vẫn cấp được quản trị thật đầu tiên.
  -- Bài tự tạo "Quản trị thử" (không dựa vào dữ liệu thử có sẵn: đã nối QLHC thì vai thử bị đóng).
  insert into nguon_nhan_su_thu (nguoi_dung_id, ho_ten, so_dien_thoai, vai) values (v_thu, 'Quản trị thử kiểm', '0919999009', '{}');
  insert into vai_noi_bo (nguon_id, vai_tro) values (v_thu, 'quan_tri');
  begin perform vai_noi_bo_cap_quan_tri_dau(v_thu); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like '%tài khoản thử%' then raise exception '12. cấp quản trị đầu cho tài khoản thử: %', v_loi; end if;
  v_co_qt := exists (select 1 from vai_noi_bo where vai_tro = 'quan_tri' and ket_thuc_luc is null and not la_tai_khoan_thu(nguon_id));
  if vai_noi_bo_cap_quan_tri_dau(v_qt) is distinct from not v_co_qt then raise exception '12. cấp quản trị đầu sai'; end if;
  if v_co_qt then insert into vai_noi_bo (nguon_id, vai_tro) values (v_qt, 'quan_tri'); end if;
  if not exists (select 1 from vai_noi_bo where nguon_id = v_qt and vai_tro = 'quan_tri' and ket_thuc_luc is null) then raise exception '12b. không thấy dòng quản trị đầu'; end if;
  update vai_noi_bo set ket_thuc_luc = now() where vai_tro = 'quan_tri' and ket_thuc_luc is null and nguon_id <> v_qt;
  if vai_noi_bo_cap_quan_tri_dau(v_la) then raise exception '12c. đã có quản trị mà vẫn cấp quản trị đầu'; end if;
  begin perform vai_noi_bo_luu(v_qt, '{}'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null or v_loi not like '%quản trị cuối cùng%' then raise exception '12d. bỏ được quản trị cuối cùng: %', v_loi; end if;

  -- 13. nhật ký đối chiếu: v_la 2 lần từ chối; v_nguon 7 lần (2b,3,5,6,7,8,9); v_moi 1 lần (10c)
  select count(*) into v_so from nhan_vien_dong_bo_log where nguon_id in (v_la, v_nguon, v_moi);
  if v_so <> 10 then raise exception '13. nhật ký có % dòng, cần 10', v_so; end if;

  -- 14. quyền gọi hàm, chính sách
  if has_function_privilege('authenticated', 'nhan_vien_dong_bo(jsonb, uuid, text)', 'execute')
     or has_function_privilege('anon', 'nhan_vien_dong_bo(jsonb, uuid, text)', 'execute')
     or has_function_privilege('authenticated', 'vai_noi_bo_cap_quan_tri_dau(uuid)', 'execute') then raise exception '14. anon/authenticated gọi được hàm chỉ dành cho máy chủ'; end if;
  if has_function_privilege('anon', 'vai_noi_bo_luu(uuid, text[])', 'execute') then raise exception '14b. anon gọi được vai_noi_bo_luu'; end if;
  if not has_function_privilege('service_role', 'nhan_vien_dong_bo(jsonb, uuid, text)', 'execute') then raise exception '14c. service_role không gọi được'; end if;
  if exists (select 1 from pg_policies where tablename = 'nguon_nhan_su_thu') then raise exception '14d. nguon_nhan_su_thu không được có chính sách'; end if;
  if exists (select 1 from pg_policies where tablename = 'vai_noi_bo' and cmd <> 'SELECT') then raise exception '14e. vai_noi_bo không được ghi thẳng'; end if;

  -- 15. tham số sai
  begin perform nhan_vien_dong_bo('{"dang_lam":true}'); raise exception 'X'; exception when others then if sqlerrm = 'X' then raise exception '15. thiếu id vẫn chạy'; end if; end;

  raise exception 'KIEM_XONG dang_nhap_nhan_vien: 15 nhóm đạt';
end $$;
