-- 0.6.1 (29/12/2026), anh Linh chốt 29/12:
--  * Khách chỉ đăng nhập bằng SĐT + OTP. Bỏ đăng nhập bằng SĐT/mã lịch + ngày sinh (dễ trùng người).
--  * OTP chỉ hỏi ở máy mới. Máy đã xác nhận OTP được nhớ (bảng may_tin_cay): đăng xuất rồi vào lại trên máy đó không hỏi mã.
--    Hết hạn sau 180 ngày không dùng thì máy đó phải nhận mã lại.
--  * Xem kết quả không đòi OTP lần nữa: mọi phiên khách đều mở bằng OTP hoặc máy quen, nên bỏ bảng otp_phien.
--  * CCCD (cột cmt của LIS) chỉ để gom, không để đăng nhập: các mã BN cùng CCCD là một người, hiện chung dưới SĐT của mã có SĐT.
--    Phiếu không SĐT mà CCCD trùng mã BN đã có SĐT thì vẫn lưu; không SĐT, không CCCD khớp thì bỏ qua.
--  * Ẩn thêm giang mai.

-- ============ 1. Máy quen ============
create table may_tin_cay (                           -- một dòng = một máy đã nhập đúng OTP cho một SĐT; chỉ edge function đụng tới
  id            bigint generated always as identity primary key,
  so_dien_thoai text not null,
  ma_bam        text not null unique,                -- SHA-256 của mã máy; mã thật chỉ nằm trên máy khách
  tao_luc       timestamptz not null default now(),
  dung_luc      timestamptz not null default now()
);
create index on may_tin_cay (so_dien_thoai);
alter table may_tin_cay enable row level security;   -- không chính sách nào: chỉ khoá service

drop function if exists ket_qua_sdt_cua_toi();
drop table if exists otp_phien;

-- ============ 2. CCCD và từ khoá nhạy cảm ============
alter table nguoi_benh add column so_cccd text check (so_cccd ~ '^[0-9]{12}$');
create index on nguoi_benh (so_cccd);
insert into dm_xn_nhay_cam (tu_khoa) values ('giang mai'), ('syphilis'), ('TPHA'), ('RPR'), ('VDRL'), ('treponema') on conflict do nothing;

create or replace function cccd_chuan(p text) returns text language sql immutable as $$
  select case when v ~ '^[0-9]{12}$' then v end from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') v) x
$$;

-- SĐT của khách đang đăng nhập (hồ sơ khách hoặc tài khoản tạo lúc OTP). Nhân viên không có.
create or replace function ket_qua_sdt_cua_toi() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select so_dien_thoai from khach_hang where id = auth.uid()),
                  sdt_chuan((select raw_user_meta_data ->> 'so_dien_thoai' from auth.users where id = auth.uid())))
  where not exists (select 1 from nhan_vien where id = auth.uid())
$$;

-- Mọi mã BN thuộc SĐT: mã có cặp SĐT, cộng các mã cùng CCCD với những mã đó. nhom = CCCD (hoặc chính mã BN khi không có CCCD).
create or replace function ket_qua_ma_bn_cua_sdt(p_sdt text) returns table (ma_bn_his text, nhom text)
language sql stable security definer set search_path = public as $$
  with goc as (select n.ma_bn_his, n.so_cccd from nguoi_benh_sdt s join nguoi_benh n on n.ma_bn_his = s.ma_bn_his where s.so_dien_thoai = p_sdt)
  select g.ma_bn_his, coalesce(g.so_cccd, g.ma_bn_his) from goc g
  union
  select n.ma_bn_his, n.so_cccd from nguoi_benh n where n.so_cccd in (select so_cccd from goc where so_cccd is not null)
$$;
revoke all on function ket_qua_sdt_cua_toi(), ket_qua_ma_bn_cua_sdt(text) from public, anon, authenticated;

-- ============ 3. Khách đọc ============
-- Danh sách người: mỗi người = một nhóm CCCD (hoặc một mã BN không CCCD). ma_bn_his là mã đại diện để mở.
create or replace function ket_qua_nguoi_ds() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_sdt text := ket_qua_sdt_cua_toi();
begin
  if auth.uid() is null then raise exception 'Chưa đăng nhập'; end if;
  return jsonb_build_object('so_dien_thoai', v_sdt, 'nguoi', coalesce((
    select jsonb_agg(jsonb_build_object('ma_bn_his', x.ma_dai_dien, 'ho_ten', x.ho_ten, 'nam_sinh', x.nam_sinh, 'gioi_tinh', x.gioi_tinh,
             'so_phieu', x.so_phieu, 'ngay_gan_nhat', x.ngay_gan_nhat) order by x.ho_ten, x.nam_sinh, x.ma_dai_dien)
    from (
      select m.nhom, min(m.ma_bn_his) ma_dai_dien,
             (array_agg(n.ho_ten order by n.cap_nhat_luc desc))[1] ho_ten,
             (array_agg(coalesce(n.nam_sinh, extract(year from n.ngay_sinh)::int) order by n.cap_nhat_luc desc))[1] nam_sinh,
             (array_agg(n.gioi_tinh order by n.cap_nhat_luc desc))[1] gioi_tinh,
             (select count(*) from phieu_ket_qua p where p.ma_bn_his = any(array_agg(m.ma_bn_his)) and phieu_duoc_hien(p.id)) so_phieu,
             (select max(p.ngay_ket_qua) from phieu_ket_qua p where p.ma_bn_his = any(array_agg(m.ma_bn_his)) and phieu_duoc_hien(p.id)) ngay_gan_nhat
      from ket_qua_ma_bn_cua_sdt(v_sdt) m join nguoi_benh n on n.ma_bn_his = m.ma_bn_his
      group by m.nhom) x
    where v_sdt is not null and x.so_phieu > 0), '[]'));
end $$;

-- Mở kết quả một người (theo mã đại diện): phiếu của mọi mã BN cùng nhóm, mới trước. p_phieu_ids trống: phiếu gần nhất; tối đa 2.
create or replace function ket_qua_mo(p_ma_bn_his text, p_phieu_ids uuid[] default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sdt text := ket_qua_sdt_cua_toi(); v_ma text[]; v_chon uuid[]; v_ds jsonb;
begin
  if coalesce(cardinality(p_phieu_ids), 0) > 2 then raise exception 'Chỉ so sánh được 2 lần'; end if;
  select array_agg(m.ma_bn_his) into v_ma from ket_qua_ma_bn_cua_sdt(v_sdt) m
  where m.nhom = (select k.nhom from ket_qua_ma_bn_cua_sdt(v_sdt) k where k.ma_bn_his = p_ma_bn_his);
  if v_sdt is null or v_ma is null then raise exception 'Không xem được kết quả này'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'ngay_ket_qua', p.ngay_ket_qua, 'lay_mau_luc', p.lay_mau_luc,
           'noi_chi_dinh', p.noi_chi_dinh) order by p.ngay_ket_qua desc, p.lay_mau_luc desc nulls last, p.tao_luc desc), '[]')
    into v_ds from phieu_ket_qua p where p.ma_bn_his = any(v_ma) and phieu_duoc_hien(p.id);

  if p_phieu_ids is null or cardinality(p_phieu_ids) = 0 then
    v_chon := case when jsonb_array_length(v_ds) > 0 then array[(v_ds -> 0 ->> 'id')::uuid] else '{}' end;
  else
    select coalesce(array_agg(p.id), '{}') into v_chon from phieu_ket_qua p
    where p.id = any(p_phieu_ids) and p.ma_bn_his = any(v_ma) and phieu_duoc_hien(p.id);
  end if;

  insert into xem_ket_qua_log (nguoi, ma_bn_his, phieu_ket_qua_id)
  select auth.uid(), p.ma_bn_his, p.id from phieu_ket_qua p where p.id = any(v_chon);

  return jsonb_build_object(
    'nguoi', (select jsonb_build_object('ho_ten', n.ho_ten, 'ngay_sinh', n.ngay_sinh,
               'nam_sinh', coalesce(n.nam_sinh, extract(year from n.ngay_sinh)::int), 'gioi_tinh', n.gioi_tinh)
              from nguoi_benh n where n.ma_bn_his = any(v_ma) order by n.cap_nhat_luc desc limit 1),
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

-- ============ 4. Cầu nối ghi: thêm so_cccd ============
-- Như 0.6.0, thêm trường so_cccd (cột cmt của LIS). Lưu phiếu khi: có SĐT; hoặc mã BN đã có cặp SĐT;
-- hoặc CCCD trùng một mã BN đã có cặp SĐT. Còn lại bỏ qua (bo_qua_khong_sdt).
create or replace function ket_qua_nap(p_ds jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_p jsonb; v_ma text; v_sdt text; v_cccd text; v_id uuid; v_luu int := 0; v_bo int := 0; v_loi jsonb := '[]';
begin
  if jsonb_typeof(p_ds) <> 'array' then raise exception 'Dữ liệu phải là mảng phiếu'; end if;
  for v_p in select * from jsonb_array_elements(p_ds) loop
    begin
      v_ma := nullif(trim(v_p ->> 'ma_bn_his'), '');
      if v_ma is null or nullif(trim(v_p ->> 'ma_phieu_lis'), '') is null then raise exception 'Thiếu mã BN hoặc số phiếu'; end if;
      v_sdt := sdt_chuan(v_p ->> 'so_dien_thoai');
      v_cccd := cccd_chuan(v_p ->> 'so_cccd');
      if v_sdt is null and not exists (select 1 from nguoi_benh_sdt where ma_bn_his = v_ma)
         and (v_cccd is null or not exists (select 1 from nguoi_benh n join nguoi_benh_sdt s on s.ma_bn_his = n.ma_bn_his where n.so_cccd = v_cccd)) then
        v_bo := v_bo + 1; continue;
      end if;
      insert into nguoi_benh (ma_bn_his, ho_ten, ngay_sinh, nam_sinh, gioi_tinh, so_cccd)
      values (v_ma, trim(v_p ->> 'ho_ten'), (v_p ->> 'ngay_sinh')::date,
              coalesce((v_p ->> 'nam_sinh')::int, extract(year from (v_p ->> 'ngay_sinh')::date)::int), nullif(v_p ->> 'gioi_tinh', ''), v_cccd)
      on conflict (ma_bn_his) do update set ho_ten = excluded.ho_ten, ngay_sinh = coalesce(excluded.ngay_sinh, nguoi_benh.ngay_sinh),
        nam_sinh = coalesce(excluded.nam_sinh, nguoi_benh.nam_sinh), gioi_tinh = coalesce(excluded.gioi_tinh, nguoi_benh.gioi_tinh),
        so_cccd = coalesce(excluded.so_cccd, nguoi_benh.so_cccd), cap_nhat_luc = now();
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
-- Tạo lại bảng otp_phien (mục 1 của 0.6.0_ket_qua_lis.sql), chạy lại mục 2, 3, 4 của tệp đó (hàm bản 0.6.0), rồi:
-- drop function ket_qua_ma_bn_cua_sdt(text); drop function cccd_chuan(text); drop table may_tin_cay;
-- delete from dm_xn_nhay_cam where tu_khoa in ('giang mai','syphilis','TPHA','RPR','VDRL','treponema');
-- alter table nguoi_benh drop column so_cccd;
