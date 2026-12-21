-- 0.5.1 (21/12/2026): giá khách thấy đã gồm phụ thu lấy mẫu tại nhà.
-- Anh Linh chốt 21/12: khách thấy và chọn một giá cho mỗi xét nghiệm = Giá DV của HIS (cột Giá DV, không phải giá BHYT)
-- nhân (1 + tỷ lệ phụ thu), làm tròn LÊN hàng nghìn; tổng = cộng các giá đó; không còn dòng phụ thu riêng trên màn khách.
-- Bên trong giữ nguyên: tien_xet_nghiem = tổng Giá DV (đối chiếu HIS), tien_phu_thu = tổng khách trả - tien_xet_nghiem.
-- Chia báo cáo: người thực hiện 14% Giá DV; bác sĩ hoặc bệnh viện 6% Giá DV như cũ; phần chênh do làm tròn bệnh viện giữ.
-- Phí gọi thêm bác sĩ = 6% Giá DV làm tròn lên nghìn; bác sĩ được 6% Giá DV, phần chênh bệnh viện giữ.
-- Lịch đã chốt trước bản này không đổi số tiền (phần chênh = 0). Chạy sau 0.5.0_tu_van_goi_lai.sql. Chạy lại được.

-- Giá khách của một dịch vụ
create or replace function gia_khach(p_don_gia numeric, p_ty_le_phu_thu numeric)
returns numeric language sql immutable set search_path = public as $$
  select ceil(p_don_gia * (100 + p_ty_le_phu_thu) / 100 / 1000) * 1000
$$;
-- Theo tỷ lệ phụ thu đang áp dụng (khách không đọc được bảng cau_hinh_phu_thu)
create or replace function gia_khach_hien_tai(p_don_gia numeric)
returns numeric language sql stable security definer set search_path = public as $$
  select gia_khach(p_don_gia, (select ty_le_phu_thu from cau_hinh_phu_thu where ap_dung_tu <= now() order by ap_dung_tu desc, id desc limit 1))
$$;
revoke all on function gia_khach(numeric, numeric), gia_khach_hien_tai(numeric) from public, anon;
grant execute on function gia_khach(numeric, numeric), gia_khach_hien_tai(numeric) to authenticated;

-- Cột tính cho bảng giá màn Quản trị (select 'gia' trên dm_dich_vu)
create or replace function gia(dm_dich_vu) returns numeric language sql stable set search_path = public as $$
  select gia_khach_hien_tai($1.don_gia)
$$;
revoke all on function gia(dm_dich_vu) from public, anon;
grant execute on function gia(dm_dich_vu) to authenticated;

-- Giá khách chụp lúc chốt, cạnh Giá DV
alter table lich_dat_dich_vu add column if not exists gia_khach numeric(12,0);

create or replace function tinh_tien_lich(p_lich_dat_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_ch cau_hinh_phu_thu; v_xn numeric; v_tong numeric;
begin
  select * into v_ch from cau_hinh_phu_thu where ap_dung_tu <= now() order by ap_dung_tu desc, id desc limit 1;
  update lich_dat_dich_vu set gia_khach = gia_khach(don_gia, v_ch.ty_le_phu_thu) where lich_dat_id = p_lich_dat_id and giai_doan = 'chot';
  select coalesce(sum(don_gia), 0), coalesce(sum(gia_khach), 0) into v_xn, v_tong
    from lich_dat_dich_vu where lich_dat_id = p_lich_dat_id and giai_doan = 'chot';
  update lich_dat set cau_hinh_phu_thu_id = v_ch.id, tien_xet_nghiem = v_xn, tien_phu_thu = v_tong - v_xn, sua_luc = now()
   where id = p_lich_dat_id;
end $$;
revoke all on function tinh_tien_lich(uuid) from public, anon, authenticated;

-- Danh mục cho màn khách và màn chốt: thêm giá khách
create or replace function danh_muc_mo()
returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'dich_vu', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'ten', ten, 'nhom', nhom, 'don_gia', don_gia, 'gia', gia_khach_hien_tai(don_gia),
                 'can_tu_van', can_tu_van) order by nhom, ten) from dm_dich_vu where hoat_dong), '[]'),
    'cau_hoi', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'thu_tu', thu_tu, 'noi_dung', noi_dung, 'kieu', kieu, 'lua_chon', lua_chon, 'la_bat_buoc', la_bat_buoc) order by thu_tu) from dm_cau_hoi_suc_khoe where hoat_dong), '[]'),
    'dieu_khoan', (select jsonb_build_object('id', id, 'phien_ban', phien_ban, 'noi_dung', noi_dung) from dm_dieu_khoan where hieu_luc_luc <= now() order by id desc limit 1))
$$;

-- Chi tiết lịch: mỗi dịch vụ thêm giá khách (đã chốt: giá chụp lúc chốt)
create or replace function lich_dat_mo(p_lich_dat_id uuid)
returns jsonb language sql stable security invoker set search_path = public as $$
  select lich_dat_tom_tat(l) || jsonb_build_object(
    'ghi_chu_khach', l.ghi_chu_khach, 'ghi_chu_cham_soc', l.ghi_chu_cham_soc, 'ma_bn_his', l.ma_bn_his,
    'tien_xet_nghiem', l.tien_xet_nghiem, 'tien_phu_thu', l.tien_phu_thu, 'kieu_khach_xac_nhan', l.kieu_khach_xac_nhan,
    'la_cua_toi', l.khach_hang_id = auth.uid(), 'la_viec_toi', l.nguoi_lay_mau = auth.uid(),
    'khach_ct', (select jsonb_build_object('so_cccd', k.so_cccd, 'dia_chi', k.dia_chi) from khach_hang k where k.id = l.khach_hang_id),
    'dich_vu', coalesce((select jsonb_agg(jsonb_build_object('dich_vu_id', d.dich_vu_id, 'ten', v.ten, 'giai_doan', d.giai_doan, 'don_gia', coalesce(d.don_gia, v.don_gia),
               'gia', coalesce(d.gia_khach, gia_khach_hien_tai(v.don_gia))) order by v.nhom, v.ten)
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

-- Báo cáo tháng: 14% và 6% tính trên Giá DV; phần chênh làm tròn bệnh viện giữ
create or replace function bao_cao_tinh(p_thang date)
returns table (lich_dat_id uuid, nguoi_huong uuid, vai text, so_tien numeric)
language sql stable security definer set search_path = public as $$
  with lich as (
    select l.*, c.ty_le_phu_thu, c.ty_le_nguoi_thuc_hien, c.ty_le_bac_si, c.so_gio_cho_phan_hoi,
      l.tien_phu_thu - round(l.tien_xet_nghiem * c.ty_le_phu_thu / 100) as tien_lam_tron   -- phần chênh do làm tròn giá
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
         round(l.tien_xet_nghiem * l.ty_le_phu_thu / 100) - round(l.tien_xet_nghiem * l.ty_le_nguoi_thuc_hien / 100)
           + case when b.la_duoc then 0 else l.tien_lam_tron end
  from lich l join bs_duoc b on b.id = l.id
  union all                                   -- bác sĩ được 6%: phần chênh làm tròn bệnh viện giữ
  select l.id, null, 'benh_vien', l.tien_lam_tron from lich l join bs_duoc b on b.id = l.id where b.la_duoc and l.tien_lam_tron <> 0
  union all                                   -- gọi thêm bác sĩ: khách trả thêm, chia theo phản hồi bác sĩ đó
  select t.lich_dat_id, case when x.la_duoc then t.nguoi_tu_van end, case when x.la_duoc then 'bac_si' else 'benh_vien' end,
         case when x.la_duoc then least(t.tien_goi_them, round(l.tien_xet_nghiem * l.ty_le_bac_si / 100)) else t.tien_goi_them end
  from tu_van t join lich l on l.id = t.lich_dat_id
  cross join lateral (select coalesce(t.trang_thai = 'da_tu_van' and (t.phan_hoi in ('hai_long','khong_tuong_tac')
        or (t.phan_hoi is null and t.goi_luc + make_interval(hours => l.so_gio_cho_phan_hoi) < now())), false) as la_duoc) x
  where t.la_goi_them and t.tien_goi_them > 0 and t.trang_thai in ('da_tu_van','khong_lien_lac')
    and exists (select 1 from thanh_toan p where p.tu_van_id = t.id and p.trang_thai = 'da_xac_nhan')
  union all                                   -- gọi thêm, bác sĩ được 6%: phần chênh làm tròn bệnh viện giữ
  select t.lich_dat_id, null, 'benh_vien', t.tien_goi_them - round(l.tien_xet_nghiem * l.ty_le_bac_si / 100)
  from tu_van t join lich l on l.id = t.lich_dat_id
  where t.la_goi_them and t.trang_thai = 'da_tu_van' and t.tien_goi_them > round(l.tien_xet_nghiem * l.ty_le_bac_si / 100)
    and (t.phan_hoi in ('hai_long','khong_tuong_tac') or (t.phan_hoi is null and t.goi_luc + make_interval(hours => l.so_gio_cho_phan_hoi) < now()))
    and exists (select 1 from thanh_toan p where p.tu_van_id = t.id and p.trang_thai = 'da_xac_nhan')
$$;
revoke all on function bao_cao_tinh(date) from public, anon, authenticated;

-- Khách nhờ bác sĩ: phí gọi thêm làm tròn lên nghìn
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
    v_tien := ceil(v_lich.tien_xet_nghiem * v_ch.ty_le_bac_si / 100 / 1000) * 1000;   -- 0.5.1: làm tròn lên nghìn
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

do $$ declare v_ham text; begin
  foreach v_ham in array array['danh_muc_mo()', 'lich_dat_mo(uuid)', 'tu_van_yeu_cau(uuid, boolean, uuid, text, text)'] loop
    execute format('revoke all on function public.%s from public, anon', v_ham);
    execute format('grant execute on function public.%s to authenticated', v_ham);
  end loop; end $$;

-- HOÀN TÁC
-- Chạy lại tinh_tien_lich, danh_muc_mo trong 0.2.0_buoc_lich_dat.sql; lich_dat_mo, bao_cao_tinh, tu_van_yeu_cau trong 0.5.0_tu_van_goi_lai.sql.
-- drop function gia(dm_dich_vu); alter table lich_dat_dich_vu drop column gia_khach; drop function gia_khach_hien_tai(numeric); drop function gia_khach(numeric, numeric);
