-- Kiểm xem kết quả LIS (0.6.0, 0.6.1: bỏ cổng OTP, gom theo CCCD, ẩn giang mai). Tự hoàn tác bằng RAISE ở cuối. Kết quả mong đợi: lỗi 'KIEM_XONG ...'.
-- Không dựa vào dữ liệu có sẵn: tự nạp phiếu mã KIEM-, SĐT 0399000111 / 0399000222.
do $$
declare
  v_a uuid := gen_random_uuid(); v_b uuid := gen_random_uuid(); v_nv uuid := gen_random_uuid(); r jsonb; v_loi text; v_id uuid;
  dat_ai text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1, ''role'', ''authenticated'', ''session_id'', $2)::text, true)';
begin
  -- 0. quyền: khách không gọi được hàm cầu nối
  if has_function_privilege('authenticated', 'ket_qua_nap(jsonb)', 'execute') or has_function_privilege('anon', 'ket_qua_nap(jsonb)', 'execute') then
    raise exception '0. khách gọi được ket_qua_nap'; end if;
  if not has_function_privilege('authenticated', 'ket_qua_mo(text, uuid[])', 'execute') then raise exception '0b. khách không gọi được ket_qua_mo'; end if;

  -- 1. nạp: SĐT viết +84 vẫn nhận; phiếu không SĐT của mã lạ bỏ qua; phiếu không SĐT của mã đã có cặp vẫn lưu
  r := ket_qua_nap($j$[
    {"ma_bn_his":"KIEM-1","ho_ten":"Lê Thị Mẹ","ngay_sinh":"1980-01-02","gioi_tinh":"nu","so_dien_thoai":"+84 399 000 111","so_cccd":"080180000111","ma_phieu_lis":"KIEM-P1",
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
    {"ma_bn_his":"KIEM-5","ma_phieu_lis":"KIEM-P8","so_dien_thoai":"0399000111","chi_so":[]},
    {"ma_bn_his":"KIEM-6","ho_ten":"Lê Thị Mẹ","so_cccd":"080 180 000 111","ma_phieu_lis":"KIEM-P9","ngay_ket_qua":"2024-05-05","da_duyet":true,
     "chi_so":[{"ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"8,0"},{"ma_xn":"TPHA","ten_xn":"TPHA","ket_qua":"Âm tính"}]},
    {"ma_bn_his":"KIEM-7","ho_ten":"CCCD lạ","so_cccd":"080180000999","ma_phieu_lis":"KIEM-P10","da_duyet":true,"chi_so":[{"ten_xn":"Glucose","ket_qua":"5"}]}
  ]$j$);
  if (r->>'da_luu')::int <> 7 or (r->>'bo_qua_khong_sdt')::int <> 2 or jsonb_array_length(r->'loi') <> 1 then raise exception '1. nạp: %', r; end if;
  if not exists (select 1 from nguoi_benh_sdt where ma_bn_his = 'KIEM-1' and so_dien_thoai = '0399000111') then raise exception '1b. SĐT +84 chưa chuẩn'; end if;
  if exists (select 1 from nguoi_benh where ma_bn_his in ('KIEM-4', 'KIEM-7')) then raise exception '1c. phiếu không SĐT, CCCD lạ vẫn lưu'; end if;
  if not exists (select 1 from nguoi_benh where ma_bn_his = 'KIEM-6' and so_cccd = '080180000111') then raise exception '1e. phiếu chỉ có CCCD trùng chưa lưu'; end if;
  if not exists (select 1 from phieu_ket_qua where ma_phieu_lis = 'KIEM-P2') then raise exception '1d. phiếu cũ không SĐT của mã đã có cặp bị bỏ'; end if;

  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '84399000111@kiem.local', '{"so_dien_thoai":"0399000111"}'),
    (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '84399000222@kiem.local', '{"so_dien_thoai":"0399000222"}'),
    (v_nv, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nv-kq@kiem.local', '{"so_dien_thoai":"0399000111"}');
  insert into nhan_vien (id, ho_ten) values (v_nv, 'NV kiểm kết quả');

  -- 2. nhân viên không xem kết quả theo SĐT (kể cả trùng SĐT khách)
  execute dat_ai using v_nv, gen_random_uuid();
  if jsonb_array_length(ket_qua_nguoi_ds()->'nguoi') <> 0 then raise exception '2. nhân viên thấy kết quả'; end if;
  begin perform ket_qua_mo('KIEM-1'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is distinct from 'Không xem được kết quả này' then raise exception '2b. nhân viên mở được kết quả: %', v_loi; end if;

  -- 3. khách: 2 người theo tên; mẹ gom KIEM-1 + KIEM-6 (cùng CCCD) = 3 phiếu; con 1 phiếu (P3 chỉ HIV ẩn, P5 chưa duyệt ẩn)
  execute dat_ai using v_a, gen_random_uuid();
  r := ket_qua_nguoi_ds();
  if r ? 'can_otp' or r->>'so_dien_thoai' <> '0399000111' or jsonb_array_length(r->'nguoi') <> 2 then raise exception '3. danh sách người: %', r; end if;
  if r->'nguoi'->0->>'ho_ten' <> 'Lê Thị Mẹ' or (r->'nguoi'->0->>'nam_sinh')::int <> 1980 or (r->'nguoi'->0->>'so_phieu')::int <> 3 then raise exception '3b. mẹ: %', r->'nguoi'->0; end if;
  if (r->'nguoi'->1->>'so_phieu')::int <> 1 or (r->'nguoi'->1->>'nam_sinh')::int <> 2015 then raise exception '3c. con: %', r->'nguoi'->1; end if;
  execute dat_ai using v_b, gen_random_uuid();
  if jsonb_array_length(ket_qua_nguoi_ds()->'nguoi') <> 1 then raise exception '3d. SĐT khác thấy sai người'; end if;
  begin perform ket_qua_mo('KIEM-6'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is distinct from 'Không xem được kết quả này' then raise exception '3e. SĐT khác mở được mã gom CCCD: %', v_loi; end if;

  -- 4. mở kết quả mẹ: mặc định phiếu gần nhất; danh sách 2 phiếu mới trước
  execute dat_ai using v_a, gen_random_uuid();
  r := ket_qua_mo('KIEM-1');
  if jsonb_array_length(r->'phieu_ds') <> 3 or r->'phieu_ds'->0->>'ngay_ket_qua' <> '2026-12-20' or r->'phieu_ds'->2->>'ngay_ket_qua' <> '2024-05-05' then raise exception '4. phieu_ds: %', r->'phieu_ds'; end if;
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

  r := ket_qua_mo('KIEM-6', array[(select id from phieu_ket_qua where ma_phieu_lis = 'KIEM-P9')]);
  if jsonb_array_length(r->'phieu') <> 1 or r->'phieu'->0->'chi_so' @> '[{"ma_xn":"TPHA"}]' then raise exception '5e. giang mai còn hiện hoặc mở qua mã gom lỗi: %', r->'phieu'; end if;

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

  -- 10. báo kết quả mới (0.6.2): phiếu mới trong 7 ngày báo cho tài khoản có SĐT của nhóm CCCD; phiếu cũ chỉ đánh dấu; chạy lại không báo trùng
  perform ket_qua_nap(format('[{"ma_bn_his":"KIEM-6","ho_ten":"Lê Thị Mẹ","so_cccd":"080180000111","ma_phieu_lis":"KIEM-P10","ngay_ket_qua":"%s","da_duyet":true,"chi_so":[{"ma_xn":"GLU","ten_xn":"Glucose","ket_qua":"6,0"}]}]', current_date)::jsonb);
  perform ket_qua_bao_moi();
  select id into v_id from phieu_ket_qua where ma_phieu_lis = 'KIEM-P10';
  if (select count(*) from thong_bao where nguoi_nhan = v_a and phieu_ket_qua_id = v_id) <> 1 then raise exception '10. chưa báo phiếu mới cho mẹ'; end if;
  if exists (select 1 from thong_bao t join phieu_ket_qua p on p.id = t.phieu_ket_qua_id where p.ma_phieu_lis like 'KIEM-%' and (t.nguoi_nhan <> v_a or p.ma_phieu_lis <> 'KIEM-P10'))
    then raise exception '10b. báo phiếu cũ hoặc báo nhầm người'; end if;
  if exists (select 1 from phieu_ket_qua where ma_phieu_lis like 'KIEM-%' and da_bao_luc is null and phieu_duoc_hien(id)) then raise exception '10c. còn phiếu chưa đánh dấu'; end if;
  perform ket_qua_bao_moi();
  if (select count(*) from thong_bao where phieu_ket_qua_id = v_id) <> 1 then raise exception '10d. báo trùng'; end if;
  if has_function_privilege('authenticated', 'ket_qua_bao_moi()', 'execute') then raise exception '10e. khách gọi được ket_qua_bao_moi'; end if;

  raise exception 'KIEM_XONG ket_qua_lis: 10 nhóm đạt (0.6.2)';
end $$;
