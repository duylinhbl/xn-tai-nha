-- Kiểm nạp bảng giá HIS và nhật ký giá (0.5.2). Tự hoàn tác bằng RAISE ở cuối. Kết quả mong đợi: lỗi 'KIEM_XONG ...'.
-- Không dựa vào giá đang có: tự thêm dịch vụ kiểm, chỉ đọc danh mục thật để kiểm đã thay giá giả.
do $$
declare
  v_qt uuid := gen_random_uuid(); v_kt uuid := gen_random_uuid(); v_id bigint; r jsonb; v_loi text;
  dat_ai text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1, ''role'', ''authenticated'')::text, true)';
begin
  -- 1. danh mục thật: không còn mã giả, công thức máu XN_0042 Giá DV 56.550 → khách 68.000
  if exists (select 1 from dm_dich_vu where ma_his like 'GIA-%') then raise exception '1. còn mã giá giả GIA-'; end if;
  if (select don_gia::text || '|' || gia(d)::text from dm_dich_vu d where ma_his = 'XN_0042') is distinct from '56550|68000' then
    raise exception '1b. công thức máu sai: %', (select don_gia::text || '|' || gia(d)::text from dm_dich_vu d where ma_his = 'XN_0042'); end if;
  if (select count(*) from dm_dich_vu where hoat_dong) < 38 then raise exception '1c. thiếu dịch vụ: %', (select count(*) from dm_dich_vu where hoat_dong); end if;

  insert into auth.users (id, instance_id, aud, role, email) select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u::text || '@kiem.local'
    from unnest(array[v_qt, v_kt]) u;
  insert into nhan_vien (id, ho_ten) values (v_qt, 'QT Giá'), (v_kt, 'KT Giá');
  insert into nhan_vien_vai_tro values (v_qt, 'quan_tri'), (v_kt, 'ke_toan');
  insert into dm_dich_vu (ma_his, ten, nhom, don_gia) values ('KIEM_GIA_1', 'Dịch vụ kiểm giá', 'thuong_quy', 10000) returning id into v_id;

  -- 2. kế toán không nạp được
  execute dat_ai using v_kt;
  begin perform dm_dich_vu_nap_gia('[{"ma_his":"KIEM_GIA_1","gia":20000}]', 'x.xlsx'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null or v_loi not like 'Chỉ quản trị%' then raise exception '2. kế toán nạp được giá: %', v_loi; end if;

  -- 3. quản trị nạp: đổi giá, mã lạ báo lại, ghi nhật ký nguồn HIS kèm tên tệp
  execute dat_ai using v_qt;
  r := dm_dich_vu_nap_gia('[{"ma_his":"kiem_gia_1","gia":20000},{"ma_his":"KHONG_CO","gia":5000}]', 'xetnghiem.xlsx');
  if (r->>'so_doi')::int <> 1 or r->'khong_thay' <> '["KHONG_CO"]'::jsonb then raise exception '3. kết quả nạp: %', r; end if;
  if (select don_gia from dm_dich_vu where id = v_id) <> 20000 then raise exception '3b. giá chưa đổi'; end if;
  if not exists (select 1 from dm_dich_vu_gia_log where dich_vu_id = v_id and gia_cu = 10000 and gia_moi = 20000 and nguon = 'nap_his'
                 and ten_tep = 'xetnghiem.xlsx' and nguoi = v_qt) then raise exception '3c. thiếu nhật ký nạp'; end if;

  -- 4. giá sai thì không đổi dòng nào (một giao dịch)
  begin perform dm_dich_vu_nap_gia('[{"ma_his":"KIEM_GIA_1","gia":30000},{"ma_his":"XN_0042","gia":-1}]', 'x'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Giá không hợp lệ%' or (select don_gia from dm_dich_vu where id = v_id) <> 20000 then raise exception '4. dòng sai vẫn đổi: %', v_loi; end if;
  begin perform dm_dich_vu_nap_gia('[]', 'x'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception '4b. nạp rỗng không báo'; end if;

  -- 5. sửa tay cũng ghi nhật ký, nguồn "tay"
  update dm_dich_vu set don_gia = 25000 where id = v_id;
  if not exists (select 1 from dm_dich_vu_gia_log where dich_vu_id = v_id and gia_moi = 25000 and nguon = 'tay' and ten_tep is null) then raise exception '5. sửa tay không ghi nhật ký'; end if;
  update dm_dich_vu set ten = 'Đổi tên' where id = v_id;
  if (select count(*) from dm_dich_vu_gia_log where dich_vu_id = v_id) <> 3 then raise exception '5b. đổi tên mà ghi nhật ký giá'; end if;

  -- 6. quyền: anon không gọi được, không ghi thẳng nhật ký
  if has_function_privilege('anon', 'dm_dich_vu_nap_gia(jsonb, text)', 'execute') or has_table_privilege('authenticated', 'dm_dich_vu_gia_log', 'insert')
     or has_function_privilege('authenticated', 'dm_dich_vu_ghi_gia()', 'execute') then raise exception '6. quyền sai'; end if;

  raise exception 'KIEM_XONG nap_gia_his: 6 nhóm đạt';
end $$;
