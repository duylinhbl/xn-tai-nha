-- 0.5.0 Bác sĩ gọi lại tư vấn (19/12/2026), theo thiết kế 04/12 và các điểm anh Linh chốt tối 19/12:
--  * Chỉ nhờ tư vấn khi đã có kết quả (phiếu đã ký). Khách chọn bác sĩ (người có vai bác sĩ) hoặc "bác sĩ nào cũng được",
--    viết câu hỏi, chọn hình thức (gọi điện, nhắn tin, video). App báo khách bác sĩ sẽ gọi lại; khách không có nút gọi.
--  * Bác sĩ chỉ nhận ca trong giờ hành chính (cấu hình: T2-T6 7:00-11:30, 13:00-17:00; thứ 7, chủ nhật có công tắc, mặc định tắt).
--    Khách nhờ ngoài giờ: app báo bác sĩ sẽ gọi trong giờ hành chính; thông báo cho bác sĩ đi vào đầu giờ làm.
--  * Ca chờ quá 120 phút tính theo giờ hành chính thì báo tổ trưởng để chuyển bác sĩ khác.
--  * Bác sĩ gọi 3 lần không liên lạc được: đóng ca, báo khách kèm thời điểm 3 lần gọi; 6% bệnh viện giữ.
--  * Phí: lần đầu nằm trong phụ thu 20%; 6% cho bác sĩ khi khách bấm Hài lòng hoặc không tương tác quá 24 giờ kể từ lúc
--    bác sĩ gọi xong; Chưa hài lòng hoặc không gọi được thì bệnh viện giữ. Gọi thêm bác sĩ khác: khách thấy số tiền,
--    đồng ý và trả xong (Kế toán xác nhận tiền về) mới chuyển cho bác sĩ; nội bộ 6% tiền xét nghiệm, chia theo phản hồi riêng.
-- Chạy sau 0.5.0_dang_nhap_nhan_vien.sql (sửa lại ràng buộc khoá cấu hình).

-- ============ 1. Bảng ============
alter table tu_van
  add column trang_thai       text not null default 'cho_goi'
                              check (trang_thai in ('cho_thanh_toan','cho_goi','da_tu_van','khong_lien_lac','huy')),
  add column hinh_thuc        text not null default 'goi' check (hinh_thuc in ('goi','nhan','video')),
  add column cau_hoi          text check (length(cau_hoi) <= 1000),          -- khách viết, chỉ bác sĩ của ca xem
  add column la_khach_chon    boolean not null default false,               -- khách chọn đích danh bác sĩ
  add column nhan_luc         timestamptz,                                  -- lúc ca có bác sĩ
  add column cho_tu_luc       timestamptz not null default now(),           -- mốc tính thời gian chờ (đặt lại khi chuyển, khi trả tiền xong)
  add column bao_bac_si_luc   timestamptz,                                  -- đã báo bác sĩ (ngoài giờ để trống, đầu giờ làm báo)
  add column bao_qua_han_luc  timestamptz,                                  -- đã báo tổ trưởng ca chờ quá lâu
  add column ket_thuc_luc     timestamptz;                                  -- lúc ca xong (đã tư vấn / không liên lạc được / hủy)
update tu_van set trang_thai = case when goi_luc is not null then 'da_tu_van' else 'cho_goi' end,
                  cho_tu_luc = yeu_cau_luc, nhan_luc = goi_luc, bao_bac_si_luc = yeu_cau_luc, ket_thuc_luc = goi_luc;
alter table tu_van drop constraint tu_van_phan_hoi_check;
alter table tu_van add constraint tu_van_phan_hoi_check check (phan_hoi in ('hai_long','chua_hai_long','khong_tuong_tac'));
create index on tu_van (trang_thai) where trang_thai in ('cho_thanh_toan','cho_goi');

-- Tiền gọi thêm bác sĩ đi chung bảng thanh toán, gắn ca tư vấn
alter table thanh_toan add column tu_van_id uuid references tu_van;
alter table lich_dat_log drop constraint lich_dat_log_hanh_dong_check;
alter table lich_dat_log add constraint lich_dat_log_hanh_dong_check check (hanh_dong in
  ('dang_ky','xac_nhan','phan_viec','nhan_viec','chot_dv','mo_khoa_dv','thu_tien','xac_nhan_tien','lay_mau','giao_mau','nhan_mau','huy','sua',
   'goi_them_bac_si','huy_goi_them_bac_si'));

-- Mỗi lần bác sĩ gọi: kết quả và ghi chú (đọc lại ở lần tư vấn sau)
create table tu_van_lan_goi (
  id          uuid primary key default gen_random_uuid(),
  tu_van_id   uuid not null references tu_van on delete cascade,
  nguoi_goi   uuid not null references nhan_vien,
  ket_qua     text not null check (ket_qua in ('da_tu_van','khong_lien_lac')),
  ghi_chu     text check (length(ghi_chu) <= 2000),
  goi_luc     timestamptz not null default now()
);
create index on tu_van_lan_goi (tu_van_id, goi_luc);

-- Ai mở hồ sơ khách nào, lúc nào
create table xem_ho_so_log (
  id             bigint generated always as identity primary key,
  luc            timestamptz not null default now(),
  khach_hang_id  uuid not null references khach_hang on delete cascade,
  tu_van_id      uuid references tu_van on delete set null,
  nguoi_xem      uuid not null references auth.users
);
create index on xem_ho_so_log (khach_hang_id, luc desc);

alter table tu_van_lan_goi enable row level security;
alter table xem_ho_so_log enable row level security;
create policy doc on tu_van_lan_goi for select to authenticated using (nguoi_goi = auth.uid() or co_vai_tro(array['to_truong','quan_tri']));
create policy doc on xem_ho_so_log for select to authenticated using (co_vai_tro(array['quan_tri']));

-- Thông báo trỏ tới ca tư vấn: bác sĩ chạm là mở ca
alter table thong_bao add column tu_van_id uuid references tu_van on delete cascade;
create or replace function thong_bao_ds()
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'tieu_de', tieu_de, 'noi_dung', noi_dung, 'lich_dat_id', lich_dat_id,
           'tu_van_id', tu_van_id, 'da_doc', da_doc, 'tao_luc', tao_luc) order by tao_luc desc), '[]')
  from (select * from thong_bao where nguoi_nhan = auth.uid() order by tao_luc desc limit 50) x
$$;

-- Cấu hình: thời gian chờ tối đa (phút giờ hành chính), số lần gọi tối đa, giờ hành chính, công tắc thứ 7 và chủ nhật
alter table cau_hinh_he_thong drop constraint cau_hinh_he_thong_khoa_check;
alter table cau_hinh_he_thong add constraint cau_hinh_he_thong_khoa_check
  check (khoa in ('che_do_thu','otp_kenh','nguon_nhan_su','nv_xac_thuc_url','nv_xac_thuc_key',
                  'tu_van_cho_toi_da_phut','tu_van_so_lan_goi','gio_lam_sang','gio_lam_chieu','lam_thu_7','lam_chu_nhat'));
insert into cau_hinh_he_thong (khoa, gia_tri) values
  ('tu_van_cho_toi_da_phut', '120'), ('tu_van_so_lan_goi', '3'),
  ('gio_lam_sang', '07:00-11:30'), ('gio_lam_chieu', '13:00-17:00'), ('lam_thu_7', '0'), ('lam_chu_nhat', '0');

-- ============ 2. Giờ hành chính ============
create or replace function cau_hinh_lay(p_khoa text, p_mac_dinh text) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select nullif(trim(gia_tri), '') from cau_hinh_he_thong where khoa = p_khoa), p_mac_dinh)
$$;
-- Các khung giờ làm của một ngày (giờ Việt Nam). Ngày nghỉ thì không có khung nào.
create or replace function khung_gio_lam(p_ngay date) returns setof tstzrange language plpgsql stable security definer set search_path = public as $$
declare v_khung text; v_tu time; v_den time; v_thu int := extract(isodow from p_ngay);
begin
  if v_thu = 6 and cau_hinh_lay('lam_thu_7', '0') <> '1' then return; end if;
  if v_thu = 7 and cau_hinh_lay('lam_chu_nhat', '0') <> '1' then return; end if;
  foreach v_khung in array array[cau_hinh_lay('gio_lam_sang', '07:00-11:30'), cau_hinh_lay('gio_lam_chieu', '13:00-17:00')] loop
    continue when v_khung !~ '^\d{1,2}:\d{2}-\d{1,2}:\d{2}$';
    v_tu := split_part(v_khung, '-', 1)::time; v_den := split_part(v_khung, '-', 2)::time;
    continue when v_den <= v_tu;
    return next tstzrange((p_ngay + v_tu) at time zone 'Asia/Ho_Chi_Minh', (p_ngay + v_den) at time zone 'Asia/Ho_Chi_Minh');
  end loop;
end $$;
create or replace function la_gio_hanh_chinh(p_luc timestamptz default now()) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from khung_gio_lam((p_luc at time zone 'Asia/Ho_Chi_Minh')::date) k where k @> p_luc)
$$;
-- Số phút giờ hành chính giữa hai mốc (tối đa 62 ngày)
create or replace function phut_gio_hanh_chinh(p_tu timestamptz, p_den timestamptz) returns int language sql stable security definer set search_path = public as $$
  select coalesce(floor(sum(extract(epoch from upper(k * tstzrange(p_tu, p_den)) - lower(k * tstzrange(p_tu, p_den)))) / 60), 0)::int
  from generate_series((p_tu at time zone 'Asia/Ho_Chi_Minh')::date,
                       least((p_den at time zone 'Asia/Ho_Chi_Minh')::date, (p_tu at time zone 'Asia/Ho_Chi_Minh')::date + 62), interval '1 day') g,
       khung_gio_lam(g::date) k
  where p_den > p_tu and k && tstzrange(p_tu, p_den)
$$;
-- Câu mô tả giờ hành chính để hiện cho khách, ví dụ "Thứ 2 đến thứ 6, 07h00 đến 11h30 và 13h00 đến 17h00"
create or replace function mo_ta_gio_hanh_chinh() returns text language sql stable security definer set search_path = public as $$
  select case when cau_hinh_lay('lam_chu_nhat', '0') = '1' and cau_hinh_lay('lam_thu_7', '0') = '1' then 'Thứ 2 đến chủ nhật'
              when cau_hinh_lay('lam_chu_nhat', '0') = '1' then 'Thứ 2 đến thứ 6 và chủ nhật'
              when cau_hinh_lay('lam_thu_7', '0') = '1' then 'Thứ 2 đến thứ 7' else 'Thứ 2 đến thứ 6' end || ', '
    || replace(replace(cau_hinh_lay('gio_lam_sang', '07:00-11:30'), ':', 'h'), '-', ' đến ') || ' và '
    || replace(replace(cau_hinh_lay('gio_lam_chieu', '13:00-17:00'), ':', 'h'), '-', ' đến ')
$$;
-- Cho app: đang trong giờ hay không, câu mô tả, hai công tắc
create or replace function gio_hanh_chinh() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('trong_gio', la_gio_hanh_chinh(now()), 'mo_ta', mo_ta_gio_hanh_chinh(),
    'gio_lam_sang', cau_hinh_lay('gio_lam_sang', '07:00-11:30'), 'gio_lam_chieu', cau_hinh_lay('gio_lam_chieu', '13:00-17:00'),
    'lam_thu_7', cau_hinh_lay('lam_thu_7', '0') = '1', 'lam_chu_nhat', cau_hinh_lay('lam_chu_nhat', '0') = '1')
$$;
-- Quản trị bật/tắt nhận tư vấn thứ 7, chủ nhật (chờ Ban lãnh đạo duyệt mới bật)
create or replace function gio_hanh_chinh_luu(p_lam_thu_7 boolean, p_lam_chu_nhat boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not co_vai_tro(array['quan_tri']) then raise exception 'Chỉ quản trị đổi ngày nhận tư vấn'; end if;
  update cau_hinh_he_thong set gia_tri = case when p_lam_thu_7 then '1' else '0' end, sua_luc = now() where khoa = 'lam_thu_7';
  update cau_hinh_he_thong set gia_tri = case when p_lam_chu_nhat then '1' else '0' end, sua_luc = now() where khoa = 'lam_chu_nhat';
end $$;

-- ============ 3. Hàm phụ (không cấp quyền gọi trực tiếp) ============
create or replace function la_bac_si_dang_lam(p_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from nhan_vien n join nhan_vien_vai_tro v on v.nhan_vien_id = n.id where n.id = p_id and n.hoat_dong and v.vai_tro = 'bac_si')
$$;
-- Bác sĩ đã tư vấn xong lịch này rồi (gọi thêm phải là bác sĩ khác)
create or replace function da_tu_van_lich(p_bac_si uuid, p_lich_dat_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tu_van where lich_dat_id = p_lich_dat_id and nguoi_tu_van = p_bac_si and trang_thai = 'da_tu_van')
$$;
-- Báo một ca cho bác sĩ: có bác sĩ thì báo người đó; ca chung thì báo mọi bác sĩ đang làm (trừ người đã tư vấn lịch này).
create or replace function tu_van_bao_bac_si(p_tu_van_id uuid, p_tieu_de text, p_noi_dung text) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into thong_bao (nguoi_nhan, tieu_de, noi_dung, tu_van_id)
  select n.id, p_tieu_de, p_noi_dung, t.id from tu_van t
  join nhan_vien n on (t.nguoi_tu_van is not null and n.id = t.nguoi_tu_van)
                   or (t.nguoi_tu_van is null and la_bac_si_dang_lam(n.id) and not da_tu_van_lich(n.id, t.lich_dat_id))
  where t.id = p_tu_van_id;
  update tu_van set bao_bac_si_luc = now() where id = p_tu_van_id;
end $$;
create or replace function tu_van_bao_ca_moi(p_tu_van_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_ma text; v_bs uuid;
begin
  select l.ma_lich, t.nguoi_tu_van into v_ma, v_bs from tu_van t join lich_dat l on l.id = t.lich_dat_id where t.id = p_tu_van_id;
  perform tu_van_bao_bac_si(p_tu_van_id, 'Khách chờ gọi lại: ' || v_ma,
    case when v_bs is not null then 'Khách chọn anh/chị tư vấn. Chạm để xem hồ sơ và gọi.' else 'Ca chung: bác sĩ nào nhận ca thì gọi cho khách.' end);
end $$;
-- Hồ sơ khách cho bác sĩ: họ tên, ngày sinh, giới, SĐT; 10 lịch gần nhất (dịch vụ đã chốt, ghi chú, phiếu kết quả đã ký);
-- các lần tư vấn trước kèm ghi chú bác sĩ. Không có CCCD, địa chỉ, câu trả lời sức khỏe, tiền.
create or replace function ho_so_khach_json(p_khach_hang_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'khach', (select jsonb_build_object('ho_ten', k.ho_ten, 'ngay_sinh', k.ngay_sinh, 'gioi_tinh', k.gioi_tinh, 'so_dien_thoai', k.so_dien_thoai)
              from khach_hang k where k.id = p_khach_hang_id),
    'lich', coalesce((select jsonb_agg(jsonb_build_object('ma_lich', l.ma_lich, 'ngay_hen', l.ngay_hen, 'trang_thai', l.trang_thai,
               'ghi_chu_khach', l.ghi_chu_khach, 'ghi_chu_cham_soc', l.ghi_chu_cham_soc,
               'dich_vu', coalesce((select jsonb_agg(v.ten order by v.nhom, v.ten) from lich_dat_dich_vu d join dm_dich_vu v on v.id = d.dich_vu_id
                                    where d.lich_dat_id = l.id and d.giai_doan = 'chot'), '[]'),
               'ket_qua', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'ngay_ket_qua', p.ngay_ket_qua, 'file_path', p.file_path) order by p.ngay_ket_qua desc)
                                    from phieu_ket_qua p where l.ma_bn_his is not null and p.ma_bn_his = l.ma_bn_his and p.da_ky), '[]'))
             order by l.ngay_hen desc, l.tao_luc desc)
           from (select * from lich_dat where khach_hang_id = p_khach_hang_id order by ngay_hen desc, tao_luc desc limit 10) l), '[]'),
    'tu_van_truoc', coalesce((select jsonb_agg(jsonb_build_object('ma_lich', l.ma_lich, 'goi_luc', g.goi_luc, 'ket_qua', g.ket_qua,
               'ghi_chu', g.ghi_chu, 'bac_si', nhan_vien_ten(g.nguoi_goi)) order by g.goi_luc desc)
           from tu_van_lan_goi g join tu_van t on t.id = g.tu_van_id join lich_dat l on l.id = t.lich_dat_id
           where l.khach_hang_id = p_khach_hang_id), '[]'))
$$;
revoke all on function cau_hinh_lay(text, text), khung_gio_lam(date), la_gio_hanh_chinh(timestamptz), phut_gio_hanh_chinh(timestamptz, timestamptz),
  mo_ta_gio_hanh_chinh(), la_bac_si_dang_lam(uuid), da_tu_van_lich(uuid, uuid), tu_van_bao_bac_si(uuid, text, text), tu_van_bao_ca_moi(uuid),
  ho_so_khach_json(uuid) from public, anon, authenticated;

-- ============ 4. Khách ============
-- Bác sĩ đang làm (người có vai bác sĩ), để khách chọn
create or replace function bac_si_ds()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'ho_ten', n.ho_ten) order by n.ho_ten), '[]')
  from nhan_vien n where la_bac_si_dang_lam(n.id)
$$;

-- Khách nhờ bác sĩ gọi lại. p_bac_si trống = bác sĩ nào cũng được (ca chung).
-- Lần đầu miễn phí. Gọi thêm (đã có một lần tư vấn xong): trả { can_dong_y, tien_goi_them }; đồng ý thì tạo khoản chờ Kế toán xác nhận.
drop function if exists tu_van_yeu_cau(uuid, boolean);
drop function if exists tu_van_yeu_cau(uuid, boolean, uuid);
create or replace function tu_van_yeu_cau(p_lich_dat_id uuid, p_dong_y_tra_them boolean default false, p_bac_si uuid default null,
                                          p_hinh_thuc text default 'goi', p_cau_hoi text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat; v_ch cau_hinh_phu_thu; v_them boolean; v_tien numeric := 0; v_id uuid; v_trong_gio boolean := la_gio_hanh_chinh(now());
begin
  select * into v_lich from lich_dat where id = p_lich_dat_id for update;
  if not found or v_lich.khach_hang_id is distinct from auth.uid() then raise exception 'Không tìm thấy lịch của anh/chị'; end if;
  if v_lich.ma_bn_his is null or not exists (select 1 from phieu_ket_qua p where p.ma_bn_his = v_lich.ma_bn_his and p.da_ky) then
    raise exception 'Có kết quả xét nghiệm rồi mới nhờ bác sĩ tư vấn được';
  end if;
  if exists (select 1 from tu_van where lich_dat_id = p_lich_dat_id and trang_thai in ('cho_thanh_toan','cho_goi')) then
    raise exception 'Anh/chị đang có một yêu cầu chờ bác sĩ gọi lại';
  end if;
  if p_hinh_thuc is null or p_hinh_thuc not in ('goi','nhan','video') then raise exception 'Hình thức tư vấn không hợp lệ'; end if;
  if length(p_cau_hoi) > 1000 then raise exception 'Câu hỏi dài quá, anh/chị viết gọn dưới 1.000 chữ'; end if;
  if p_bac_si is not null and not la_bac_si_dang_lam(p_bac_si) then raise exception 'Bác sĩ này hiện không nhận tư vấn, anh/chị chọn bác sĩ khác'; end if;
  v_them := exists (select 1 from tu_van where lich_dat_id = p_lich_dat_id and trang_thai = 'da_tu_van');
  if v_them then
    if p_bac_si is not null and da_tu_van_lich(p_bac_si, p_lich_dat_id) then raise exception 'Bác sĩ này đã tư vấn cho anh/chị, gọi thêm thì chọn bác sĩ khác'; end if;
    select * into v_ch from cau_hinh_phu_thu where id = v_lich.cau_hinh_phu_thu_id;
    v_tien := round(v_lich.tien_xet_nghiem * v_ch.ty_le_bac_si / 100);
    if not p_dong_y_tra_them then return jsonb_build_object('can_dong_y', true, 'tien_goi_them', v_tien); end if;
  end if;
  insert into tu_van (lich_dat_id, la_goi_them, tien_goi_them, nguoi_tu_van, la_khach_chon, nhan_luc, trang_thai, hinh_thuc, cau_hoi)
  values (p_lich_dat_id, v_them, v_tien, p_bac_si, p_bac_si is not null, case when p_bac_si is not null then now() end,
          case when v_them then 'cho_thanh_toan' else 'cho_goi' end, p_hinh_thuc, nullif(trim(p_cau_hoi), ''))
  returning id into v_id;
  if v_them then
    insert into thanh_toan (lich_dat_id, loai, hinh_thuc, so_tien, ghi_chu, tu_van_id)
    values (p_lich_dat_id, 'thu', 'qr', v_tien, 'Gọi thêm bác sĩ', v_id);
    perform lich_dat_ghi_log(p_lich_dat_id, 'goi_them_bac_si', v_tien::text);
    perform thong_bao_gui_vai_tro('ke_toan', 'Cần xác nhận tiền gọi thêm bác sĩ ' || v_lich.ma_lich,
      'Chuyển khoản QR ' || to_char(v_tien, 'FM999G999G999') || ' đ. Xác nhận xong app mới chuyển cho bác sĩ.', p_lich_dat_id);
  elsif v_trong_gio then
    perform tu_van_bao_ca_moi(v_id);
  end if;
  return jsonb_build_object('id', v_id, 'tien_goi_them', v_tien, 'cho_thanh_toan', v_them,
                            'trong_gio', v_trong_gio, 'gio_hanh_chinh', mo_ta_gio_hanh_chinh());
end $$;

-- Khách hủy yêu cầu gọi thêm khi chưa trả tiền
create or replace function tu_van_huy(p_tu_van_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_tv tu_van;
begin
  select t.* into v_tv from tu_van t join lich_dat l on l.id = t.lich_dat_id where t.id = p_tu_van_id and l.khach_hang_id = auth.uid() for update of t;
  if not found then raise exception 'Không tìm thấy yêu cầu tư vấn của anh/chị'; end if;
  if v_tv.trang_thai <> 'cho_thanh_toan' then raise exception 'Chỉ hủy được yêu cầu gọi thêm chưa trả tiền'; end if;
  update tu_van set trang_thai = 'huy', ket_thuc_luc = now() where id = p_tu_van_id;
  update thanh_toan set trang_thai = 'huy' where tu_van_id = p_tu_van_id and trang_thai = 'cho_xac_nhan';
  perform lich_dat_ghi_log(v_tv.lich_dat_id, 'huy_goi_them_bac_si', null);
end $$;

-- Khách đánh giá sau khi bác sĩ tư vấn xong: Hài lòng / Chưa hài lòng, trong 24 giờ (cau_hinh_phu_thu.so_gio_cho_phan_hoi)
create or replace function tu_van_phan_hoi(p_tu_van_id uuid, p_phan_hoi text)
returns void language plpgsql security definer set search_path = public as $$
declare v_tv tu_van; v_gio int;
begin
  select t.* into v_tv from tu_van t join lich_dat l on l.id = t.lich_dat_id where t.id = p_tu_van_id and l.khach_hang_id = auth.uid() for update of t;
  if not found then raise exception 'Không tìm thấy yêu cầu tư vấn của anh/chị'; end if;
  select c.so_gio_cho_phan_hoi into v_gio from lich_dat l join cau_hinh_phu_thu c on c.id = l.cau_hinh_phu_thu_id where l.id = v_tv.lich_dat_id;
  if v_tv.trang_thai <> 'da_tu_van' then raise exception 'Bác sĩ chưa tư vấn xong'; end if;
  if v_tv.phan_hoi is not null then raise exception 'Đã ghi nhận đánh giá cho lần tư vấn này'; end if;
  if v_tv.goi_luc + make_interval(hours => v_gio) < now() then raise exception 'Đã quá % giờ kể từ lúc bác sĩ tư vấn, không đánh giá được nữa', v_gio; end if;
  if p_phan_hoi not in ('hai_long','chua_hai_long') then raise exception 'Phản hồi không hợp lệ'; end if;
  update tu_van set phan_hoi = p_phan_hoi, phan_hoi_luc = now() where id = p_tu_van_id;
end $$;

-- ============ 5. Bác sĩ ============
-- Khách chờ gọi lại: ca của mình + ca chung chưa ai nhận (trừ lịch mình đã tư vấn); và ca của mình đã xong trong 7 ngày.
-- Ca chung chưa nhận chỉ hiện tên khách, không SĐT. Ca chờ trả tiền gọi thêm không hiện.
create or replace function tu_van_ds()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not co_vai_tro(array['bac_si']) then '[]'::jsonb else (select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'ma_lich', l.ma_lich, 'trang_thai', t.trang_thai, 'hinh_thuc', t.hinh_thuc, 'la_goi_them', t.la_goi_them,
    'yeu_cau_luc', t.yeu_cau_luc, 'cho_tu_luc', t.cho_tu_luc, 'goi_luc', t.goi_luc, 'ket_thuc_luc', t.ket_thuc_luc,
    'phan_hoi', t.phan_hoi, 'la_cua_toi', t.nguoi_tu_van = auth.uid(), 'la_ca_chung', t.nguoi_tu_van is null, 'la_khach_chon', t.la_khach_chon,
    'so_lan_khong_lien_lac', (select count(*) from tu_van_lan_goi g where g.tu_van_id = t.id and g.ket_qua = 'khong_lien_lac'),
    'khach', (select jsonb_build_object('ho_ten', k.ho_ten, 'so_dien_thoai', case when t.nguoi_tu_van = auth.uid() then k.so_dien_thoai end)
              from khach_hang k where k.id = l.khach_hang_id))
    order by t.trang_thai <> 'cho_goi', t.cho_tu_luc, t.ket_thuc_luc desc), '[]')
  from tu_van t join lich_dat l on l.id = t.lich_dat_id
  where (t.trang_thai = 'cho_goi' and (t.nguoi_tu_van = auth.uid() or (t.nguoi_tu_van is null and not da_tu_van_lich(auth.uid(), t.lich_dat_id))))
     or (t.nguoi_tu_van = auth.uid() and t.trang_thai in ('da_tu_van','khong_lien_lac') and t.ket_thuc_luc > now() - interval '7 days')) end
$$;

-- Bác sĩ nhận ca chung, chỉ trong giờ hành chính. Nhận rồi thì bác sĩ khác không thấy nữa.
create or replace function tu_van_nhan_ca(p_tu_van_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_tv tu_van;
begin
  if not co_vai_tro(array['bac_si']) then raise exception 'Chỉ bác sĩ nhận ca tư vấn'; end if;
  select * into v_tv from tu_van where id = p_tu_van_id for update;
  if not found or v_tv.trang_thai <> 'cho_goi' then raise exception 'Ca này không còn chờ bác sĩ'; end if;
  if v_tv.nguoi_tu_van is not null then
    if v_tv.nguoi_tu_van = auth.uid() then return; end if;
    raise exception 'Ca này đã có bác sĩ khác nhận';
  end if;
  if not la_gio_hanh_chinh(now()) then raise exception 'Ngoài giờ hành chính (%), chưa nhận ca được', mo_ta_gio_hanh_chinh(); end if;
  if da_tu_van_lich(auth.uid(), v_tv.lich_dat_id) then raise exception 'Anh/chị đã tư vấn lịch này, ca gọi thêm phải do bác sĩ khác nhận'; end if;
  update tu_van set nguoi_tu_van = auth.uid(), nhan_luc = now() where id = p_tu_van_id;
end $$;

-- Bác sĩ mở hồ sơ khách của ca mình (khách chọn mình, ca chung mình đã nhận, hoặc tổ trưởng chuyển). Mỗi lần mở ghi xem_ho_so_log.
create or replace function tu_van_ho_so(p_tu_van_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_tv tu_van; v_lich lich_dat;
begin
  if not co_vai_tro(array['bac_si']) then raise exception 'Chỉ bác sĩ mở hồ sơ khách'; end if;
  select * into v_tv from tu_van where id = p_tu_van_id;
  if not found or v_tv.trang_thai in ('cho_thanh_toan','huy') then raise exception 'Không tìm thấy ca tư vấn'; end if;
  if v_tv.nguoi_tu_van is distinct from auth.uid() then
    raise exception '%', case when v_tv.nguoi_tu_van is null then 'Bấm Nhận ca trước khi xem hồ sơ khách' else 'Ca này của bác sĩ khác' end;
  end if;
  select * into v_lich from lich_dat where id = v_tv.lich_dat_id;
  insert into xem_ho_so_log (khach_hang_id, tu_van_id, nguoi_xem) values (v_lich.khach_hang_id, v_tv.id, auth.uid());
  return ho_so_khach_json(v_lich.khach_hang_id) || jsonb_build_object('ca', jsonb_build_object(
    'id', v_tv.id, 'ma_lich', v_lich.ma_lich, 'trang_thai', v_tv.trang_thai, 'hinh_thuc', v_tv.hinh_thuc, 'cau_hoi', v_tv.cau_hoi,
    'la_goi_them', v_tv.la_goi_them, 'la_khach_chon', v_tv.la_khach_chon,
    'yeu_cau_luc', v_tv.yeu_cau_luc, 'goi_luc', v_tv.goi_luc, 'phan_hoi', v_tv.phan_hoi,
    'so_lan_goi_toi_da', cau_hinh_lay('tu_van_so_lan_goi', '3')::int, 'trong_gio', la_gio_hanh_chinh(now()), 'gio_hanh_chinh', mo_ta_gio_hanh_chinh(),
    'lan_goi', coalesce((select jsonb_agg(jsonb_build_object('goi_luc', g.goi_luc, 'ket_qua', g.ket_qua, 'ghi_chu', g.ghi_chu, 'bac_si', nhan_vien_ten(g.nguoi_goi)) order by g.goi_luc)
                         from tu_van_lan_goi g where g.tu_van_id = v_tv.id), '[]')));
end $$;

-- Bác sĩ ghi kết quả một lần gọi.
--  Đã tư vấn: xong ca (goi_luc là mốc tính 24 giờ), mời khách đánh giá.
--  Không liên lạc được: ca vẫn chờ; đủ số lần tối đa (mặc định 3) thì đóng ca, báo khách kèm thời điểm các lần gọi.
create or replace function tu_van_ghi_lan_goi(p_tu_van_id uuid, p_ket_qua text, p_ghi_chu text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_tv tu_van; v_khach uuid; v_so int; v_toi_da int := greatest(1, cau_hinh_lay('tu_van_so_lan_goi', '3')::int); v_luc text;
begin
  if not co_vai_tro(array['bac_si']) then raise exception 'Chỉ bác sĩ ghi kết quả tư vấn'; end if;
  if p_ket_qua not in ('da_tu_van','khong_lien_lac') then raise exception 'Kết quả không hợp lệ'; end if;
  select * into v_tv from tu_van where id = p_tu_van_id for update;
  if not found then raise exception 'Không tìm thấy ca tư vấn'; end if;
  if v_tv.nguoi_tu_van is distinct from auth.uid() then raise exception 'Ca này không phải của anh/chị'; end if;
  if v_tv.trang_thai <> 'cho_goi' then raise exception 'Ca này đã đóng'; end if;
  insert into tu_van_lan_goi (tu_van_id, nguoi_goi, ket_qua, ghi_chu) values (p_tu_van_id, auth.uid(), p_ket_qua, nullif(trim(p_ghi_chu), ''));
  select khach_hang_id into v_khach from lich_dat where id = v_tv.lich_dat_id;
  if p_ket_qua = 'da_tu_van' then
    update tu_van set trang_thai = 'da_tu_van', goi_luc = now(), ket_thuc_luc = now() where id = p_tu_van_id;
    perform thong_bao_gui(v_khach, 'Bác sĩ đã tư vấn', 'Mời anh/chị cho biết có hài lòng với cuộc tư vấn không.', v_tv.lich_dat_id);
    return;
  end if;
  select count(*), string_agg(to_char(goi_luc at time zone 'Asia/Ho_Chi_Minh', 'HH24"h"MI DD/MM'), ', ' order by goi_luc)
    into v_so, v_luc from tu_van_lan_goi where tu_van_id = p_tu_van_id and ket_qua = 'khong_lien_lac';
  if v_so >= v_toi_da then
    update tu_van set trang_thai = 'khong_lien_lac', ket_thuc_luc = now() where id = p_tu_van_id;
    perform thong_bao_gui(v_khach, 'Bác sĩ đã gọi nhưng không liên lạc được',
      'Bác sĩ đã gọi ' || v_so || ' lần (' || v_luc || ') nhưng anh/chị không nghe máy. Cần tư vấn, anh/chị bấm Nhờ bác sĩ tư vấn lại trong app.',
      v_tv.lich_dat_id);
  end if;
end $$;

-- Giữ tên hàm cũ cho bản app trước: bằng "Đã tư vấn" (ca chung thì nhận ca luôn)
create or replace function tu_van_da_goi(p_tu_van_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform tu_van_nhan_ca(p_tu_van_id);
  perform tu_van_ghi_lan_goi(p_tu_van_id, 'da_tu_van', null);
end $$;

-- ============ 6. Tổ trưởng: chuyển ca cho bác sĩ khác (trống = trả về ca chung) ============
create or replace function tu_van_chuyen(p_tu_van_id uuid, p_bac_si uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_tv tu_van;
begin
  if not co_vai_tro(array['to_truong','quan_tri']) then raise exception 'Chỉ tổ trưởng chuyển ca tư vấn'; end if;
  select * into v_tv from tu_van where id = p_tu_van_id for update;
  if not found or v_tv.trang_thai <> 'cho_goi' then raise exception 'Ca này không còn chờ bác sĩ'; end if;
  if p_bac_si is not null and not la_bac_si_dang_lam(p_bac_si) then raise exception 'Người được chọn không phải bác sĩ đang làm'; end if;
  if p_bac_si is not null and da_tu_van_lich(p_bac_si, v_tv.lich_dat_id) then raise exception 'Bác sĩ này đã tư vấn lịch này, chọn bác sĩ khác'; end if;
  update tu_van set nguoi_tu_van = p_bac_si, la_khach_chon = false, nhan_luc = case when p_bac_si is not null then now() end,
                    cho_tu_luc = now(), bao_qua_han_luc = null
   where id = p_tu_van_id;
  perform tu_van_bao_bac_si(p_tu_van_id, 'Khách chờ gọi lại: ' || (select ma_lich from lich_dat where id = v_tv.lich_dat_id),
    case when p_bac_si is not null then 'Tổ trưởng chuyển ca cho anh/chị. Chạm để xem hồ sơ và gọi.' else 'Ca chung: bác sĩ nào nhận ca thì gọi cho khách.' end);
end $$;

-- ============ 7. Kế toán: xác nhận tiền; tiền gọi thêm bác sĩ xác nhận xong thì mở ca cho bác sĩ ============
create or replace function thanh_toan_xac_nhan(p_thanh_toan_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_tt thanh_toan; v_tv_id uuid;
begin
  if not co_vai_tro(array['ke_toan']) then raise exception 'Chỉ Kế toán xác nhận tiền về'; end if;
  select * into v_tt from thanh_toan where id = p_thanh_toan_id for update;
  if not found or v_tt.trang_thai <> 'cho_xac_nhan' then raise exception 'Khoản này không còn chờ xác nhận'; end if;
  update thanh_toan set trang_thai = 'da_xac_nhan', nguoi_xac_nhan = auth.uid(), xac_nhan_luc = now() where id = p_thanh_toan_id;
  perform lich_dat_ghi_log(v_tt.lich_dat_id, 'xac_nhan_tien', v_tt.so_tien::text);
  if v_tt.tu_van_id is not null then
    update tu_van set trang_thai = 'cho_goi', cho_tu_luc = now(), bao_qua_han_luc = null
     where id = v_tt.tu_van_id and trang_thai = 'cho_thanh_toan' returning id into v_tv_id;
    if v_tv_id is not null then
      perform thong_bao_gui((select khach_hang_id from lich_dat where id = v_tt.lich_dat_id), 'Đã nhận tiền gọi thêm bác sĩ',
        'Bác sĩ sẽ gọi lại cho anh/chị trong giờ hành chính (' || mo_ta_gio_hanh_chinh() || ').', v_tt.lich_dat_id);
      if la_gio_hanh_chinh(now()) then perform tu_van_bao_ca_moi(v_tv_id); end if;
    end if;
  end if;
end $$;

create or replace function thanh_toan_ds()
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'ma_lich', l.ma_lich, 'hinh_thuc', t.hinh_thuc, 'so_tien', t.so_tien, 'trang_thai', t.trang_thai,
    'thu_luc', t.thu_luc, 'nguoi_thu', nhan_vien_ten(t.nguoi_thu), 'la_goi_them_bac_si', t.tu_van_id is not null) order by t.trang_thai, t.thu_luc desc), '[]')
  from thanh_toan t join lich_dat l on l.id = t.lich_dat_id
  where t.trang_thai = 'cho_xac_nhan' or t.thu_luc > now() - interval '7 days'
$$;

-- Chi tiết lịch: phần tư vấn thêm trạng thái, hình thức, câu hỏi (chỉ khách chủ lịch), thời điểm các lần gọi không được,
-- hạn đánh giá. Không có ghi chú của bác sĩ.
create or replace function lich_dat_mo(p_lich_dat_id uuid)
returns jsonb language sql stable security invoker set search_path = public as $$
  select lich_dat_tom_tat(l) || jsonb_build_object(
    'ghi_chu_khach', l.ghi_chu_khach, 'ghi_chu_cham_soc', l.ghi_chu_cham_soc, 'ma_bn_his', l.ma_bn_his,
    'tien_xet_nghiem', l.tien_xet_nghiem, 'tien_phu_thu', l.tien_phu_thu, 'kieu_khach_xac_nhan', l.kieu_khach_xac_nhan,
    'la_cua_toi', l.khach_hang_id = auth.uid(), 'la_viec_toi', l.nguoi_lay_mau = auth.uid(),
    'khach_ct', (select jsonb_build_object('so_cccd', k.so_cccd, 'dia_chi', k.dia_chi) from khach_hang k where k.id = l.khach_hang_id),
    'dich_vu', coalesce((select jsonb_agg(jsonb_build_object('dich_vu_id', d.dich_vu_id, 'ten', v.ten, 'giai_doan', d.giai_doan, 'don_gia', coalesce(d.don_gia, v.don_gia)) order by v.nhom, v.ten)
               from lich_dat_dich_vu d join dm_dich_vu v on v.id = d.dich_vu_id where d.lich_dat_id = l.id), '[]'),
    'thanh_toan', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'hinh_thuc', t.hinh_thuc, 'so_tien', t.so_tien, 'trang_thai', t.trang_thai, 'thu_luc', t.thu_luc,
               'la_goi_them_bac_si', t.tu_van_id is not null) order by t.thu_luc)
               from thanh_toan t where t.lich_dat_id = l.id), '[]'),
    'tu_van', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'trang_thai', t.trang_thai, 'hinh_thuc', t.hinh_thuc,
               'cau_hoi', case when l.khach_hang_id = auth.uid() then t.cau_hoi end,
               'la_goi_them', t.la_goi_them, 'tien_goi_them', t.tien_goi_them, 'goi_luc', t.goi_luc, 'phan_hoi', t.phan_hoi,
               'ket_thuc_luc', t.ket_thuc_luc, 'bac_si', nhan_vien_ten(t.nguoi_tu_van),
               'lan_khong_lien_lac', coalesce((select jsonb_agg(g.goi_luc order by g.goi_luc) from tu_van_lan_goi g
                                               where g.tu_van_id = t.id and g.ket_qua = 'khong_lien_lac'), '[]'),
               'han_phan_hoi', t.goi_luc + make_interval(hours => (select c.so_gio_cho_phan_hoi from cau_hinh_phu_thu c where c.id = l.cau_hinh_phu_thu_id)))
               order by t.yeu_cau_luc) from tu_van t where t.lich_dat_id = l.id), '[]'),
    'co_ket_qua', l.ma_bn_his is not null and exists (select 1 from phieu_ket_qua p where p.ma_bn_his = l.ma_bn_his and p.da_ky),
    'nhat_ky', coalesce((select jsonb_agg(jsonb_build_object('luc', g.luc, 'hanh_dong', g.hanh_dong, 'ghi_chu', g.ghi_chu,
               'nguoi', coalesce(nhan_vien_ten(g.nguoi_lam), 'Khách')) order by g.luc) from lich_dat_log g where g.lich_dat_id = l.id), '[]'),
    'ket_qua', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'ngay_ket_qua', p.ngay_ket_qua, 'file_path', p.file_path) order by p.ngay_ket_qua desc)
               from phieu_ket_qua p where l.ma_bn_his is not null and p.ma_bn_his = l.ma_bn_his), '[]'))
  from lich_dat l where l.id = p_lich_dat_id
$$;

-- ============ 8. Báo cáo tháng: chia 6% theo thiết kế ============
-- Lần đầu: lấy ca không phải gọi thêm, ưu tiên ca đã tư vấn. 6% cho bác sĩ khi ca đã tư vấn và (Hài lòng, hoặc không tương tác
-- quá so_gio_cho_phan_hoi giờ kể từ lúc gọi xong). Chưa hài lòng, không gọi, không liên lạc được: bệnh viện giữ.
-- Gọi thêm: chỉ khoản Kế toán đã xác nhận; cùng quy tắc theo phản hồi của bác sĩ đó; không liên lạc được thì bệnh viện giữ.
create or replace function bao_cao_tinh(p_thang date)
returns table (lich_dat_id uuid, nguoi_huong uuid, vai text, so_tien numeric)
language sql stable security definer set search_path = public as $$
  with lich as (
    select l.*, c.ty_le_nguoi_thuc_hien, c.so_gio_cho_phan_hoi
    from lich_dat l join cau_hinh_phu_thu c on c.id = l.cau_hinh_phu_thu_id
    where (select min(g.luc) from lich_dat_log g where g.lich_dat_id = l.id and g.hanh_dong = 'giao_mau')
          >= (p_thang::timestamp at time zone 'Asia/Ho_Chi_Minh')
      and (select min(g.luc) from lich_dat_log g where g.lich_dat_id = l.id and g.hanh_dong = 'giao_mau')
          <  ((p_thang + interval '1 month')::timestamp at time zone 'Asia/Ho_Chi_Minh')
  ), tv as (                                  -- lần tư vấn trong phí của mỗi lịch
    select distinct on (t.lich_dat_id) t.* from tu_van t where not t.la_goi_them
    order by t.lich_dat_id, t.trang_thai <> 'da_tu_van', t.yeu_cau_luc
  ), bs_duoc as (
    select l.id, tv.nguoi_tu_van,
      coalesce(tv.trang_thai = 'da_tu_van' and (tv.phan_hoi in ('hai_long','khong_tuong_tac')
        or (tv.phan_hoi is null and tv.goi_luc + make_interval(hours => l.so_gio_cho_phan_hoi) < now())), false) as la_duoc
    from lich l left join tv on tv.lich_dat_id = l.id
  )
  select l.id, l.nguoi_lay_mau, 'thuc_hien', round(l.tien_xet_nghiem * l.ty_le_nguoi_thuc_hien / 100) from lich l
  union all
  select l.id, case when b.la_duoc then b.nguoi_tu_van end, case when b.la_duoc then 'bac_si' else 'benh_vien' end,
         l.tien_phu_thu - round(l.tien_xet_nghiem * l.ty_le_nguoi_thuc_hien / 100)
  from lich l join bs_duoc b on b.id = l.id
  union all                                   -- gọi thêm bác sĩ: khách trả thêm, chia theo phản hồi bác sĩ đó
  select t.lich_dat_id, case when x.la_duoc then t.nguoi_tu_van end, case when x.la_duoc then 'bac_si' else 'benh_vien' end, t.tien_goi_them
  from tu_van t join lich l on l.id = t.lich_dat_id
  cross join lateral (select coalesce(t.trang_thai = 'da_tu_van' and (t.phan_hoi in ('hai_long','khong_tuong_tac')
        or (t.phan_hoi is null and t.goi_luc + make_interval(hours => l.so_gio_cho_phan_hoi) < now())), false) as la_duoc) x
  where t.la_goi_them and t.tien_goi_them > 0 and t.trang_thai in ('da_tu_van','khong_lien_lac')
    and exists (select 1 from thanh_toan p where p.tu_van_id = t.id and p.trang_thai = 'da_xac_nhan')
$$;
revoke all on function bao_cao_tinh(date) from public, anon, authenticated;

-- ============ 9. Việc định kỳ (10 phút một lần) ============
--  a) Trong giờ hành chính: báo bác sĩ các ca khách nhờ ngoài giờ.
--  b) Ca chờ quá tu_van_cho_toi_da_phut phút giờ hành chính: báo tổ trưởng một lần.
--  c) Bác sĩ tư vấn xong quá 24 giờ mà khách không đánh giá: ghi "không tương tác" (6% cho bác sĩ).
create or replace function tu_van_dinh_ky()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_phut int := cau_hinh_lay('tu_van_cho_toi_da_phut', '120')::int; v_bao int := 0; v_qua int := 0; v_ktt int := 0; r record;
begin
  if la_gio_hanh_chinh(now()) then
    for r in select id from tu_van where trang_thai = 'cho_goi' and bao_bac_si_luc is null for update loop
      perform tu_van_bao_ca_moi(r.id); v_bao := v_bao + 1;
    end loop;
  end if;
  for r in select t.id, t.lich_dat_id, l.ma_lich, nhan_vien_ten(t.nguoi_tu_van) as bac_si from tu_van t join lich_dat l on l.id = t.lich_dat_id
           where t.trang_thai = 'cho_goi' and t.bao_qua_han_luc is null and phut_gio_hanh_chinh(t.cho_tu_luc, now()) >= v_phut for update of t
  loop
    perform thong_bao_gui_vai_tro('to_truong', 'Khách chờ bác sĩ quá ' || v_phut || ' phút: ' || r.ma_lich,
      coalesce('Đang chờ ' || r.bac_si || '. ', 'Ca chung chưa bác sĩ nào nhận. ') || 'Mở lịch để chuyển bác sĩ khác.', r.lich_dat_id);
    update tu_van set bao_qua_han_luc = now() where id = r.id;
    v_qua := v_qua + 1;
  end loop;
  update tu_van t set phan_hoi = 'khong_tuong_tac', phan_hoi_luc = now()
    from lich_dat l join cau_hinh_phu_thu c on c.id = l.cau_hinh_phu_thu_id
   where l.id = t.lich_dat_id and t.trang_thai = 'da_tu_van' and t.phan_hoi is null
     and t.goi_luc + make_interval(hours => c.so_gio_cho_phan_hoi) < now();
  get diagnostics v_ktt = row_count;
  return jsonb_build_object('bao_bac_si', v_bao, 'bao_to_truong', v_qua, 'khong_tuong_tac', v_ktt);
end $$;
revoke all on function tu_van_dinh_ky() from public, anon, authenticated;

do $$ declare v_ham text; begin
  foreach v_ham in array array['bac_si_ds()', 'gio_hanh_chinh()', 'gio_hanh_chinh_luu(boolean, boolean)',
    'tu_van_yeu_cau(uuid, boolean, uuid, text, text)', 'tu_van_huy(uuid)', 'tu_van_phan_hoi(uuid, text)',
    'tu_van_ds()', 'tu_van_nhan_ca(uuid)', 'tu_van_ho_so(uuid)', 'tu_van_ghi_lan_goi(uuid, text, text)', 'tu_van_da_goi(uuid)',
    'tu_van_chuyen(uuid, uuid)', 'thanh_toan_xac_nhan(uuid)', 'thanh_toan_ds()', 'lich_dat_mo(uuid)', 'thong_bao_ds()'] loop
    execute format('revoke all on function public.%s from public, anon', v_ham);
    execute format('grant execute on function public.%s to authenticated', v_ham);
  end loop; end $$;

-- Hẹn giờ: pg_cron có sẵn trên máy chủ (không có thì bỏ qua, báo để làm tay)
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('xn_tu_van_dinh_ky', '*/10 * * * *', 'select public.tu_van_dinh_ky()');
  else
    raise notice 'Không có pg_cron: chưa hẹn giờ tu_van_dinh_ky()';
  end if;
end $$;

-- HOÀN TÁC
-- select cron.unschedule('xn_tu_van_dinh_ky');
-- drop function tu_van_dinh_ky(); drop function tu_van_chuyen(uuid, uuid); drop function tu_van_ghi_lan_goi(uuid, text, text);
-- drop function tu_van_ho_so(uuid); drop function tu_van_nhan_ca(uuid); drop function tu_van_huy(uuid); drop function bac_si_ds();
-- drop function gio_hanh_chinh_luu(boolean, boolean); drop function gio_hanh_chinh();
-- drop function ho_so_khach_json(uuid); drop function tu_van_bao_ca_moi(uuid); drop function tu_van_bao_bac_si(uuid, text, text);
-- drop function da_tu_van_lich(uuid, uuid); drop function la_bac_si_dang_lam(uuid); drop function mo_ta_gio_hanh_chinh();
-- drop function phut_gio_hanh_chinh(timestamptz, timestamptz); drop function la_gio_hanh_chinh(timestamptz); drop function khung_gio_lam(date);
-- drop function cau_hinh_lay(text, text); drop function tu_van_yeu_cau(uuid, boolean, uuid, text, text);
-- Rồi chạy lại trong 0.2.0_buoc_lich_dat.sql: tu_van_yeu_cau, tu_van_da_goi, tu_van_phan_hoi, tu_van_ds, thong_bao_ds,
--   thanh_toan_xac_nhan, thanh_toan_ds, lich_dat_mo, bao_cao_tinh (và khối cấp quyền cuối file).
-- delete from cau_hinh_he_thong where khoa in ('tu_van_cho_toi_da_phut','tu_van_so_lan_goi','gio_lam_sang','gio_lam_chieu','lam_thu_7','lam_chu_nhat');
--   (ràng buộc khoá: như HOÀN TÁC của 0.5.0_dang_nhap_nhan_vien.sql)
-- alter table thong_bao drop column tu_van_id; alter table thanh_toan drop column tu_van_id;
-- lich_dat_log: xoá dòng goi_them_bac_si, huy_goi_them_bac_si rồi đặt lại ràng buộc hanh_dong như 0.1.0_khoi_tao.sql
-- drop table xem_ho_so_log, tu_van_lan_goi;
-- update tu_van set phan_hoi = null where phan_hoi = 'khong_tuong_tac';
-- alter table tu_van drop constraint tu_van_phan_hoi_check;
-- alter table tu_van add constraint tu_van_phan_hoi_check check (phan_hoi in ('hai_long','chua_hai_long'));
-- alter table tu_van drop column ket_thuc_luc, drop column bao_qua_han_luc, drop column bao_bac_si_luc, drop column cho_tu_luc,
--   drop column nhan_luc, drop column la_khach_chon, drop column cau_hoi, drop column hinh_thuc, drop column trang_thai;
