-- 0.5.0 Đăng nhập nhân viên bằng tài khoản QLHC (19/12/2026)
-- Nhân viên nhập SĐT + mật khẩu QLHC; mật khẩu chỉ đi tới máy chủ QLHC. Edge function dang-nhap-nhan-vien
-- hỏi lại QLHC phiên đó của ai, đọc dòng nhân sự (view giao_tiep.nhan_su_xn bên QLHC, hoặc bảng thử
-- nguon_nhan_su_thu khi chưa nối QLHC), gọi nhan_vien_dong_bo() rồi cấp phiên XN.
-- Vai của một nhân viên = vai do QLHC cấp (4 quyền xn_*) + vai cấp trong app XN (nhận mẫu, bác sĩ, quản trị: bảng vai_noi_bo).
-- Thiết kế: docs/DANG_NHAP_NHAN_VIEN.md. Chạy một giao dịch (psql -1).

-- ============ 1. Nhân viên XN nhớ mình là ai bên QLHC ============
alter table nhan_vien
  add column nguon_id       uuid unique,          -- = nguoi_dung.id của QLHC; trống = tài khoản tạo trong XN (thử, nội bộ)
  add column ten_khoa_phong text,                 -- chép từ QLHC để hiện, không dùng làm khoá
  add column nguon_dang_lam boolean,              -- QLHC báo còn làm ở lần đối chiếu gần nhất
  add column dong_bo_luc    timestamptz;          -- lần cuối đối chiếu với QLHC

-- ============ 2. Quyền QLHC nào ứng với vai XN nào ============
-- Chỉ các vai có ở đây là "vai do QLHC cấp": mỗi lần đối chiếu, XN bật/tắt theo QLHC.
-- Vai không có ở đây (nhan_mau, bac_si, quan_tri) do quản trị XN cấp trong app (bảng vai_noi_bo).
create table dm_quyen_nguon (
  ma       text primary key check (ma ~ '^xn_[a-z_]+$'),
  vai_tro  text not null unique check (vai_tro in ('cham_soc','to_truong','lay_mau','ke_toan')),
  ten      text not null
);
insert into dm_quyen_nguon (ma, vai_tro, ten) values
  ('xn_to_truong', 'to_truong', 'Tổ trưởng'),
  ('xn_tu_van',    'cham_soc',  'Tư vấn (chăm sóc khách hàng)'),
  ('xn_lay_mau',   'lay_mau',   'Lấy mẫu'),
  ('xn_ke_toan',   'ke_toan',   'Kế toán đối chiếu');
alter table dm_quyen_nguon enable row level security;
create policy doc_dm on dm_quyen_nguon for select to authenticated using (true);

-- ============ 2b. Vai cấp trong app XN, theo người QLHC, có lịch sử ============
-- Gắn theo nguoi_dung_id của QLHC (nguon_id), nên cấp được cả cho người chưa từng đăng nhập XN.
-- Bỏ vai là đóng dòng (ket_thuc_luc, nguoi_ket_thuc), không xoá. Cách ghi giống nguoi_dung_quyen của QLHC 2.10.0.
create table vai_noi_bo (
  id              bigint generated always as identity primary key,
  nguon_id        uuid not null,
  vai_tro         text not null check (vai_tro in ('nhan_mau','bac_si','quan_tri')),
  cap_luc         timestamptz not null default now(),
  nguoi_cap       uuid references nhan_vien on delete set null,      -- trống = cấp lúc triển khai
  ket_thuc_luc    timestamptz check (ket_thuc_luc >= cap_luc),
  nguoi_ket_thuc  uuid references nhan_vien on delete set null
);
create unique index vai_noi_bo_dang_co on vai_noi_bo (nguon_id, vai_tro) where ket_thuc_luc is null;
alter table vai_noi_bo enable row level security;
create policy doc on vai_noi_bo for select to authenticated using (co_vai_tro(array['quan_tri']));

-- ============ 3. Nguồn nhân sự thử: đứng thay view giao_tiep.nhan_su_xn của QLHC ============
-- Đúng 8 cột, đúng tên và kiểu của view QLHC 2.10.0 (hàm giao_tiep.tinh_nhan_su_xn). Chỉ dùng khi cau_hinh_he_thong.nguon_nhan_su = 'thu'
-- và che_do_thu = '1'. Không chính sách nào: chỉ edge function (khoá service) đọc.
-- Bảng thử có cả người chưa có quyền xn_* nào (như khi view QLHC mở cho mọi nhân viên), để thử cấp vai trong app.
create table nguon_nhan_su_thu (
  nguoi_dung_id  uuid primary key,
  auth_id        uuid unique,                     -- tài khoản đăng nhập "QLHC giả" (email <SĐT>@bv.local trên auth của XN)
  ho_ten         text not null,
  so_dien_thoai  text,
  ten_khoa_phong text,
  dang_lam       boolean not null default true,
  vai            text[] not null default '{}',
  con_lam_xn     boolean generated always as (dang_lam and cardinality(vai) > 0) stored,
  -- 2 cột thêm của QLHC 2.11.0 (danh mục nghề nghiệp), được trống. App vẫn chạy khi view QLHC chưa có 2 cột này.
  nghe_nghiep_ma  text,
  ten_nghe_nghiep text
);
alter table nguon_nhan_su_thu enable row level security;

-- ============ 4. Nhật ký đối chiếu ============
create table nhan_vien_dong_bo_log (
  id            bigint generated always as identity primary key,
  luc           timestamptz not null default now(),
  nguon_id      uuid not null,
  nhan_vien_id  uuid references nhan_vien on delete set null,
  nguon_goi     text not null check (nguon_goi in ('dang_nhap','kiem_lai','dong_bo_dem')),
  duoc_vao      boolean not null,
  ly_do         text check (ly_do in ('chua_cap_vai','nghi_viec','khong_tim_thay')),
  vai_truoc     text[] not null default '{}',
  vai_sau       text[] not null default '{}'
);
create index on nhan_vien_dong_bo_log (nguon_id, luc desc);
alter table nhan_vien_dong_bo_log enable row level security;
create policy doc on nhan_vien_dong_bo_log for select to authenticated using (co_vai_tro(array['quan_tri']));

-- ============ 5. Cấu hình ============
-- nguon_nhan_su: 'thu' (bảng nguon_nhan_su_thu, chỉ chế độ thử) | 'qlhc' (view giao_tiep.nhan_su_xn của QLHC)
-- nv_xac_thuc_url / nv_xac_thuc_key: máy chủ giữ mật khẩu nhân viên và khoá CÔNG KHAI (anon) của nó.
--   Để trống = chính máy chủ XN (chế độ thử). Dùng thật: https://api-hanhchinh.benhviencaosudautieng.vn + khoá anon QLHC.
alter table cau_hinh_he_thong drop constraint cau_hinh_he_thong_khoa_check;
alter table cau_hinh_he_thong add constraint cau_hinh_he_thong_khoa_check
  check (khoa in ('che_do_thu','otp_kenh','nguon_nhan_su','nv_xac_thuc_url','nv_xac_thuc_key'));
insert into cau_hinh_he_thong (khoa, gia_tri) values ('nguon_nhan_su','thu'), ('nv_xac_thuc_url',''), ('nv_xac_thuc_key','');

-- ============ 6. Đối chiếu một người với dòng nhân sự của QLHC ============
-- p_nguon: một dòng của view nhan_su_xn dạng JSON (nguoi_dung_id, ho_ten, so_dien_thoai, ten_khoa_phong, dang_lam, vai).
--   Người không còn trong view: gửi {nguoi_dung_id, dang_lam: false, khong_tim_thay: true}.
-- p_tai_khoan_moi: id tài khoản auth vừa tạo cho người lần đầu vào XN. Trống mà cần tạo thì hàm trả can_tai_khoan = true.
-- Vai = vai ứng với quyền xn_* QLHC báo + vai_noi_bo đang có. Được vào khi QLHC báo còn làm và có ít nhất một vai.
-- Người lấy từ QLHC: nhan_vien_vai_tro là kết quả tính, mỗi lần đối chiếu ghi lại đúng bằng tập vai trên.
-- security definer: ghi nhan_vien, nhan_vien_vai_tro (không có chính sách ghi). Chỉ khoá service gọi được.
create or replace function nhan_vien_dong_bo(p_nguon jsonb, p_tai_khoan_moi uuid default null, p_nguon_goi text default 'dang_nhap')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_nguon_id   uuid := nullif(p_nguon->>'nguoi_dung_id', '')::uuid;
  v_dang_lam   boolean := coalesce((p_nguon->>'dang_lam')::boolean, false);
  v_vai        text[];
  v_nv         uuid;
  v_vai_truoc  text[] := '{}';
  v_vai_sau    text[];
  v_duoc_vao   boolean;
  v_ly_do      text;
begin
  if v_nguon_id is null then raise exception 'Thiếu nguoi_dung_id'; end if;
  if p_nguon_goi not in ('dang_nhap','kiem_lai','dong_bo_dem') then raise exception 'nguon_goi lạ: %', p_nguon_goi; end if;

  v_vai := case when v_dang_lam then array(
      select d.vai_tro from dm_quyen_nguon d
      where d.ma in (select jsonb_array_elements_text(case when jsonb_typeof(p_nguon->'vai') = 'array' then p_nguon->'vai' else '[]' end))
      union
      select n.vai_tro from vai_noi_bo n where n.nguon_id = v_nguon_id and n.ket_thuc_luc is null
      order by 1)
    else '{}' end;
  v_duoc_vao := v_dang_lam and cardinality(v_vai) > 0;
  v_ly_do := case when v_duoc_vao then null
                  when coalesce((p_nguon->>'khong_tim_thay')::boolean, false) then 'khong_tim_thay'
                  when not v_dang_lam then 'nghi_viec' else 'chua_cap_vai' end;

  select id into v_nv from nhan_vien where nguon_id = v_nguon_id for update;

  if v_nv is null then
    if not v_duoc_vao then
      insert into nhan_vien_dong_bo_log (nguon_id, nguon_goi, duoc_vao, ly_do) values (v_nguon_id, p_nguon_goi, false, v_ly_do);
      return jsonb_build_object('duoc_vao', false, 'ly_do', v_ly_do);
    end if;
    if p_tai_khoan_moi is null then return jsonb_build_object('duoc_vao', false, 'can_tai_khoan', true); end if;
    insert into nhan_vien (id, ho_ten, so_dien_thoai, ten_khoa_phong, nguon_id)
    values (p_tai_khoan_moi, coalesce(nullif(trim(p_nguon->>'ho_ten'), ''), 'Nhân viên'), p_nguon->>'so_dien_thoai', p_nguon->>'ten_khoa_phong', v_nguon_id);
    v_nv := p_tai_khoan_moi;
  else
    v_vai_truoc := array(select vai_tro from nhan_vien_vai_tro where nhan_vien_id = v_nv order by vai_tro);
    delete from nhan_vien_vai_tro where nhan_vien_id = v_nv and not (vai_tro = any(v_vai));
  end if;

  insert into nhan_vien_vai_tro (nhan_vien_id, vai_tro) select v_nv, unnest(v_vai) on conflict do nothing;

  update nhan_vien set
    ho_ten         = coalesce(nullif(trim(p_nguon->>'ho_ten'), ''), ho_ten),
    so_dien_thoai  = case when p_nguon ? 'so_dien_thoai' then p_nguon->>'so_dien_thoai' else so_dien_thoai end,
    ten_khoa_phong = case when p_nguon ? 'ten_khoa_phong' then p_nguon->>'ten_khoa_phong' else ten_khoa_phong end,
    nguon_dang_lam = v_dang_lam,
    hoat_dong      = v_duoc_vao,
    dong_bo_luc    = now()
  where id = v_nv;

  v_vai_sau := array(select vai_tro from nhan_vien_vai_tro where nhan_vien_id = v_nv order by vai_tro);
  insert into nhan_vien_dong_bo_log (nguon_id, nhan_vien_id, nguon_goi, duoc_vao, ly_do, vai_truoc, vai_sau)
  values (v_nguon_id, v_nv, p_nguon_goi, v_duoc_vao, v_ly_do, v_vai_truoc, v_vai_sau);

  return jsonb_build_object('duoc_vao', v_duoc_vao, 'ly_do', v_ly_do, 'nhan_vien_id', v_nv, 'vai', to_jsonb(v_vai_sau));
end $$;
revoke all on function nhan_vien_dong_bo(jsonb, uuid, text) from public, anon, authenticated;
grant execute on function nhan_vien_dong_bo(jsonb, uuid, text) to service_role;

-- ============ 7. Quản trị XN cấp, bỏ vai trong app cho một người QLHC ============
-- p_vai: tập vai muốn có (chỉ nhan_mau, bac_si, quan_tri). Vai bỏ thì đóng dòng; vai thêm thì thêm dòng.
-- Người đã có tài khoản XN: vai có tác dụng ngay (giữ nguyên vai do QLHC cấp). Chưa có: áp dụng ở lần đăng nhập đầu.
create or replace function vai_noi_bo_luu(p_nguon_id uuid, p_vai text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_muon  text[] := array(select distinct x from unnest(coalesce(p_vai, '{}')) x order by 1);
  v_nv    nhan_vien;
  v_vai   text[];
  v_doi   int := 0;
  v_so    int;
begin
  if not co_vai_tro(array['quan_tri']) then raise exception 'Chỉ quản trị app cấp vai'; end if;
  if p_nguon_id is null then raise exception 'Chưa chọn người'; end if;
  if exists (select 1 from unnest(v_muon) x where x not in ('nhan_mau','bac_si','quan_tri')) then
    raise exception 'Chỉ cấp trong app được vai Nhận mẫu, Bác sĩ, Quản trị. Các vai khác cấp ở phần mềm Quản lý hành chính';
  end if;
  if not ('quan_tri' = any(v_muon))
     and exists (select 1 from vai_noi_bo where nguon_id = p_nguon_id and vai_tro = 'quan_tri' and ket_thuc_luc is null)
     and not exists (select 1 from vai_noi_bo where nguon_id <> p_nguon_id and vai_tro = 'quan_tri' and ket_thuc_luc is null) then
    raise exception 'Không bỏ được vai Quản trị của quản trị cuối cùng';
  end if;

  update vai_noi_bo set ket_thuc_luc = now(), nguoi_ket_thuc = auth.uid()
   where nguon_id = p_nguon_id and ket_thuc_luc is null and not (vai_tro = any(v_muon));
  get diagnostics v_so = row_count; v_doi := v_doi + v_so;
  insert into vai_noi_bo (nguon_id, vai_tro, nguoi_cap)
  select p_nguon_id, x, auth.uid() from unnest(v_muon) x
   where not exists (select 1 from vai_noi_bo n where n.nguon_id = p_nguon_id and n.vai_tro = x and n.ket_thuc_luc is null);
  get diagnostics v_so = row_count; v_doi := v_doi + v_so;

  -- Đã có tài khoản XN: tính lại vai ngay, giữ vai QLHC cấp ở lần đối chiếu gần nhất
  select * into v_nv from nhan_vien where nguon_id = p_nguon_id for update;
  if found and v_doi > 0 then
    delete from nhan_vien_vai_tro where nhan_vien_id = v_nv.id and vai_tro in ('nhan_mau','bac_si','quan_tri') and not (vai_tro = any(v_muon));
    insert into nhan_vien_vai_tro (nhan_vien_id, vai_tro) select v_nv.id, unnest(v_muon) on conflict do nothing;
    v_vai := array(select vai_tro from nhan_vien_vai_tro where nhan_vien_id = v_nv.id order by vai_tro);
    update nhan_vien set hoat_dong = coalesce(nguon_dang_lam, false) and cardinality(v_vai) > 0 where id = v_nv.id;
  end if;
  return jsonb_build_object('so_thay_doi', v_doi, 'co_tai_khoan', v_nv.id is not null);
end $$;
revoke all on function vai_noi_bo_luu(uuid, text[]) from public, anon;
grant execute on function vai_noi_bo_luu(uuid, text[]) to authenticated;

-- Vai trong app và lịch sử cấp của mọi người (màn Quản trị, ghép với danh sách nhân sự QLHC). Chịu RLS (chỉ quản trị đọc được).
create or replace function vai_noi_bo_ds()
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('nguon_id', n.nguon_id, 'vai_tro', n.vai_tro, 'cap_luc', n.cap_luc,
           'nguoi_cap', nhan_vien_ten(n.nguoi_cap), 'ket_thuc_luc', n.ket_thuc_luc, 'nguoi_ket_thuc', nhan_vien_ten(n.nguoi_ket_thuc),
           'co_tai_khoan', exists (select 1 from nhan_vien v where v.nguon_id = n.nguon_id))
         order by n.nguon_id, n.cap_luc desc), '[]')
  from vai_noi_bo n
$$;
revoke all on function vai_noi_bo_ds() from public, anon;
grant execute on function vai_noi_bo_ds() to authenticated;

-- Lúc triển khai: cấp vai Quản trị đầu tiên (anh Duy Linh) theo nguoi_dung_id QLHC. Chỉ khi chưa có quản trị nào. Chỉ khoá service.
create or replace function vai_noi_bo_cap_quan_tri_dau(p_nguon_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_nguon_id is null then raise exception 'Thiếu nguoi_dung_id'; end if;
  if exists (select 1 from vai_noi_bo where vai_tro = 'quan_tri' and ket_thuc_luc is null) then return false; end if;
  insert into vai_noi_bo (nguon_id, vai_tro) values (p_nguon_id, 'quan_tri');
  return true;
end $$;
revoke all on function vai_noi_bo_cap_quan_tri_dau(uuid) from public, anon, authenticated;
grant execute on function vai_noi_bo_cap_quan_tri_dau(uuid) to service_role;

-- HOÀN TÁC (trước đó tắt edge function dang-nhap-nhan-vien, nhan-vien-kiem-lai)
-- drop function vai_noi_bo_cap_quan_tri_dau(uuid); drop function vai_noi_bo_ds(); drop function vai_noi_bo_luu(uuid, text[]);
-- drop function nhan_vien_dong_bo(jsonb, uuid, text);
-- delete from cau_hinh_he_thong where khoa in ('nguon_nhan_su','nv_xac_thuc_url','nv_xac_thuc_key');
-- alter table cau_hinh_he_thong drop constraint cau_hinh_he_thong_khoa_check;
-- alter table cau_hinh_he_thong add constraint cau_hinh_he_thong_khoa_check check (khoa in ('che_do_thu','otp_kenh'));
-- drop table nhan_vien_dong_bo_log, vai_noi_bo, nguon_nhan_su_thu, dm_quyen_nguon;
-- alter table nhan_vien drop column dong_bo_luc, drop column nguon_dang_lam, drop column ten_khoa_phong, drop column nguon_id;
-- Nhân viên đã tạo từ QLHC (email <nguon_id>@nv.xn.local) vẫn còn trong nhan_vien, không vào được nữa vì không còn hàm cấp phiên.
