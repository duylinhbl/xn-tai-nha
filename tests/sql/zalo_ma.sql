-- Kiểm bảng giữ mã Zalo OA (0.7.0). Tự hoàn tác bằng RAISE ở cuối. Kết quả mong đợi: lỗi 'KIEM_XONG ...'.
do $$
declare v_loi text; v_so int;
begin
  -- 1. chỉ một dòng id = 1
  if (select count(*) from zalo_ma_truy_cap) <> 1 then raise exception '1. bảng không đúng một dòng'; end if;
  begin insert into zalo_ma_truy_cap (id) values (2); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception '1b. thêm được dòng thứ hai'; end if;

  -- 2. app, khách, nhân viên không đọc, không ghi được
  if has_table_privilege('anon', 'zalo_ma_truy_cap', 'select') or has_table_privilege('authenticated', 'zalo_ma_truy_cap', 'select')
     or has_table_privilege('authenticated', 'zalo_ma_truy_cap', 'update') or has_table_privilege('anon', 'zalo_ma_truy_cap', 'update')
  then raise exception '2. anon/authenticated có quyền trên bảng mã Zalo'; end if;
  if not has_table_privilege('service_role', 'zalo_ma_truy_cap', 'update') then raise exception '2b. edge function không ghi được'; end if;

  -- 3. khoá làm mới: lượt đầu giữ được, lượt hai không, quá 60 giây giữ lại được
  update zalo_ma_truy_cap set dang_lam_moi_luc = null where id = 1;
  update zalo_ma_truy_cap set dang_lam_moi_luc = now() where id = 1 and (dang_lam_moi_luc is null or dang_lam_moi_luc < now() - interval '60 seconds');
  get diagnostics v_so = row_count; if v_so <> 1 then raise exception '3. lượt đầu không giữ được khoá'; end if;
  update zalo_ma_truy_cap set dang_lam_moi_luc = now() where id = 1 and (dang_lam_moi_luc is null or dang_lam_moi_luc < now() - interval '60 seconds');
  get diagnostics v_so = row_count; if v_so <> 0 then raise exception '3b. lượt hai cũng giữ được khoá'; end if;
  update zalo_ma_truy_cap set dang_lam_moi_luc = now() - interval '2 minutes' where id = 1;
  update zalo_ma_truy_cap set dang_lam_moi_luc = now() where id = 1 and (dang_lam_moi_luc is null or dang_lam_moi_luc < now() - interval '60 seconds');
  get diagnostics v_so = row_count; if v_so <> 1 then raise exception '3c. khoá treo không giữ lại được'; end if;

  -- 4. kênh OTP có zalo
  if not exists (select 1 from pg_constraint where conrelid = 'otp_ma'::regclass and pg_get_constraintdef(oid) like '%zalo%') then raise exception '4. otp_ma.kenh chưa nhận zalo'; end if;

  raise exception 'KIEM_XONG zalo_ma: 4 nhóm đạt (0.7.0)';
end $$;
