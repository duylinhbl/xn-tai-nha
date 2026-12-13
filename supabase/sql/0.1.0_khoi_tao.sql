-- 0.1.0 Khởi tạo CSDL app Xét nghiệm tại nhà (13/12/2026)
-- Quy ước tên: docs/QUY_UOC.md mục 3. Giải thích từng bảng: docs/CSDL.md.
-- HOÀN TÁC (chỉ trên máy làm thử, xoá sạch dữ liệu): xem cuối tệp.

-- ============ 1. Danh mục ============
create table dm_dich_vu (
  id          bigint generated always as identity primary key,
  ma_his      text not null unique,                 -- mã dịch vụ trong HIS
  ten         text not null,
  nhom        text not null check (nhom in ('thuong_quy','tam_soat','cao_cap')),
  don_gia     numeric(12,0) not null check (don_gia >= 0),   -- cột Giá DV của HIS
  can_tu_van  boolean not null default false,       -- phải có bác sĩ tư vấn trước (NIPT…)
  hoat_dong   boolean not null default true,
  sua_luc     timestamptz not null default now()
);

create table dm_cau_hoi_suc_khoe (
  id          bigint generated always as identity primary key,
  thu_tu      int not null,
  noi_dung    text not null,
  kieu        text not null check (kieu in ('co_khong','chon_mot','chon_nhieu','nhap_chu')),
  lua_chon    jsonb not null default '[]',
  la_bat_buoc boolean not null default true,
  hoat_dong   boolean not null default true
);

create table dm_dieu_khoan (                         -- nội dung đồng ý xử lý dữ liệu, mỗi lần sửa là 1 phiên bản mới
  id          bigint generated always as identity primary key,
  phien_ban   text not null unique,
  noi_dung    text not null,
  hieu_luc_luc timestamptz not null default now()
);

create table cau_hinh_phu_thu (                      -- mỗi dòng bất biến; đổi tỷ lệ = thêm dòng mới
  id                    bigint generated always as identity primary key,
  ty_le_phu_thu         numeric(5,2) not null,       -- 20
  ty_le_nguoi_thuc_hien numeric(5,2) not null,       -- 14
  ty_le_bac_si          numeric(5,2) not null,       -- 6
  so_gio_cho_phan_hoi   int not null default 24,
  ap_dung_tu            timestamptz not null default now(),
  nguoi_tao             uuid references auth.users,
  check (ty_le_nguoi_thuc_hien + ty_le_bac_si = ty_le_phu_thu)
);

-- ============ 2. Con người ============
create table nhan_vien (
  id            uuid primary key references auth.users on delete cascade,
  ho_ten        text not null,
  so_dien_thoai text,
  hoat_dong     boolean not null default true,
  tao_luc       timestamptz not null default now()
);

create table nhan_vien_vai_tro (
  nhan_vien_id uuid not null references nhan_vien on delete cascade,
  vai_tro      text not null check (vai_tro in ('cham_soc','to_truong','lay_mau','nhan_mau','bac_si','ke_toan','quan_tri')),
  primary key (nhan_vien_id, vai_tro)
);

create table khach_hang (
  id            uuid primary key references auth.users on delete cascade,
  ho_ten        text not null,
  ngay_sinh     date not null,
  gioi_tinh     text not null check (gioi_tinh in ('nam','nu')),
  so_dien_thoai text not null unique,
  so_cccd       text,
  dia_chi       text not null,
  tao_luc       timestamptz not null default now()
);

create table khach_hang_dong_y (
  id             bigint generated always as identity primary key,
  khach_hang_id  uuid not null references khach_hang on delete cascade,
  dieu_khoan_id  bigint not null references dm_dieu_khoan,
  dong_y_luc     timestamptz not null default now(),
  unique (khach_hang_id, dieu_khoan_id)
);

-- ============ 3. Lịch đặt (1 lần lấy mẫu tại nhà) ============
create sequence lich_dat_so_seq;

create table lich_dat (
  id                   uuid primary key default gen_random_uuid(),
  ma_lich              text not null unique,         -- XN2612-00001, ghi lên ống mẫu
  khach_hang_id        uuid not null references khach_hang,
  dia_chi_lay_mau      text not null,
  ngay_hen             date not null,
  buoi_hen             text not null check (buoi_hen in ('sang','chieu')),
  ghi_chu_khach        text,
  ghi_chu_cham_soc     text,
  trang_thai           text not null default 'cho_goi' check (trang_thai in
    ('cho_goi','da_xac_nhan','da_phan_viec','da_nhan_viec','da_chot_dv','da_thu_tien','da_lay_mau','da_giao_mau','da_nhan_mau','huy')),
  nguoi_cham_soc       uuid references nhan_vien,
  nguoi_lay_mau        uuid references nhan_vien,   -- = người thực hiện, hưởng phần người thực hiện
  nguoi_nhan_mau       uuid references nhan_vien,
  ma_bn_his            text,                         -- khoá khớp kết quả LIS
  cau_hinh_phu_thu_id  bigint references cau_hinh_phu_thu,  -- chốt lúc khách xác nhận
  tien_xet_nghiem      numeric(12,0) not null default 0,
  tien_phu_thu         numeric(12,0) not null default 0,
  tong_tien            numeric(12,0) generated always as (tien_xet_nghiem + tien_phu_thu) stored,
  la_khoa_dich_vu      boolean not null default false,
  kieu_khach_xac_nhan  text check (kieu_khach_xac_nhan in ('tren_may_khach','ky_tren_may_nv')),
  chu_ky_file_path     text,
  tao_luc              timestamptz not null default now(),
  sua_luc              timestamptz not null default now()
);
create index on lich_dat (khach_hang_id);
create index on lich_dat (trang_thai, ngay_hen);
create index on lich_dat (nguoi_lay_mau);
create index on lich_dat (ma_bn_his);

create table lich_dat_dich_vu (
  id          bigint generated always as identity primary key,
  lich_dat_id uuid not null references lich_dat on delete cascade,
  dich_vu_id  bigint not null references dm_dich_vu,
  giai_doan   text not null check (giai_doan in ('khach_chon','du_kien','chot')),
  don_gia     numeric(12,0),                          -- chỉ giai đoạn chốt: giá lúc khách xác nhận
  unique (lich_dat_id, dich_vu_id, giai_doan),
  check ((giai_doan = 'chot') = (don_gia is not null))
);

create table lich_dat_tra_loi (                      -- DỮ LIỆU NHẠY CẢM: nhân viên chỉ đọc qua suc_khoe_xem()
  id          bigint generated always as identity primary key,
  lich_dat_id uuid not null references lich_dat on delete cascade,
  cau_hoi_id  bigint not null references dm_cau_hoi_suc_khoe,
  tra_loi     jsonb not null,
  unique (lich_dat_id, cau_hoi_id)
);

create table lich_dat_log (                          -- mọi bước, ai làm, lúc nào (kể cả mở khoá dịch vụ)
  id          bigint generated always as identity primary key,
  lich_dat_id uuid not null references lich_dat on delete cascade,
  luc         timestamptz not null default now(),
  nguoi_lam   uuid references auth.users,
  hanh_dong   text not null check (hanh_dong in
    ('dang_ky','xac_nhan','phan_viec','nhan_viec','chot_dv','mo_khoa_dv','thu_tien','xac_nhan_tien','lay_mau','giao_mau','nhan_mau','huy','sua')),
  ghi_chu     text
);
create index on lich_dat_log (lich_dat_id);
create index on lich_dat_log (hanh_dong, luc);

create table xem_suc_khoe_log (
  id          bigint generated always as identity primary key,
  lich_dat_id uuid not null references lich_dat on delete cascade,
  nguoi_xem   uuid not null references auth.users,
  luc         timestamptz not null default now()
);

-- ============ 4. Tiền, tư vấn, báo cáo ============
create table thanh_toan (
  id             uuid primary key default gen_random_uuid(),
  lich_dat_id    uuid not null references lich_dat,
  loai           text not null default 'thu' check (loai in ('thu','hoan')),
  hinh_thuc      text not null check (hinh_thuc in ('qr','tien_mat')),
  so_tien        numeric(12,0) not null check (so_tien > 0),
  trang_thai     text not null default 'cho_xac_nhan' check (trang_thai in ('cho_xac_nhan','da_xac_nhan','huy')),
  nguoi_thu      uuid references nhan_vien,
  thu_luc        timestamptz not null default now(),
  nguoi_xac_nhan uuid references nhan_vien,           -- Kế toán xác nhận tiền về
  xac_nhan_luc   timestamptz,
  ghi_chu        text
);
create index on thanh_toan (lich_dat_id);

create table tu_van (
  id             uuid primary key default gen_random_uuid(),
  lich_dat_id    uuid not null references lich_dat,
  nguoi_tu_van   uuid references nhan_vien,           -- bác sĩ
  la_goi_them    boolean not null default false,     -- khách gọi thêm bác sĩ thứ hai, trả thêm
  tien_goi_them  numeric(12,0) not null default 0,
  yeu_cau_luc    timestamptz not null default now(),
  goi_luc        timestamptz,
  phan_hoi       text check (phan_hoi in ('hai_long','chua_hai_long')),
  phan_hoi_luc   timestamptz
);
create index on tu_van (lich_dat_id);

create table ky_bao_cao (
  id         bigint generated always as identity primary key,
  thang      date not null unique check (extract(day from thang) = 1),
  khoa_luc   timestamptz,
  nguoi_khoa uuid references nhan_vien
);

create table ky_bao_cao_ct (                         -- tiền hưởng từng lịch, chụp lúc khoá sổ
  id            bigint generated always as identity primary key,
  ky_bao_cao_id bigint not null references ky_bao_cao on delete cascade,
  lich_dat_id   uuid not null references lich_dat,
  nguoi_huong   uuid references nhan_vien,           -- null = bệnh viện giữ
  vai           text not null check (vai in ('thuc_hien','bac_si','benh_vien')),
  so_tien       numeric(12,0) not null,
  check ((vai = 'benh_vien') = (nguoi_huong is null))
);

-- ============ 5. Kết quả (kênh "Đọc KQXN lên app" ghi vào) ============
create table phieu_ket_qua (
  id            uuid primary key default gen_random_uuid(),
  ma_bn_his     text not null,
  lich_dat_id   uuid references lich_dat,
  ngay_ket_qua  date not null,
  file_path     text not null,
  da_ky         boolean not null default false,
  tao_luc       timestamptz not null default now()
);
create index on phieu_ket_qua (ma_bn_his);

-- ============ 6. Hệ thống ============
create table thong_bao (
  id          uuid primary key default gen_random_uuid(),
  nguoi_nhan  uuid not null references auth.users on delete cascade,
  tieu_de     text not null,
  noi_dung    text,
  lich_dat_id uuid references lich_dat on delete cascade,
  da_doc      boolean not null default false,
  tao_luc     timestamptz not null default now()
);
create index on thong_bao (nguoi_nhan, da_doc);

create table thiet_bi (                              -- đăng ký nhận thông báo đẩy
  id           bigint generated always as identity primary key,
  nguoi_so_huu uuid not null references auth.users on delete cascade,
  endpoint     text not null unique,
  khoa         jsonb not null,
  tao_luc      timestamptz not null default now()
);

create table otp_ma (                                -- chỉ hàm máy chủ (edge function) đọc/ghi
  id            bigint generated always as identity primary key,
  so_dien_thoai text not null,
  ma_bam        text not null,                       -- sha256, không lưu mã gốc
  kenh          text not null check (kenh in ('zalo','sms','gia')),
  het_han_luc   timestamptz not null,
  so_lan_sai    int not null default 0,
  da_dung       boolean not null default false,
  tao_luc       timestamptz not null default now()
);
create index on otp_ma (so_dien_thoai, tao_luc desc);

create table dang_nhap_log (                         -- sai 5 lần trong 15 phút thì khoá
  id            bigint generated always as identity primary key,
  so_dien_thoai text not null,
  thanh_cong    boolean not null,
  luc           timestamptz not null default now()
);
create index on dang_nhap_log (so_dien_thoai, luc desc);

create table loi_app (
  id         bigint generated always as identity primary key,
  luc        timestamptz not null default now(),
  nguoi      uuid,
  trang      text,
  thong_diep text,
  chi_tiet   text,
  da_xu_ly   boolean not null default false
);

-- ============ 7. Hàm phân quyền dùng chung ============
-- security definer vì đọc nhan_vien_vai_tro (bảng có RLS) bên trong chính sách RLS; chỉ trả quyền của người gọi.
create function vai_tro_cua_toi() returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(v.vai_tro), '{}') from nhan_vien_vai_tro v
  join nhan_vien n on n.id = v.nhan_vien_id where n.id = auth.uid() and n.hoat_dong
$$;
create function co_vai_tro(p_vai_tro text[]) returns boolean language sql stable security definer set search_path = public as $$
  select vai_tro_cua_toi() && p_vai_tro
$$;
-- Lịch tôi được dính tới (khách chủ lịch, hoặc nhân viên được giao).
create function duoc_xem_lich(p_lich_dat_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from lich_dat l where l.id = p_lich_dat_id and (
      l.khach_hang_id = auth.uid()
   or co_vai_tro(array['cham_soc','to_truong','nhan_mau','ke_toan','quan_tri'])
   or l.nguoi_lay_mau = auth.uid()
   or exists (select 1 from tu_van t where t.lich_dat_id = l.id and t.nguoi_tu_van = auth.uid())))
$$;
revoke all on function vai_tro_cua_toi(), co_vai_tro(text[]), duoc_xem_lich(uuid) from public, anon;
grant execute on function vai_tro_cua_toi(), co_vai_tro(text[]), duoc_xem_lich(uuid) to authenticated;

-- ============ 8. RLS: chỉ ĐỌC qua chính sách; GHI đi qua hàm SQL từng bước (tệp 0.2.0) ============
do $$ declare v_bang text; begin
  foreach v_bang in array array['dm_dich_vu','dm_cau_hoi_suc_khoe','dm_dieu_khoan','cau_hinh_phu_thu','nhan_vien','nhan_vien_vai_tro',
    'khach_hang','khach_hang_dong_y','lich_dat','lich_dat_dich_vu','lich_dat_tra_loi','lich_dat_log','xem_suc_khoe_log','thanh_toan',
    'tu_van','ky_bao_cao','ky_bao_cao_ct','phieu_ket_qua','thong_bao','thiet_bi','otp_ma','dang_nhap_log','loi_app'] loop
    execute format('alter table %I enable row level security', v_bang);
  end loop; end $$;

create policy doc_dm on dm_dich_vu for select to authenticated using (true);
create policy doc_dm on dm_cau_hoi_suc_khoe for select to authenticated using (true);
create policy doc_dm on dm_dieu_khoan for select to anon, authenticated using (true);
create policy doc_dm on cau_hinh_phu_thu for select to authenticated using (co_vai_tro(array['to_truong','ke_toan','quan_tri','lay_mau']));
create policy qt_ghi on dm_dich_vu for all to authenticated using (co_vai_tro(array['quan_tri'])) with check (co_vai_tro(array['quan_tri']));
create policy qt_ghi on dm_cau_hoi_suc_khoe for all to authenticated using (co_vai_tro(array['quan_tri'])) with check (co_vai_tro(array['quan_tri']));

create policy doc on nhan_vien for select to authenticated using (id = auth.uid() or vai_tro_cua_toi() <> '{}');
create policy doc on nhan_vien_vai_tro for select to authenticated using (nhan_vien_id = auth.uid() or vai_tro_cua_toi() <> '{}');

create policy doc on khach_hang for select to authenticated using (
  id = auth.uid()
  or co_vai_tro(array['cham_soc','to_truong','nhan_mau','ke_toan','quan_tri'])
  or exists (select 1 from lich_dat l where l.khach_hang_id = khach_hang.id and duoc_xem_lich(l.id)));
create policy doc on khach_hang_dong_y for select to authenticated using (khach_hang_id = auth.uid() or co_vai_tro(array['quan_tri']));

create policy doc on lich_dat for select to authenticated using (duoc_xem_lich(id));
create policy doc on lich_dat_dich_vu for select to authenticated using (duoc_xem_lich(lich_dat_id));
create policy doc on lich_dat_log for select to authenticated using (duoc_xem_lich(lich_dat_id) and vai_tro_cua_toi() <> '{}');
-- lich_dat_tra_loi: khách đọc của mình; nhân viên KHÔNG có chính sách đọc, phải qua suc_khoe_xem() (ghi nhật ký).
create policy doc on lich_dat_tra_loi for select to authenticated using (exists (select 1 from lich_dat l where l.id = lich_dat_id and l.khach_hang_id = auth.uid()));
create policy doc on xem_suc_khoe_log for select to authenticated using (co_vai_tro(array['quan_tri']));

create policy doc on thanh_toan for select to authenticated using (duoc_xem_lich(lich_dat_id));
create policy doc on tu_van for select to authenticated using (duoc_xem_lich(lich_dat_id));
create policy doc on ky_bao_cao for select to authenticated using (vai_tro_cua_toi() <> '{}');
create policy doc on ky_bao_cao_ct for select to authenticated using (nguoi_huong = auth.uid() or co_vai_tro(array['to_truong','ke_toan','quan_tri']));
create policy doc on phieu_ket_qua for select to authenticated using (
  da_ky and (exists (select 1 from lich_dat l where l.ma_bn_his = phieu_ket_qua.ma_bn_his and l.khach_hang_id = auth.uid())
       or co_vai_tro(array['nhan_mau','to_truong','quan_tri'])));
create policy doc on thong_bao for select to authenticated using (nguoi_nhan = auth.uid());
create policy doc on thiet_bi for select to authenticated using (nguoi_so_huu = auth.uid());
create policy ghi on thiet_bi for all to authenticated using (nguoi_so_huu = auth.uid()) with check (nguoi_so_huu = auth.uid());
create policy ghi on loi_app for insert to anon, authenticated with check (true);
create policy doc on loi_app for select to authenticated using (co_vai_tro(array['quan_tri']));
-- otp_ma, dang_nhap_log: không chính sách nào → chỉ edge function (khoá service) đụng tới.

-- ============ HOÀN TÁC ============
-- drop table if exists loi_app, dang_nhap_log, otp_ma, thiet_bi, thong_bao, phieu_ket_qua, ky_bao_cao_ct, ky_bao_cao, tu_van,
--   thanh_toan, xem_suc_khoe_log, lich_dat_log, lich_dat_tra_loi, lich_dat_dich_vu, lich_dat, khach_hang_dong_y, khach_hang,
--   nhan_vien_vai_tro, nhan_vien, cau_hinh_phu_thu, dm_dieu_khoan, dm_cau_hoi_suc_khoe, dm_dich_vu cascade;
-- drop sequence if exists lich_dat_so_seq; drop function if exists vai_tro_cua_toi(), co_vai_tro(text[]), duoc_xem_lich(uuid);
