-- 0.5.2 (21/12/2026): nạp bảng giá từ tệp xuất danh mục dịch vụ của HIS, có nhật ký giá.
-- Giá DV = cột GIAVIENPHI của HIS (anh Linh chốt 21/12; không dùng GIABHYT). Chỉ cập nhật giá cho mã HIS đã có trong app,
-- không thêm, không xoá dịch vụ. Mọi lần đổi giá (nạp tệp hoặc sửa tay) đều ghi vào dm_dich_vu_gia_log.
-- Chạy sau 0.5.1_gia_gom_phu_thu.sql. Chạy lại được.

create table if not exists dm_dich_vu_gia_log (
  id          bigint generated always as identity primary key,
  dich_vu_id  bigint not null references dm_dich_vu on delete cascade,
  ma_his      text not null,
  gia_cu      numeric(12,0),                                  -- trống = dịch vụ mới thêm
  gia_moi     numeric(12,0) not null,
  nguon       text not null check (nguon in ('tay','nap_his')),
  ten_tep     text,                                           -- tên tệp HIS khi nạp
  nguoi       uuid references nhan_vien on delete set null,
  luc         timestamptz not null default now()
);
create index if not exists dm_dich_vu_gia_log_luc on dm_dich_vu_gia_log (luc desc);
alter table dm_dich_vu_gia_log enable row level security;
drop policy if exists doc_gia_log on dm_dich_vu_gia_log;
create policy doc_gia_log on dm_dich_vu_gia_log for select to authenticated using (co_vai_tro(array['quan_tri','ke_toan']));
revoke insert, update, delete on dm_dich_vu_gia_log from anon, authenticated;
grant select on dm_dich_vu_gia_log to authenticated;

-- Ghi nhật ký khi thêm dịch vụ hoặc đổi Giá DV. Nguồn lấy từ biến phiên xn.nguon_gia (hàm nạp đặt), mặc định 'tay'.
create or replace function dm_dich_vu_ghi_gia() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.don_gia is distinct from old.don_gia then
    insert into dm_dich_vu_gia_log (dich_vu_id, ma_his, gia_cu, gia_moi, nguon, ten_tep, nguoi)
    values (new.id, new.ma_his, case when tg_op = 'UPDATE' then old.don_gia end, new.don_gia,
            coalesce(nullif(current_setting('xn.nguon_gia', true), ''), 'tay'), nullif(current_setting('xn.ten_tep', true), ''),
            (select id from nhan_vien where id = auth.uid()));
  end if;
  return new;
end $$;
revoke all on function dm_dich_vu_ghi_gia() from public, anon, authenticated;
drop trigger if exists dm_dich_vu_ghi_gia on dm_dich_vu;
create trigger dm_dich_vu_ghi_gia after insert or update of don_gia on dm_dich_vu for each row execute function dm_dich_vu_ghi_gia();

-- Nạp giá từ tệp HIS. p_ds = [{"ma_his": "XN_0008", "gia": 29120}, ...]: chỉ những dòng đổi giá (app đã so trước).
-- Chỉ quản trị. Một giao dịch: lỗi một dòng thì không đổi dòng nào. Trả { so_doi, khong_thay: [mã không có trong app] }.
create or replace function dm_dich_vu_nap_gia(p_ds jsonb, p_ten_tep text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_dong jsonb; v_ma text; v_gia numeric; v_doi int := 0; v_khong text[] := '{}'; v_n int;
begin
  if not co_vai_tro(array['quan_tri']) then raise exception 'Chỉ quản trị nạp bảng giá'; end if;
  if jsonb_typeof(p_ds) is distinct from 'array' or jsonb_array_length(p_ds) = 0 then raise exception 'Không có dòng nào để nạp'; end if;
  if jsonb_array_length(p_ds) > 2000 then raise exception 'Tệp quá nhiều dòng'; end if;
  perform set_config('xn.nguon_gia', 'nap_his', true);
  perform set_config('xn.ten_tep', left(coalesce(p_ten_tep, ''), 200), true);
  for v_dong in select * from jsonb_array_elements(p_ds) loop
    v_ma := upper(trim(v_dong->>'ma_his'));
    if coalesce(v_ma, '') = '' then raise exception 'Thiếu mã HIS'; end if;
    begin v_gia := (v_dong->>'gia')::numeric; exception when others then raise exception 'Giá không hợp lệ: %', v_ma; end;
    if v_gia is null or v_gia <= 0 or v_gia > 100000000 or v_gia <> round(v_gia) then raise exception 'Giá không hợp lệ: %', v_ma; end if;
    update dm_dich_vu set don_gia = v_gia, sua_luc = now() where upper(ma_his) = v_ma and don_gia <> v_gia;
    get diagnostics v_n = row_count;
    v_doi := v_doi + v_n;
    if v_n = 0 and not exists (select 1 from dm_dich_vu where upper(ma_his) = v_ma) then v_khong := v_khong || v_ma; end if;
  end loop;
  perform set_config('xn.nguon_gia', '', true);
  perform set_config('xn.ten_tep', '', true);
  return jsonb_build_object('so_doi', v_doi, 'khong_thay', to_jsonb(v_khong));
end $$;
revoke all on function dm_dich_vu_nap_gia(jsonb, text) from public, anon;
grant execute on function dm_dich_vu_nap_gia(jsonb, text) to authenticated;

-- HOÀN TÁC
-- drop function dm_dich_vu_nap_gia(jsonb, text); drop trigger dm_dich_vu_ghi_gia on dm_dich_vu; drop function dm_dich_vu_ghi_gia();
-- drop table dm_dich_vu_gia_log;
