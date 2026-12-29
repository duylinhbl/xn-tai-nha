-- 0.6.0 (29/12/2026): khách xem kết quả xét nghiệm lấy từ LIS.
-- Nguồn dữ liệu đi một chiều HIS → LIS → cầu nối → app. App chỉ đọc, không có chỗ nhập tay (anh Linh chốt 29/12).
--  * Cầu nối (chạy trên máy chủ, làm sau) gọi ket_qua_nap() bằng khoá service: mỗi phiếu LIS một dòng.
--    Phiếu có SĐT: ghi cặp SĐT ↔ mã BN rồi lưu phiếu. Phiếu không SĐT: chỉ lưu khi mã BN đã có cặp, còn lại bỏ qua.
--    Mã BN đã có cặp thì lưu cả các phiếu cũ của mã đó (anh chốt lấy đủ lịch sử, mặc định hiện phiếu gần nhất).
--  * Khách đăng nhập SĐT + mã OTP. Chỉ phiên mở bằng OTP mới xem được kết quả (bảng otp_phien).
--    Một SĐT nhiều mã BN: hiện danh sách theo họ tên và năm sinh, khách chọn người.
--  * Xét nghiệm nhạy cảm (dm_xn_nhay_cam) không hiện, không vào PDF. Phiếu chỉ còn xét nghiệm nhạy cảm thì ẩn cả phiếu.
--  * Tạm bỏ ký số (29/12): cầu nối đặt phieu_ket_qua.da_ky = true khi phiếu đã duyệt trên LIS.

-- ============ 1. Bảng ============
create table nguoi_benh (                            -- một mã BN của HIS, cầu nối ghi theo phiếu LIS mới nhất
  ma_bn_his    text primary key check (ma_bn_his <> ''),
  ho_ten       text not null,
  ngay_sinh    date,
  nam_sinh     int check (nam_sinh between 1900 and 2100),
  gioi_tinh    text check (gioi_tinh in ('nam','nu')),
  cap_nhat_luc timestamptz not null default now()
);

create table nguoi_benh_sdt (                        -- cặp SĐT ↔ mã BN, chỉ lấy từ phiếu LIS có SĐT
  id            bigint generated always as identity primary key,
  ma_bn_his     text not null references nguoi_benh on delete cascade,
  so_dien_thoai text not null check (so_dien_thoai ~ '^0[35789][0-9]{8}$'),
  tao_luc       timestamptz not null default now(),
  unique (so_dien_thoai, ma_bn_his)
);

alter table phieu_ket_qua
  add column ma_phieu_lis text unique,              -- số phiếu (barcode) trên LIS, khoá ghi đè khi LIS sửa kết quả
  add column lay_mau_luc  timestamptz,
  add column duyet_luc    timestamptz,
  add column noi_chi_dinh text,                     -- khoa/phòng chỉ định
  add column nguoi_duyet  text,
  add column cap_nhat_luc timestamptz not null default now(),
  alter column file_path drop not null;             -- từ 0.6.0 app tự dựng phiếu và PDF từ số liệu, không cần tệp

create table phieu_ket_qua_ct (                      -- từng chỉ số của phiếu
  id                 bigint generated always as identity primary key,
  phieu_ket_qua_id   uuid not null references phieu_ket_qua on delete cascade,
  thu_tu             int not null default 0,
  nhom               text,                          -- nhóm xét nghiệm (Huyết học, Sinh hóa…)
  ma_xn              text,                          -- mã xét nghiệm trên LIS, khớp khi so sánh 2 lần
  ten_xn             text not null,
  ket_qua            text,
  don_vi             text,
  chi_so_binh_thuong text,
  muc                text check (muc in ('thap','cao','bat_thuong'))
);
create index on phieu_ket_qua_ct (phieu_ket_qua_id);

create table dm_xn_nhay_cam (                        -- xét nghiệm không hiện trên app: khớp mã, tên hoặc nhóm (không phân biệt hoa thường)
  id        bigint generated always as identity primary key,
  tu_khoa   text not null unique check (length(trim(tu_khoa)) >= 2),
  hoat_dong boolean not null default true,
  tao_luc   timestamptz not null default now()
);
insert into dm_xn_nhay_cam (tu_khoa) values ('HIV');

create table otp_phien (                             -- phiên đăng nhập mở bằng OTP; chỉ edge function ghi
  session_id    uuid primary key,
  nguoi         uuid not null references auth.users on delete cascade,
  so_dien_thoai text not null,
  luc           timestamptz not null default now()
);

create table xem_ket_qua_log (                       -- ai xem phiếu nào lúc nào
  id               bigint generated always as identity primary key,
  nguoi            uuid not null,
  ma_bn_his        text not null,
  phieu_ket_qua_id uuid,
  luc              timestamptz not null default now()
);

alter table nguoi_benh enable row level security;
alter table nguoi_benh_sdt enable row level security;
alter table phieu_ket_qua_ct enable row level security;
alter table dm_xn_nhay_cam enable row level security;
alter table otp_phien enable row level security;
alter table xem_ket_qua_log enable row level security;
-- Khách không đọc thẳng các bảng này, chỉ qua ket_qua_nguoi_ds() và ket_qua_mo(). Không bảng nào cho ghi thẳng.
create policy doc on dm_xn_nhay_cam for select to authenticated using (co_vai_tro(array['quan_tri']));
create policy doc on xem_ket_qua_log for select to authenticated using (co_vai_tro(array['quan_tri']));

-- ============ 2. Hàm phụ ============
create or replace function sdt_chuan(p text) returns text language sql immutable as $$
  select case when v ~ '^0[35789][0-9]{8}$' then v end
  from (select regexp_replace(regexp_replace(coalesce(p, ''), '[\s.()-]', '', 'g'), '^\+?84', '0') v) x
$$;

create or replace function xn_la_nhay_cam(p_ma text, p_ten text, p_nhom text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dm_xn_nhay_cam d where d.hoat_dong
    and (coalesce(p_ma, '') ilike '%' || d.tu_khoa || '%' or coalesce(p_ten, '') ilike '%' || d.tu_khoa || '%'
         or coalesce(p_nhom, '') ilike '%' || d.tu_khoa || '%'))
$$;

-- Phiếu được hiện cho khách: đã duyệt và còn ít nhất 1 chỉ số không nhạy cảm.
create or replace function phieu_duoc_hien(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from phieu_ket_qua p join phieu_ket_qua_ct c on c.phieu_ket_qua_id = p.id
    where p.id = p_id and p.da_ky and not xn_la_nhay_cam(c.ma_xn, c.ten_xn, c.nhom))
$$;

-- SĐT đã xác nhận OTP của phiên đang dùng; phiên mở bằng SĐT + ngày sinh hoặc mật khẩu trả null.
create or replace function ket_qua_sdt_cua_toi() returns text
language sql stable security definer set search_path = public as $$
  select o.so_dien_thoai from otp_phien o
  where o.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid and o.nguoi = auth.uid()
$$;

revoke all on function xn_la_nhay_cam(text, text, text), phieu_duoc_hien(uuid), ket_qua_sdt_cua_toi() from public, anon, authenticated;

-- ============ 3. Khách đọc ============
-- Danh sách người gắn với SĐT của phiên. Phiên chưa qua OTP: can_otp = true kèm SĐT để gửi mã.
create or replace function ket_qua_nguoi_ds() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_sdt text := ket_qua_sdt_cua_toi();
begin
  if auth.uid() is null then raise exception 'Chưa đăng nhập'; end if;
  if v_sdt is null then
    return jsonb_build_object('can_otp', true, 'so_dien_thoai',
      coalesce((select so_dien_thoai from khach_hang where id = auth.uid()),
               sdt_chuan((select raw_user_meta_data ->> 'so_dien_thoai' from auth.users where id = auth.uid()))));
  end if;
  return jsonb_build_object('can_otp', false, 'so_dien_thoai', v_sdt, 'nguoi', coalesce((
    select jsonb_agg(jsonb_build_object('ma_bn_his', n.ma_bn_his, 'ho_ten', n.ho_ten,
             'nam_sinh', coalesce(n.nam_sinh, extract(year from n.ngay_sinh)::int), 'gioi_tinh', n.gioi_tinh,
             'so_phieu', x.so_phieu, 'ngay_gan_nhat', x.ngay_gan_nhat)
           order by n.ho_ten, coalesce(n.nam_sinh, extract(year from n.ngay_sinh)::int), n.ma_bn_his)
    from nguoi_benh_sdt s join nguoi_benh n on n.ma_bn_his = s.ma_bn_his
    cross join lateral (select count(*) so_phieu, max(p.ngay_ket_qua) ngay_gan_nhat from phieu_ket_qua p
                        where p.ma_bn_his = n.ma_bn_his and phieu_duoc_hien(p.id)) x
    where s.so_dien_thoai = v_sdt and x.so_phieu > 0), '[]'));
end $$;

-- Mở kết quả của một người: danh sách mọi phiếu (mới nhất trước) và chi tiết phiếu được chọn.
-- p_phieu_ids trống: phiếu gần nhất. Tối đa 2 phiếu (so sánh 2 lần). Mỗi phiếu mở ghi xem_ket_qua_log.
create or replace function ket_qua_mo(p_ma_bn_his text, p_phieu_ids uuid[] default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sdt text := ket_qua_sdt_cua_toi(); v_chon uuid[]; v_ds jsonb;
begin
  if v_sdt is null then raise exception 'Cần xác nhận số điện thoại'; end if;
  if not exists (select 1 from nguoi_benh_sdt where so_dien_thoai = v_sdt and ma_bn_his = p_ma_bn_his) then
    raise exception 'Không xem được kết quả này'; end if;
  if coalesce(cardinality(p_phieu_ids), 0) > 2 then raise exception 'Chỉ so sánh được 2 lần'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'ngay_ket_qua', p.ngay_ket_qua, 'lay_mau_luc', p.lay_mau_luc,
           'noi_chi_dinh', p.noi_chi_dinh) order by p.ngay_ket_qua desc, p.lay_mau_luc desc nulls last, p.tao_luc desc), '[]')
    into v_ds from phieu_ket_qua p where p.ma_bn_his = p_ma_bn_his and phieu_duoc_hien(p.id);

  if p_phieu_ids is null or cardinality(p_phieu_ids) = 0 then
    v_chon := case when jsonb_array_length(v_ds) > 0 then array[(v_ds -> 0 ->> 'id')::uuid] else '{}' end;
  else
    select coalesce(array_agg(p.id), '{}') into v_chon from phieu_ket_qua p
    where p.id = any(p_phieu_ids) and p.ma_bn_his = p_ma_bn_his and phieu_duoc_hien(p.id);
  end if;

  insert into xem_ket_qua_log (nguoi, ma_bn_his, phieu_ket_qua_id) select auth.uid(), p_ma_bn_his, unnest(v_chon);

  return jsonb_build_object(
    'nguoi', (select jsonb_build_object('ho_ten', n.ho_ten, 'ngay_sinh', n.ngay_sinh,
               'nam_sinh', coalesce(n.nam_sinh, extract(year from n.ngay_sinh)::int), 'gioi_tinh', n.gioi_tinh)
              from nguoi_benh n where n.ma_bn_his = p_ma_bn_his),
    'phieu_ds', v_ds,
    'phieu', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'ngay_ket_qua', p.ngay_ket_qua, 'lay_mau_luc', p.lay_mau_luc,
               'duyet_luc', p.duyet_luc, 'noi_chi_dinh', p.noi_chi_dinh, 'nguoi_duyet', p.nguoi_duyet, 'ma_phieu_lis', p.ma_phieu_lis,
               'chi_so', (select coalesce(jsonb_agg(jsonb_build_object('nhom', c.nhom, 'ma_xn', c.ma_xn, 'ten_xn', c.ten_xn, 'ket_qua', c.ket_qua,
                            'don_vi', c.don_vi, 'chi_so_binh_thuong', c.chi_so_binh_thuong, 'muc', c.muc) order by c.thu_tu, c.id), '[]')
                          from phieu_ket_qua_ct c where c.phieu_ket_qua_id = p.id and not xn_la_nhay_cam(c.ma_xn, c.ten_xn, c.nhom)))
             order by p.ngay_ket_qua desc, p.lay_mau_luc desc nulls last)
             from phieu_ket_qua p where p.id = any(v_chon)), '[]'));
end $$;

revoke all on function ket_qua_nguoi_ds(), ket_qua_mo(text, uuid[]) from public, anon;
grant execute on function ket_qua_nguoi_ds(), ket_qua_mo(text, uuid[]) to authenticated;

-- ============ 4. Cầu nối ghi (chỉ khoá service) ============
-- p_ds: mảng phiếu LIS. Mỗi phiếu: ma_bn_his, ho_ten, ngay_sinh, nam_sinh, gioi_tinh (nam|nu), so_dien_thoai, ma_phieu_lis,
--   ngay_ket_qua, lay_mau_luc, duyet_luc, noi_chi_dinh, nguoi_duyet, da_duyet, chi_so: [{thu_tu, nhom, ma_xn, ten_xn, ket_qua,
--   don_vi, chi_so_binh_thuong, muc (thap|cao|bat_thuong)}]. Phiếu đã có (cùng ma_phieu_lis) thì ghi đè cả chỉ số (LIS sửa kết quả).
-- Trả { da_luu, bo_qua_khong_sdt, loi: [{ma_phieu_lis, loi}] }. Một phiếu lỗi không làm hỏng các phiếu khác.
create or replace function ket_qua_nap(p_ds jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_p jsonb; v_ma text; v_sdt text; v_id uuid; v_luu int := 0; v_bo int := 0; v_loi jsonb := '[]';
begin
  if jsonb_typeof(p_ds) <> 'array' then raise exception 'Dữ liệu phải là mảng phiếu'; end if;
  for v_p in select * from jsonb_array_elements(p_ds) loop
    begin
      v_ma := nullif(trim(v_p ->> 'ma_bn_his'), '');
      if v_ma is null or nullif(trim(v_p ->> 'ma_phieu_lis'), '') is null then raise exception 'Thiếu mã BN hoặc số phiếu'; end if;
      v_sdt := sdt_chuan(v_p ->> 'so_dien_thoai');
      if v_sdt is null and not exists (select 1 from nguoi_benh_sdt where ma_bn_his = v_ma) then
        v_bo := v_bo + 1; continue;
      end if;
      insert into nguoi_benh (ma_bn_his, ho_ten, ngay_sinh, nam_sinh, gioi_tinh)
      values (v_ma, trim(v_p ->> 'ho_ten'), (v_p ->> 'ngay_sinh')::date,
              coalesce((v_p ->> 'nam_sinh')::int, extract(year from (v_p ->> 'ngay_sinh')::date)::int), nullif(v_p ->> 'gioi_tinh', ''))
      on conflict (ma_bn_his) do update set ho_ten = excluded.ho_ten, ngay_sinh = coalesce(excluded.ngay_sinh, nguoi_benh.ngay_sinh),
        nam_sinh = coalesce(excluded.nam_sinh, nguoi_benh.nam_sinh), gioi_tinh = coalesce(excluded.gioi_tinh, nguoi_benh.gioi_tinh),
        cap_nhat_luc = now();
      if v_sdt is not null then
        insert into nguoi_benh_sdt (ma_bn_his, so_dien_thoai) values (v_ma, v_sdt) on conflict do nothing;
      end if;
      insert into phieu_ket_qua (ma_bn_his, ma_phieu_lis, ngay_ket_qua, lay_mau_luc, duyet_luc, noi_chi_dinh, nguoi_duyet, da_ky)
      values (v_ma, trim(v_p ->> 'ma_phieu_lis'),
              coalesce((v_p ->> 'ngay_ket_qua')::date, ((v_p ->> 'duyet_luc')::timestamptz at time zone 'Asia/Ho_Chi_Minh')::date),
              (v_p ->> 'lay_mau_luc')::timestamptz, (v_p ->> 'duyet_luc')::timestamptz, v_p ->> 'noi_chi_dinh', v_p ->> 'nguoi_duyet',
              coalesce((v_p ->> 'da_duyet')::boolean, false))
      on conflict (ma_phieu_lis) do update set ma_bn_his = excluded.ma_bn_his, ngay_ket_qua = excluded.ngay_ket_qua,
        lay_mau_luc = excluded.lay_mau_luc, duyet_luc = excluded.duyet_luc, noi_chi_dinh = excluded.noi_chi_dinh,
        nguoi_duyet = excluded.nguoi_duyet, da_ky = excluded.da_ky, cap_nhat_luc = now()
      returning id into v_id;
      delete from phieu_ket_qua_ct where phieu_ket_qua_id = v_id;
      insert into phieu_ket_qua_ct (phieu_ket_qua_id, thu_tu, nhom, ma_xn, ten_xn, ket_qua, don_vi, chi_so_binh_thuong, muc)
      select v_id, coalesce((c ->> 'thu_tu')::int, o::int), c ->> 'nhom', c ->> 'ma_xn', trim(c ->> 'ten_xn'), c ->> 'ket_qua',
             c ->> 'don_vi', c ->> 'chi_so_binh_thuong', nullif(c ->> 'muc', '')
      from jsonb_array_elements(coalesce(v_p -> 'chi_so', '[]')) with ordinality t(c, o);
      v_luu := v_luu + 1;
    exception when others then
      v_loi := v_loi || jsonb_build_object('ma_phieu_lis', v_p ->> 'ma_phieu_lis', 'loi', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('da_luu', v_luu, 'bo_qua_khong_sdt', v_bo, 'loi', v_loi);
end $$;
revoke all on function ket_qua_nap(jsonb) from public, anon, authenticated;
grant execute on function ket_qua_nap(jsonb) to service_role;

-- ============ HOÀN TÁC ============
-- drop function ket_qua_nap(jsonb); drop function ket_qua_mo(text, uuid[]); drop function ket_qua_nguoi_ds();
-- drop function ket_qua_sdt_cua_toi(); drop function phieu_duoc_hien(uuid); drop function xn_la_nhay_cam(text, text, text); drop function sdt_chuan(text);
-- drop table xem_ket_qua_log, otp_phien, dm_xn_nhay_cam, phieu_ket_qua_ct, nguoi_benh_sdt, nguoi_benh;
-- alter table phieu_ket_qua drop column ma_phieu_lis, drop column lay_mau_luc, drop column duyet_luc, drop column noi_chi_dinh,
--   drop column nguoi_duyet, drop column cap_nhat_luc;   -- file_path để nullable cũng không hại; trước 0.6.0 chưa có dòng nào thiếu tệp
