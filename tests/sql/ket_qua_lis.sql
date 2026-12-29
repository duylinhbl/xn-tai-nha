-- Kiểm xem kết quả LIS (0.6.0). Tự hoàn tác bằng RAISE ở cuối. Kết quả mong đợi: lỗi 'KIEM_XONG ...'.
-- Không dựa vào dữ liệu có sẵn: tự nạp phiếu mã KIEM-, SĐT 0399000111 / 0399000222.
do $$
declare
  v_a uuid := gen_random_uuid(); v_b uuid := gen_random_uuid(); v_ss uuid := gen_random_uuid(); r jsonb; v_loi text; v_id uuid;
  dat_ai text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1, ''role'', ''authenticated'', ''session_id'', $2)::text, true)';
begin
  -- 0. quyền: khách không gọi được hàm cầu nối
  if has_function_privilege('authenticated', 'ket_qua_nap(jsonb)', 'execute') or has_function_privilege('anon', 'ket_qua_nap(jsonb)', 'execute') then
    raise exception '0. khách gọi được ket_qua_nap'; end if;
  if not has_function_privilege('authenticated', 'ket_qua_mo(text, uuid[])', 'execute') then raise exception '0b. khách không gọi được ket_qua_mo'; end if;

  -- 1. nạp: SĐT viết +84 vẫn nhận; phiếu không SĐT của mã lạ bỏ qua; phiếu không SĐT của mã đã có cặp vẫn lưu
  r := ket_qua_nap($j$[
    {"ma_bn_his":"KIEM-1","ho_ten":"Lê Thị Mẹ","ngay_sinh":"1980-01-02","gioi_tinh":"nu","so_dien_thoai":"+84 399 000 111","ma_phieu_lis":"KIEM-P1",
     "ngay_ket_qua":"2025-01-10","da_duyet":true,"chi_so":[{"ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"7,0","muc":"cao"},{"ma_xn":"HIV","ten_xn":"HIV Ab","ket_qua":"Âm tính"}]},
    {"ma_bn_his":"KIEM-1","ho_ten":"Lê Thị Mẹ","ma_phieu_lis":"KIEM-P2","ngay_ket_qua":"2026-12-20","da_duyet":true,
     "chi_so":[{"ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"5,5"}]},
    {"ma_bn_his":"KIEM-2","ho_ten":"Lê Văn Con","nam_sinh":2015,"so_dien_thoai":"0399000111","ma_phieu_lis":"KIEM-P3","ngay_ket_qua":"2026-12-01","da_duyet":true,
     "chi_so":[{"ma_xn":"HIV1","ten_xn":"Kháng thể hiv","ket_qua":"Âm tính"}]},
    {"ma_bn_his":"KIEM-2","ho_ten":"Lê Văn Con","so_dien_thoai":"0399000111","ma_phieu_lis":"KIEM-P4","ngay_ket_qua":"2026-12-02","da_duyet":true,
     "chi_so":[{"ma_xn":"CRP","ten_xn":"CRP","ket_qua":"3"}]},
    {"ma_bn_his":"KIEM-2","ho_ten":"Lê Văn Con","so_dien_thoai":"0399000111","ma_phieu_lis":"KIEM-P5","ngay_ket_qua":"2026-12-28","da_duyet":false,
     "chi_so":[{"ma_xn":"CRP","ten_xn":"CRP","ket_qua":"1"}]},
    {"ma_bn_his":"KIEM-3","ho_ten":"Người khác","so_dien_thoai":"0399000222","ma_phieu_lis":"KIEM-P6","ngay_ket_qua":"2026-12-03","da_duyet":true,
     "chi_so":[{"ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"5"}]},
    {"ma_bn_his":"KIEM-4","ho_ten":"Không SĐT","ma_phieu_lis":"KIEM-P7","da_duyet":true,"chi_so":[{"ten_xn":"Glucose","ket_qua":"5"}]},
    {"ma_bn_his":"KIEM-5","ma_phieu_lis":"KIEM-P8","so_dien_thoai":"0399000111","chi_so":[]}
  ]$j$);
  if (r->>'da_luu')::int <> 6 or (r->>'bo_qua_khong_sdt')::int <> 1 or jsonb_array_length(r->'loi') <> 1 then raise exception '1. nạp: %', r; end if;
  if not exists (select 1 from nguoi_benh_sdt where ma_bn_his = 'KIEM-1' and so_dien_thoai = '0399000111') then raise exception '1b. SĐT +84 chưa chuẩn'; end if;
  if exists (select 1 from nguoi_benh where ma_bn_his = 'KIEM-4') then raise exception '1c. phiếu không SĐT mã lạ vẫn lưu'; end if;
  if not exists (select 1 from phieu_ket_qua where ma_phieu_lis = 'KIEM-P2') then raise exception '1d. phiếu cũ không SĐT của mã đã có cặp bị bỏ'; end if;

  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '84399000111@kiem.local', '{"so_dien_thoai":"0399000111"}'),
    (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '84399000222@kiem.local', '{"so_dien_thoai":"0399000222"}');

  -- 2. phiên chưa qua OTP: chỉ được báo cần OTP, kèm SĐT; mở kết quả bị chặn
  execute dat_ai using v_a, gen_random_uuid();
  r := ket_qua_nguoi_ds();
  if r->>'can_otp' <> 'true' or r->>'so_dien_thoai' <> '0399000111' or r ? 'nguoi' then raise exception '2. chưa OTP: %', r; end if;
  begin perform ket_qua_mo('KIEM-1'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is distinct from 'Cần xác nhận số điện thoại' then raise exception '2b. chưa OTP vẫn mở được: %', v_loi; end if;

  -- 3. phiên OTP: 2 người theo tên; con chỉ còn 1 phiếu (P3 chỉ HIV ẩn, P5 chưa duyệt ẩn)
  insert into otp_phien (session_id, nguoi, so_dien_thoai) values (v_ss, v_a, '0399000111');
  execute dat_ai using v_a, v_ss;
  r := ket_qua_nguoi_ds();
  if r->>'can_otp' <> 'false' or jsonb_array_length(r->'nguoi') <> 2 then raise exception '3. danh sách người: %', r; end if;
  if r->'nguoi'->0->>'ho_ten' <> 'Lê Thị Mẹ' or (r->'nguoi'->0->>'nam_sinh')::int <> 1980 or (r->'nguoi'->0->>'so_phieu')::int <> 2 then raise exception '3b. mẹ: %', r->'nguoi'->0; end if;
  if (r->'nguoi'->1->>'so_phieu')::int <> 1 or (r->'nguoi'->1->>'nam_sinh')::int <> 2015 then raise exception '3c. con: %', r->'nguoi'->1; end if;
  -- phiên OTP của người khác (cùng session_id nhưng khác người) không dùng được
  execute dat_ai using v_b, v_ss;
  if ket_qua_nguoi_ds()->>'can_otp' <> 'true' then raise exception '3d. mượn phiên OTP người khác'; end if;

  -- 4. mở kết quả mẹ: mặc định phiếu gần nhất; danh sách 2 phiếu mới trước
  execute dat_ai using v_a, v_ss;
  r := ket_qua_mo('KIEM-1');
  if jsonb_array_length(r->'phieu_ds') <> 2 or r->'phieu_ds'->0->>'ngay_ket_qua' <> '2026-12-20' then raise exception '4. phieu_ds: %', r->'phieu_ds'; end if;
  if jsonb_array_length(r->'phieu') <> 1 or r->'phieu'->0->>'ngay_ket_qua' <> '2026-12-20' then raise exception '4b. phiếu gần nhất: %', r->'phieu'; end if;
  if r->'nguoi'->>'ho_ten' <> 'Lê Thị Mẹ' then raise exception '4c. người: %', r->'nguoi'; end if;

  -- 5. so sánh 2 lần: HIV không có trong chỉ số; quá 2 phiếu bị chặn; phiếu người khác bị loại
  r := ket_qua_mo('KIEM-1', array[(select id from phieu_ket_qua where ma_phieu_lis = 'KIEM-P1'), (select id from phieu_ket_qua where ma_phieu_lis = 'KIEM-P2')]);
  if jsonb_array_length(r->'phieu') <> 2 then raise exception '5. so sánh: %', r->'phieu'; end if;
  if r->'phieu'->1->'chi_so' @> '[{"ma_xn":"HIV"}]' or jsonb_array_length(r->'phieu'->1->'chi_so') <> 1 then raise exception '5b. HIV còn hiện: %', r->'phieu'->1; end if;
  begin perform ket_qua_mo('KIEM-1', array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()]); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is distinct from 'Chỉ so sánh được 2 lần' then raise exception '5c. 3 phiếu: %', v_loi; end if;
  r := ket_qua_mo('KIEM-1', array[(select id from phieu_ket_qua where ma_phieu_lis = 'KIEM-P6')]);
  if jsonb_array_length(r->'phieu') <> 0 then raise exception '5d. lấy được phiếu người khác qua mã mình'; end if;

  -- 6. không xem được mã BN không gắn SĐT mình
  begin perform ket_qua_mo('KIEM-3'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is distinct from 'Không xem được kết quả này' then raise exception '6. xem mã người khác: %', v_loi; end if;

  -- 7. nhật ký xem có ghi
  if (select count(*) from xem_ket_qua_log where nguoi = v_a and ma_bn_his = 'KIEM-1') < 3 then raise exception '7. thiếu nhật ký xem'; end if;

  -- 8. LIS sửa kết quả: nạp lại cùng số phiếu thì ghi đè chỉ số, không thêm phiếu
  perform ket_qua_nap('[{"ma_bn_his":"KIEM-1","ho_ten":"Lê Thị Mẹ","ma_phieu_lis":"KIEM-P2","ngay_ket_qua":"2026-12-20","da_duyet":true,"chi_so":[{"ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"5,7"},{"ma_xn":"TG","ten_xn":"Triglycerid","ket_qua":"1,2"}]}]');
  select id into v_id from phieu_ket_qua where ma_phieu_lis = 'KIEM-P2';
  if (select count(*) from phieu_ket_qua_ct where phieu_ket_qua_id = v_id) <> 2 or (select count(*) from phieu_ket_qua where ma_bn_his = 'KIEM-1') <> 2
    or not exists (select 1 from phieu_ket_qua_ct where phieu_ket_qua_id = v_id and ket_qua = '5,7') then raise exception '8. ghi đè phiếu sửa sai'; end if;

  -- 9. thêm từ khoá nhạy cảm thì ẩn ngay (không phân biệt hoa thường)
  insert into dm_xn_nhay_cam (tu_khoa) values ('triglycerid');
  r := ket_qua_mo('KIEM-1');
  if r->'phieu'->0->'chi_so' @> '[{"ma_xn":"TG"}]' then raise exception '9. từ khoá mới chưa ẩn'; end if;

  raise exception 'KIEM_XONG ket_qua_lis: 9 nhóm đạt';
end $$;
