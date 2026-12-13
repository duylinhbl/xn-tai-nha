-- 0.2.0 Hàm từng bước của lịch đặt + hàm mở màn hình (13/12/2026)
-- Ghi: security definer (xem docs/QUY_UOC.md mục 8): mỗi hàm tự kiểm vai trò, trạng thái, ghi lich_dat_log trong cùng giao dịch.
-- Đọc (hàm *_mo, *_ds): security invoker, chịu RLS như người gọi.
-- HOÀN TÁC: cuối tệp.

-- ============ Nội bộ (không cho app gọi) ============
create or replace function lich_dat_ghi_log(p_lich_dat_id uuid, p_hanh_dong text, p_ghi_chu text default null)
returns void language sql security definer set search_path = public as $$
  insert into lich_dat_log (lich_dat_id, nguoi_lam, hanh_dong, ghi_chu) values (p_lich_dat_id, auth.uid(), p_hanh_dong, p_ghi_chu);
$$;

create or replace function thong_bao_gui(p_nguoi_nhan uuid, p_tieu_de text, p_noi_dung text, p_lich_dat_id uuid)
returns void language sql security definer set search_path = public as $$
  insert into thong_bao (nguoi_nhan, tieu_de, noi_dung, lich_dat_id) select p_nguoi_nhan, p_tieu_de, p_noi_dung, p_lich_dat_id where p_nguoi_nhan is not null;
$$;

create or replace function thong_bao_gui_vai_tro(p_vai_tro text, p_tieu_de text, p_noi_dung text, p_lich_dat_id uuid)
returns void language sql security definer set search_path = public as $$
  insert into thong_bao (nguoi_nhan, tieu_de, noi_dung, lich_dat_id)
  select n.id, p_tieu_de, p_noi_dung, p_lich_dat_id from nhan_vien n join nhan_vien_vai_tro v on v.nhan_vien_id = n.id
  where v.vai_tro = p_vai_tro and n.hoat_dong;
$$;

-- Lấy lịch để sửa: khoá dòng, kiểm trạng thái mong đợi.
create or replace function lich_dat_lay_de_sua(p_lich_dat_id uuid, p_trang_thai text[])
returns lich_dat language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  select * into v_lich from lich_dat where id = p_lich_dat_id for update;
  if not found then raise exception 'Không tìm thấy lịch đặt'; end if;
  if not (v_lich.trang_thai = any (p_trang_thai)) then
    raise exception 'Lịch % đang ở bước "%", không làm bước này được', v_lich.ma_lich, v_lich.trang_thai;
  end if;
  return v_lich;
end $$;

create or replace function tinh_tien_lich(p_lich_dat_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_ch cau_hinh_phu_thu; v_xn numeric;
begin
  select * into v_ch from cau_hinh_phu_thu where ap_dung_tu <= now() order by ap_dung_tu desc, id desc limit 1;
  select coalesce(sum(don_gia), 0) into v_xn from lich_dat_dich_vu where lich_dat_id = p_lich_dat_id and giai_doan = 'chot';
  update lich_dat set cau_hinh_phu_thu_id = v_ch.id, tien_xet_nghiem = v_xn,
    tien_phu_thu = round(v_xn * v_ch.ty_le_phu_thu / 100), sua_luc = now() where id = p_lich_dat_id;
end $$;

revoke all on function lich_dat_ghi_log(uuid, text, text), thong_bao_gui(uuid, text, text, uuid), thong_bao_gui_vai_tro(text, text, text, uuid),
  lich_dat_lay_de_sua(uuid, text[]), tinh_tien_lich(uuid) from public, anon, authenticated;

-- ============ Khách ============
create or replace function khach_hang_luu(p_ho_ten text, p_ngay_sinh date, p_gioi_tinh text, p_so_cccd text, p_dia_chi text, p_dieu_khoan_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_sdt text;
begin
  if auth.uid() is null then raise exception 'Chưa đăng nhập'; end if;
  if exists (select 1 from nhan_vien where id = auth.uid()) then raise exception 'Tài khoản nhân viên không đăng ký làm khách được'; end if;
  select raw_user_meta_data ->> 'so_dien_thoai' into v_sdt from auth.users where id = auth.uid();
  if v_sdt is null then raise exception 'Tài khoản chưa xác thực số điện thoại'; end if;
  if coalesce(trim(p_ho_ten), '') = '' or coalesce(trim(p_dia_chi), '') = '' then raise exception 'Thiếu họ tên hoặc địa chỉ'; end if;
  if p_ngay_sinh is null or p_ngay_sinh > current_date then raise exception 'Ngày sinh không hợp lệ'; end if;
  if p_so_cccd is not null and p_so_cccd !~ '^[0-9]{12}$' then raise exception 'Số CCCD phải đủ 12 chữ số'; end if;
  insert into khach_hang (id, ho_ten, ngay_sinh, gioi_tinh, so_dien_thoai, so_cccd, dia_chi)
  values (auth.uid(), trim(p_ho_ten), p_ngay_sinh, p_gioi_tinh, v_sdt, p_so_cccd, trim(p_dia_chi))
  on conflict (id) do update set ho_ten = excluded.ho_ten, ngay_sinh = excluded.ngay_sinh, gioi_tinh = excluded.gioi_tinh,
    so_cccd = excluded.so_cccd, dia_chi = excluded.dia_chi;
  if p_dieu_khoan_id is not null then
    insert into khach_hang_dong_y (khach_hang_id, dieu_khoan_id) values (auth.uid(), p_dieu_khoan_id) on conflict do nothing;
  end if;
end $$;

-- p_tra_loi: [{"cau_hoi_id":1,"tra_loi":...}]
create or replace function lich_dat_dang_ky(p_dia_chi_lay_mau text, p_ngay_hen date, p_buoi_hen text, p_ghi_chu text, p_tra_loi jsonb, p_dich_vu_ids bigint[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_ma text; v_thieu text;
begin
  if not exists (select 1 from khach_hang where id = auth.uid()) then raise exception 'Anh/chị chưa khai báo hồ sơ'; end if;
  if not exists (select 1 from khach_hang_dong_y d where d.khach_hang_id = auth.uid()
                 and d.dieu_khoan_id = (select max(id) from dm_dieu_khoan where hieu_luc_luc <= now())) then
    raise exception 'Anh/chị chưa đồng ý điều khoản xử lý dữ liệu mới nhất'; end if;
  if p_ngay_hen is null or p_ngay_hen < current_date then raise exception 'Ngày hẹn phải từ hôm nay trở đi'; end if;
  select string_agg(c.thu_tu::text, ', ') into v_thieu from dm_cau_hoi_suc_khoe c
   where c.hoat_dong and c.la_bat_buoc and not exists (
     select 1 from jsonb_array_elements(coalesce(p_tra_loi, '[]')) x
      where (x ->> 'cau_hoi_id')::bigint = c.id and coalesce(x -> 'tra_loi', 'null') not in ('null', '""', '[]'));
  if v_thieu is not null then raise exception 'Chưa trả lời câu hỏi số %', v_thieu; end if;
  v_ma := 'XN' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('lich_dat_so_seq')::text, 5, '0');
  insert into lich_dat (ma_lich, khach_hang_id, dia_chi_lay_mau, ngay_hen, buoi_hen, ghi_chu_khach)
  values (v_ma, auth.uid(), trim(p_dia_chi_lay_mau), p_ngay_hen, p_buoi_hen, nullif(trim(p_ghi_chu), '')) returning id into v_id;
  insert into lich_dat_tra_loi (lich_dat_id, cau_hoi_id, tra_loi)
  select v_id, (x ->> 'cau_hoi_id')::bigint, x -> 'tra_loi' from jsonb_array_elements(coalesce(p_tra_loi, '[]')) x;
  insert into lich_dat_dich_vu (lich_dat_id, dich_vu_id, giai_doan)
  select v_id, d.id, 'khach_chon' from dm_dich_vu d where d.id = any (coalesce(p_dich_vu_ids, '{}')) and d.hoat_dong;
  perform lich_dat_ghi_log(v_id, 'dang_ky');
  perform thong_bao_gui_vai_tro('cham_soc', 'Khách mới đăng ký ' || v_ma, 'Gọi khách để tư vấn và xác nhận lịch.', v_id);
  return jsonb_build_object('id', v_id, 'ma_lich', v_ma);
end $$;

-- ============ Nhân viên chăm sóc ============
create or replace function lich_dat_xac_nhan(p_lich_dat_id uuid, p_dich_vu_ids bigint[], p_ghi_chu text)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  if not co_vai_tro(array['cham_soc']) then raise exception 'Chỉ nhân viên chăm sóc xác nhận lịch'; end if;
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['cho_goi']);
  if coalesce(array_length(p_dich_vu_ids, 1), 0) = 0 then raise exception 'Ghi ít nhất một dịch vụ dự kiến'; end if;
  delete from lich_dat_dich_vu where lich_dat_id = p_lich_dat_id and giai_doan = 'du_kien';
  insert into lich_dat_dich_vu (lich_dat_id, dich_vu_id, giai_doan)
  select p_lich_dat_id, d.id, 'du_kien' from dm_dich_vu d where d.id = any (p_dich_vu_ids) and d.hoat_dong;
  update lich_dat set trang_thai = 'da_xac_nhan', nguoi_cham_soc = auth.uid(), ghi_chu_cham_soc = nullif(trim(p_ghi_chu), ''), sua_luc = now()
   where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'xac_nhan', p_ghi_chu);
  perform thong_bao_gui_vai_tro('to_truong', 'Cần phân việc ' || v_lich.ma_lich, 'Lịch ' || to_char(v_lich.ngay_hen, 'DD/MM') || ' buổi ' || case v_lich.buoi_hen when 'sang' then 'sáng' else 'chiều' end, p_lich_dat_id);
  perform thong_bao_gui(v_lich.khach_hang_id, 'Đã xác nhận lịch ' || v_lich.ma_lich, 'Bệnh viện sẽ báo tên nhân viên đến lấy mẫu.', p_lich_dat_id);
end $$;

-- ============ Tổ trưởng ============
create or replace function lich_dat_phan_viec(p_lich_dat_id uuid, p_nguoi_lay_mau uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  if not co_vai_tro(array['to_truong']) then raise exception 'Chỉ tổ trưởng xét nghiệm phân việc'; end if;
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['da_xac_nhan','da_phan_viec']);
  if not exists (select 1 from nhan_vien_vai_tro v join nhan_vien n on n.id = v.nhan_vien_id
                 where v.nhan_vien_id = p_nguoi_lay_mau and v.vai_tro = 'lay_mau' and n.hoat_dong) then
    raise exception 'Người được chọn không có việc lấy mẫu'; end if;
  update lich_dat set trang_thai = 'da_phan_viec', nguoi_lay_mau = p_nguoi_lay_mau, sua_luc = now() where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'phan_viec', (select ho_ten from nhan_vien where id = p_nguoi_lay_mau));
  perform thong_bao_gui(p_nguoi_lay_mau, 'Việc mới ' || v_lich.ma_lich, 'Bấm Nhận việc để xác nhận.', p_lich_dat_id);
end $$;

create or replace function lich_dat_mo_khoa_dv(p_lich_dat_id uuid, p_ly_do text)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  if not co_vai_tro(array['to_truong']) then raise exception 'Chỉ tổ trưởng mở khoá danh sách dịch vụ'; end if;
  if coalesce(trim(p_ly_do), '') = '' then raise exception 'Phải ghi lý do mở khoá'; end if;
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['da_chot_dv']);
  update lich_dat set trang_thai = 'da_nhan_viec', la_khoa_dich_vu = false, kieu_khach_xac_nhan = null, chu_ky_file_path = null, sua_luc = now()
   where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'mo_khoa_dv', p_ly_do);
  perform thong_bao_gui(v_lich.nguoi_lay_mau, 'Đã mở khoá dịch vụ ' || v_lich.ma_lich, p_ly_do, p_lich_dat_id);
end $$;

-- ============ Người lấy mẫu ============
create or replace function lich_dat_nhan_viec(p_lich_dat_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['da_phan_viec']);
  if v_lich.nguoi_lay_mau is distinct from auth.uid() then raise exception 'Lịch này không giao cho anh/chị'; end if;
  update lich_dat set trang_thai = 'da_nhan_viec', sua_luc = now() where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'nhan_viec');
  perform thong_bao_gui(v_lich.khach_hang_id, 'Nhân viên đã nhận lịch ' || v_lich.ma_lich,
    (select ho_ten from nhan_vien where id = auth.uid()) || ' sẽ đến lấy mẫu ngày ' || to_char(v_lich.ngay_hen, 'DD/MM') || '.', p_lich_dat_id);
end $$;

create or replace function lich_dat_chot_dv(p_lich_dat_id uuid, p_dich_vu_ids bigint[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['da_nhan_viec']);
  if v_lich.nguoi_lay_mau is distinct from auth.uid() then raise exception 'Lịch này không giao cho anh/chị'; end if;
  if coalesce(array_length(p_dich_vu_ids, 1), 0) = 0 then raise exception 'Chọn ít nhất một dịch vụ'; end if;
  delete from lich_dat_dich_vu where lich_dat_id = p_lich_dat_id and giai_doan = 'chot';
  insert into lich_dat_dich_vu (lich_dat_id, dich_vu_id, giai_doan, don_gia)
  select p_lich_dat_id, d.id, 'chot', d.don_gia from dm_dich_vu d where d.id = any (p_dich_vu_ids) and d.hoat_dong;
  perform tinh_tien_lich(p_lich_dat_id);
  perform lich_dat_ghi_log(p_lich_dat_id, 'sua', 'Soạn danh sách dịch vụ chốt');
  perform thong_bao_gui(v_lich.khach_hang_id, 'Mời xác nhận dịch vụ ' || v_lich.ma_lich, 'Xem danh sách và số tiền, bấm Xác nhận.', p_lich_dat_id);
  return (select jsonb_build_object('tien_xet_nghiem', tien_xet_nghiem, 'tien_phu_thu', tien_phu_thu, 'tong_tien', tong_tien) from lich_dat where id = p_lich_dat_id);
end $$;

-- Khách xác nhận trên máy mình, hoặc ký trên máy người lấy mẫu → khoá danh sách.
create or replace function lich_dat_khach_xac_nhan(p_lich_dat_id uuid, p_kieu text, p_chu_ky_file_path text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['da_nhan_viec']);
  if not exists (select 1 from lich_dat_dich_vu where lich_dat_id = p_lich_dat_id and giai_doan = 'chot') then
    raise exception 'Chưa có danh sách dịch vụ để xác nhận'; end if;
  if p_kieu = 'tren_may_khach' then
    if v_lich.khach_hang_id is distinct from auth.uid() then raise exception 'Chỉ khách của lịch này xác nhận được'; end if;
  elsif p_kieu = 'ky_tren_may_nv' then
    if v_lich.nguoi_lay_mau is distinct from auth.uid() then raise exception 'Lịch này không giao cho anh/chị'; end if;
    if coalesce(p_chu_ky_file_path, '') = '' then raise exception 'Thiếu chữ ký của khách'; end if;
  else raise exception 'Cách xác nhận không hợp lệ'; end if;
  update lich_dat set trang_thai = 'da_chot_dv', la_khoa_dich_vu = true, kieu_khach_xac_nhan = p_kieu,
    chu_ky_file_path = p_chu_ky_file_path, sua_luc = now() where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'chot_dv', p_kieu);
  if p_kieu = 'tren_may_khach' then
    perform thong_bao_gui(v_lich.nguoi_lay_mau, 'Khách đã xác nhận ' || v_lich.ma_lich, 'Thu tiền rồi lấy mẫu.', p_lich_dat_id);
  end if;
end $$;

create or replace function lich_dat_thu_tien(p_lich_dat_id uuid, p_hinh_thuc text)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['da_chot_dv']);
  if v_lich.nguoi_lay_mau is distinct from auth.uid() then raise exception 'Lịch này không giao cho anh/chị'; end if;
  if p_hinh_thuc not in ('qr','tien_mat') then raise exception 'Hình thức thu không hợp lệ'; end if;
  insert into thanh_toan (lich_dat_id, loai, hinh_thuc, so_tien, nguoi_thu) values (p_lich_dat_id, 'thu', p_hinh_thuc, v_lich.tong_tien, auth.uid());
  update lich_dat set trang_thai = 'da_thu_tien', sua_luc = now() where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'thu_tien', p_hinh_thuc || ' ' || v_lich.tong_tien);
  perform thong_bao_gui_vai_tro('ke_toan', 'Cần xác nhận tiền ' || v_lich.ma_lich,
    case p_hinh_thuc when 'qr' then 'Chuyển khoản QR ' else 'Tiền mặt ' end || to_char(v_lich.tong_tien, 'FM999G999G999') || ' đ', p_lich_dat_id);
end $$;

create or replace function lich_dat_lay_mau(p_lich_dat_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['da_thu_tien']);
  if v_lich.nguoi_lay_mau is distinct from auth.uid() then raise exception 'Lịch này không giao cho anh/chị'; end if;
  update lich_dat set trang_thai = 'da_lay_mau', sua_luc = now() where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'lay_mau');
end $$;

create or replace function lich_dat_giao_mau(p_lich_dat_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['da_lay_mau']);
  if v_lich.nguoi_lay_mau is distinct from auth.uid() then raise exception 'Lịch này không giao cho anh/chị'; end if;
  update lich_dat set trang_thai = 'da_giao_mau', sua_luc = now() where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'giao_mau');
  perform thong_bao_gui_vai_tro('nhan_mau', 'Mẫu về lab ' || v_lich.ma_lich, 'Đối chiếu, nhập HIS rồi gõ mã BN vào app.', p_lich_dat_id);
end $$;

-- ============ Nhân viên nhận mẫu ============
create or replace function lich_dat_nhan_mau(p_lich_dat_id uuid, p_ma_bn_his text)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  if not co_vai_tro(array['nhan_mau']) then raise exception 'Chỉ nhân viên nhận mẫu làm bước này'; end if;
  if coalesce(trim(p_ma_bn_his), '') = '' then raise exception 'Nhập mã bệnh nhân HIS'; end if;
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['da_giao_mau']);
  update lich_dat set trang_thai = 'da_nhan_mau', ma_bn_his = upper(trim(p_ma_bn_his)), nguoi_nhan_mau = auth.uid(), sua_luc = now()
   where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'nhan_mau', upper(trim(p_ma_bn_his)));
  perform thong_bao_gui(v_lich.khach_hang_id, 'Mẫu đã về phòng xét nghiệm', 'Có kết quả app sẽ báo anh/chị.', p_lich_dat_id);
end $$;

-- ============ Hủy ============
create or replace function lich_dat_huy(p_lich_dat_id uuid, p_ly_do text)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  if coalesce(trim(p_ly_do), '') = '' then raise exception 'Phải ghi lý do hủy'; end if;
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['cho_goi','da_xac_nhan','da_phan_viec','da_nhan_viec','da_chot_dv']);
  if not (v_lich.khach_hang_id = auth.uid() or co_vai_tro(array['cham_soc','to_truong'])) then
    raise exception 'Anh/chị không được hủy lịch này'; end if;
  update lich_dat set trang_thai = 'huy', sua_luc = now() where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'huy', p_ly_do);
  if v_lich.khach_hang_id = auth.uid() then
    perform thong_bao_gui(coalesce(v_lich.nguoi_lay_mau, v_lich.nguoi_cham_soc), 'Khách hủy ' || v_lich.ma_lich, p_ly_do, p_lich_dat_id);
  else
    perform thong_bao_gui(v_lich.khach_hang_id, 'Lịch ' || v_lich.ma_lich || ' đã hủy', p_ly_do, p_lich_dat_id);
  end if;
end $$;

-- ============ Kế toán ============
create or replace function thanh_toan_xac_nhan(p_thanh_toan_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_tt thanh_toan;
begin
  if not co_vai_tro(array['ke_toan']) then raise exception 'Chỉ Kế toán xác nhận tiền về'; end if;
  select * into v_tt from thanh_toan where id = p_thanh_toan_id for update;
  if not found or v_tt.trang_thai <> 'cho_xac_nhan' then raise exception 'Khoản này không còn chờ xác nhận'; end if;
  update thanh_toan set trang_thai = 'da_xac_nhan', nguoi_xac_nhan = auth.uid(), xac_nhan_luc = now() where id = p_thanh_toan_id;
  perform lich_dat_ghi_log(v_tt.lich_dat_id, 'xac_nhan_tien', v_tt.so_tien::text);
end $$;

-- ============ Sức khỏe: xem có ghi nhật ký ============
create or replace function suc_khoe_xem(p_lich_dat_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat; v_duoc boolean;
begin
  select * into v_lich from lich_dat where id = p_lich_dat_id;
  if not found then raise exception 'Không tìm thấy lịch đặt'; end if;
  v_duoc := coalesce(v_lich.khach_hang_id = auth.uid(), false)       -- coalesce: cột trống so sánh ra null, không được tính là cho phép
    or coalesce(v_lich.nguoi_lay_mau = auth.uid(), false)
    or coalesce(v_lich.nguoi_cham_soc = auth.uid(), false)
    or (v_lich.trang_thai = 'cho_goi' and co_vai_tro(array['cham_soc']));
  if not v_duoc then raise exception 'Anh/chị không được giao lịch này nên không xem được câu trả lời sức khỏe'; end if;
  if v_lich.khach_hang_id <> auth.uid() then
    insert into xem_suc_khoe_log (lich_dat_id, nguoi_xem) values (p_lich_dat_id, auth.uid());
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('thu_tu', c.thu_tu, 'noi_dung', c.noi_dung, 'tra_loi', t.tra_loi) order by c.thu_tu)
    from lich_dat_tra_loi t join dm_cau_hoi_suc_khoe c on c.id = t.cau_hoi_id where t.lich_dat_id = p_lich_dat_id), '[]');
end $$;

-- ============ Tư vấn ============
create or replace function tu_van_yeu_cau(p_lich_dat_id uuid, p_dong_y_tra_them boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat; v_ch cau_hinh_phu_thu; v_them boolean; v_tien numeric := 0; v_id uuid;
begin
  select * into v_lich from lich_dat where id = p_lich_dat_id for update;
  if not found or v_lich.khach_hang_id is distinct from auth.uid() then raise exception 'Không tìm thấy lịch của anh/chị'; end if;
  if v_lich.trang_thai not in ('da_lay_mau','da_giao_mau','da_nhan_mau') then raise exception 'Lấy mẫu xong mới nhờ bác sĩ tư vấn được'; end if;
  if exists (select 1 from tu_van where lich_dat_id = p_lich_dat_id and goi_luc is null) then raise exception 'Đang chờ bác sĩ gọi'; end if;
  v_them := exists (select 1 from tu_van where lich_dat_id = p_lich_dat_id);
  if v_them then
    select * into v_ch from cau_hinh_phu_thu where id = v_lich.cau_hinh_phu_thu_id;
    v_tien := round(v_lich.tien_xet_nghiem * v_ch.ty_le_bac_si / 100);
    if not p_dong_y_tra_them then return jsonb_build_object('can_dong_y', true, 'tien_goi_them', v_tien); end if;
  end if;
  insert into tu_van (lich_dat_id, la_goi_them, tien_goi_them) values (p_lich_dat_id, v_them, v_tien) returning id into v_id;
  perform thong_bao_gui_vai_tro('bac_si', 'Khách nhờ tư vấn ' || v_lich.ma_lich, 'Bác sĩ nào nhận thì bấm Đã gọi sau khi gọi.', p_lich_dat_id);
  return jsonb_build_object('id', v_id, 'tien_goi_them', v_tien);
end $$;

create or replace function tu_van_da_goi(p_tu_van_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_tv tu_van;
begin
  if not co_vai_tro(array['bac_si']) then raise exception 'Chỉ bác sĩ tư vấn'; end if;
  select * into v_tv from tu_van where id = p_tu_van_id for update;
  if not found or v_tv.goi_luc is not null then raise exception 'Yêu cầu này đã có bác sĩ gọi'; end if;
  update tu_van set nguoi_tu_van = auth.uid(), goi_luc = now() where id = p_tu_van_id;
  perform thong_bao_gui((select khach_hang_id from lich_dat where id = v_tv.lich_dat_id), 'Bác sĩ đã gọi tư vấn', 'Mời anh/chị cho biết có hài lòng không.', v_tv.lich_dat_id);
end $$;

create or replace function tu_van_phan_hoi(p_tu_van_id uuid, p_phan_hoi text)
returns void language plpgsql security definer set search_path = public as $$
declare v_tv tu_van;
begin
  select t.* into v_tv from tu_van t join lich_dat l on l.id = t.lich_dat_id where t.id = p_tu_van_id and l.khach_hang_id = auth.uid() for update of t;
  if not found then raise exception 'Không tìm thấy yêu cầu tư vấn của anh/chị'; end if;
  if v_tv.goi_luc is null then raise exception 'Bác sĩ chưa gọi'; end if;
  if v_tv.phan_hoi is not null then raise exception 'Anh/chị đã phản hồi rồi'; end if;
  if p_phan_hoi not in ('hai_long','chua_hai_long') then raise exception 'Phản hồi không hợp lệ'; end if;
  update tu_van set phan_hoi = p_phan_hoi, phan_hoi_luc = now() where id = p_tu_van_id;
end $$;

-- ============ Báo cáo tháng ============
-- Tính tiền hưởng của các lịch giao mẫu trong tháng. Lịch đã khoá sổ thì đọc bản chụp.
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
  ), tv as (                                  -- yêu cầu tư vấn đầu tiên của mỗi lịch
    select distinct on (t.lich_dat_id) t.* from tu_van t where not t.la_goi_them order by t.lich_dat_id, t.yeu_cau_luc
  ), bs_duoc as (
    select l.id, tv.nguoi_tu_van,
      tv.goi_luc is not null and (tv.phan_hoi = 'hai_long' or (tv.phan_hoi is null and tv.goi_luc + make_interval(hours => l.so_gio_cho_phan_hoi) < now())) as la_duoc
    from lich l left join tv on tv.lich_dat_id = l.id
  )
  select l.id, l.nguoi_lay_mau, 'thuc_hien', round(l.tien_xet_nghiem * l.ty_le_nguoi_thuc_hien / 100) from lich l
  union all
  select l.id, case when b.la_duoc then b.nguoi_tu_van end, case when b.la_duoc then 'bac_si' else 'benh_vien' end,
         l.tien_phu_thu - round(l.tien_xet_nghiem * l.ty_le_nguoi_thuc_hien / 100)
  from lich l join bs_duoc b on b.id = l.id
  union all                                   -- gọi thêm bác sĩ: khách trả thêm, chia theo phản hồi bác sĩ đó
  select t.lich_dat_id,
    case when t.phan_hoi = 'hai_long' or (t.phan_hoi is null and t.goi_luc + make_interval(hours => l.so_gio_cho_phan_hoi) < now()) then t.nguoi_tu_van end,
    case when t.phan_hoi = 'hai_long' or (t.phan_hoi is null and t.goi_luc + make_interval(hours => l.so_gio_cho_phan_hoi) < now()) then 'bac_si' else 'benh_vien' end,
    t.tien_goi_them
  from tu_van t join lich l on l.id = t.lich_dat_id where t.la_goi_them and t.goi_luc is not null and t.tien_goi_them > 0
$$;
revoke all on function bao_cao_tinh(date) from public, anon, authenticated;

create or replace function bao_cao_mo(p_thang date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_ky ky_bao_cao; v_dong jsonb;
begin
  if not co_vai_tro(array['to_truong','ke_toan','quan_tri','lay_mau','bac_si']) then raise exception 'Anh/chị không xem được báo cáo'; end if;
  select * into v_ky from ky_bao_cao where thang = date_trunc('month', p_thang)::date;
  with dong as (
    select c.lich_dat_id, c.nguoi_huong, c.vai, c.so_tien from ky_bao_cao_ct c where v_ky.khoa_luc is not null and c.ky_bao_cao_id = v_ky.id
    union all
    select * from bao_cao_tinh(date_trunc('month', p_thang)::date) where v_ky.khoa_luc is null
  ), loc as (                                 -- người chỉ có vai lấy mẫu/bác sĩ chỉ thấy phần của mình
    select d.* from dong d where co_vai_tro(array['to_truong','ke_toan','quan_tri']) or d.nguoi_huong = auth.uid()
  )
  select jsonb_build_object(
    'thang', to_char(p_thang, 'YYYY-MM'), 'da_khoa', v_ky.khoa_luc is not null, 'khoa_luc', v_ky.khoa_luc,
    'tong_hop', coalesce((select jsonb_agg(x order by x.so_tien desc) from (
        select coalesce(n.ho_ten, 'Bệnh viện giữ') as ho_ten, loc.vai, count(distinct loc.lich_dat_id) as so_lich, sum(loc.so_tien) as so_tien
        from loc left join nhan_vien n on n.id = loc.nguoi_huong group by n.ho_ten, loc.vai) x), '[]'),
    'chi_tiet', coalesce((select jsonb_agg(y order by y.ma_lich, y.vai) from (
        select l.ma_lich, l.tien_xet_nghiem, l.tien_phu_thu, coalesce(n.ho_ten, 'Bệnh viện giữ') as ho_ten, loc.vai, loc.so_tien
        from loc join lich_dat l on l.id = loc.lich_dat_id left join nhan_vien n on n.id = loc.nguoi_huong) y), '[]'))
  into v_dong;
  return v_dong;
end $$;

create or replace function bao_cao_khoa(p_thang date)
returns void language plpgsql security definer set search_path = public as $$
declare v_thang date := date_trunc('month', p_thang)::date; v_ky_id bigint;
begin
  if not co_vai_tro(array['ke_toan','quan_tri']) then raise exception 'Chỉ Kế toán hoặc quản trị khoá sổ'; end if;
  if v_thang >= date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'Chỉ khoá sổ tháng đã qua'; end if;
  insert into ky_bao_cao (thang) values (v_thang) on conflict (thang) do nothing;
  select id into v_ky_id from ky_bao_cao where thang = v_thang and khoa_luc is null for update;
  if v_ky_id is null then raise exception 'Tháng này đã khoá sổ'; end if;
  insert into ky_bao_cao_ct (ky_bao_cao_id, lich_dat_id, nguoi_huong, vai, so_tien) select v_ky_id, * from bao_cao_tinh(v_thang);
  update ky_bao_cao set khoa_luc = now(), nguoi_khoa = auth.uid() where id = v_ky_id;
end $$;

-- Tên nhân viên cho màn hình (khách cũng cần biết ai đến lấy mẫu, bác sĩ nào gọi). Chỉ trả họ tên.
create or replace function nhan_vien_ten(p_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select ho_ten from nhan_vien where id = p_id;
$$;

-- ============ Mở màn hình (1 lượt hỏi mỗi màn, chịu RLS) ============
create or replace function danh_muc_mo()
returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'dich_vu', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'ten', ten, 'nhom', nhom, 'don_gia', don_gia, 'can_tu_van', can_tu_van) order by nhom, ten) from dm_dich_vu where hoat_dong), '[]'),
    'cau_hoi', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'thu_tu', thu_tu, 'noi_dung', noi_dung, 'kieu', kieu, 'lua_chon', lua_chon, 'la_bat_buoc', la_bat_buoc) order by thu_tu) from dm_cau_hoi_suc_khoe where hoat_dong), '[]'),
    'dieu_khoan', (select jsonb_build_object('id', id, 'phien_ban', phien_ban, 'noi_dung', noi_dung) from dm_dieu_khoan where hieu_luc_luc <= now() order by id desc limit 1))
$$;

create or replace function toi_mo()
returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'id', auth.uid(),
    'nhan_vien', (select jsonb_build_object('ho_ten', ho_ten) from nhan_vien where id = auth.uid() and hoat_dong),
    'vai_tro', to_jsonb(vai_tro_cua_toi()),
    'khach_hang', (select jsonb_build_object('ho_ten', ho_ten, 'ngay_sinh', ngay_sinh, 'gioi_tinh', gioi_tinh, 'so_dien_thoai', so_dien_thoai, 'so_cccd', so_cccd, 'dia_chi', dia_chi) from khach_hang where id = auth.uid()),
    'so_tb_chua_doc', (select count(*) from thong_bao where nguoi_nhan = auth.uid() and not da_doc))
$$;

-- Một dòng lịch rút gọn cho danh sách.
create or replace function lich_dat_tom_tat(l lich_dat)
returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object('id', l.id, 'ma_lich', l.ma_lich, 'trang_thai', l.trang_thai, 'ngay_hen', l.ngay_hen, 'buoi_hen', l.buoi_hen,
    'dia_chi_lay_mau', l.dia_chi_lay_mau, 'tong_tien', l.tong_tien, 'la_khoa_dich_vu', l.la_khoa_dich_vu,
    'khach', (select jsonb_build_object('ho_ten', k.ho_ten, 'so_dien_thoai', k.so_dien_thoai, 'ngay_sinh', k.ngay_sinh, 'gioi_tinh', k.gioi_tinh) from khach_hang k where k.id = l.khach_hang_id),
    'nguoi_lay_mau', nhan_vien_ten(l.nguoi_lay_mau),
    'so_dv', (select count(*) from lich_dat_dich_vu d where d.lich_dat_id = l.id and d.giai_doan = case when l.trang_thai = 'cho_goi' then 'khach_chon' when l.la_khoa_dich_vu or exists (select 1 from lich_dat_dich_vu c where c.lich_dat_id = l.id and c.giai_doan = 'chot') then 'chot' else 'du_kien' end))
$$;

-- p_loai: cho_goi (chăm sóc) | phan_viec (tổ trưởng) | viec_toi (người lấy mẫu) | nhan_mau | tat_ca
create or replace function lich_dat_ds(p_loai text)
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(lich_dat_tom_tat(l) order by l.ngay_hen, l.buoi_hen desc, l.tao_luc), '[]') from lich_dat l
  where case p_loai
    when 'cho_goi'   then l.trang_thai = 'cho_goi'
    when 'phan_viec' then l.trang_thai in ('da_xac_nhan','da_phan_viec','da_chot_dv')
    when 'viec_toi'  then l.nguoi_lay_mau = auth.uid() and l.trang_thai in ('da_phan_viec','da_nhan_viec','da_chot_dv','da_thu_tien','da_lay_mau')
    when 'nhan_mau'  then l.trang_thai = 'da_giao_mau'
    when 'cua_toi'   then l.khach_hang_id = auth.uid()
    else l.tao_luc > now() - interval '60 days' end
$$;

create or replace function lich_dat_mo(p_lich_dat_id uuid)
returns jsonb language sql stable security invoker set search_path = public as $$
  select lich_dat_tom_tat(l) || jsonb_build_object(
    'ghi_chu_khach', l.ghi_chu_khach, 'ghi_chu_cham_soc', l.ghi_chu_cham_soc, 'ma_bn_his', l.ma_bn_his,
    'tien_xet_nghiem', l.tien_xet_nghiem, 'tien_phu_thu', l.tien_phu_thu, 'kieu_khach_xac_nhan', l.kieu_khach_xac_nhan,
    'la_cua_toi', l.khach_hang_id = auth.uid(), 'la_viec_toi', l.nguoi_lay_mau = auth.uid(),
    'khach_ct', (select jsonb_build_object('so_cccd', k.so_cccd, 'dia_chi', k.dia_chi) from khach_hang k where k.id = l.khach_hang_id),
    'dich_vu', coalesce((select jsonb_agg(jsonb_build_object('dich_vu_id', d.dich_vu_id, 'ten', v.ten, 'giai_doan', d.giai_doan, 'don_gia', coalesce(d.don_gia, v.don_gia)) order by v.nhom, v.ten)
               from lich_dat_dich_vu d join dm_dich_vu v on v.id = d.dich_vu_id where d.lich_dat_id = l.id), '[]'),
    'thanh_toan', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'hinh_thuc', t.hinh_thuc, 'so_tien', t.so_tien, 'trang_thai', t.trang_thai, 'thu_luc', t.thu_luc) order by t.thu_luc)
               from thanh_toan t where t.lich_dat_id = l.id), '[]'),
    'tu_van', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'la_goi_them', t.la_goi_them, 'tien_goi_them', t.tien_goi_them, 'goi_luc', t.goi_luc, 'phan_hoi', t.phan_hoi,
               'bac_si', nhan_vien_ten(t.nguoi_tu_van)) order by t.yeu_cau_luc) from tu_van t where t.lich_dat_id = l.id), '[]'),
    'nhat_ky', coalesce((select jsonb_agg(jsonb_build_object('luc', g.luc, 'hanh_dong', g.hanh_dong, 'ghi_chu', g.ghi_chu,
               'nguoi', coalesce(nhan_vien_ten(g.nguoi_lam), 'Khách')) order by g.luc) from lich_dat_log g where g.lich_dat_id = l.id), '[]'),
    'ket_qua', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'ngay_ket_qua', p.ngay_ket_qua, 'file_path', p.file_path) order by p.ngay_ket_qua desc)
               from phieu_ket_qua p where l.ma_bn_his is not null and p.ma_bn_his = l.ma_bn_his), '[]'))
  from lich_dat l where l.id = p_lich_dat_id
$$;

create or replace function nguoi_lay_mau_ds()
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'ho_ten', n.ho_ten,
    'so_viec_mo', (select count(*) from lich_dat l where l.nguoi_lay_mau = n.id and l.trang_thai in ('da_phan_viec','da_nhan_viec','da_chot_dv','da_thu_tien','da_lay_mau'))) order by n.ho_ten), '[]')
  from nhan_vien n join nhan_vien_vai_tro v on v.nhan_vien_id = n.id where v.vai_tro = 'lay_mau' and n.hoat_dong
$$;

create or replace function thanh_toan_ds()
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'ma_lich', l.ma_lich, 'hinh_thuc', t.hinh_thuc, 'so_tien', t.so_tien, 'trang_thai', t.trang_thai,
    'thu_luc', t.thu_luc, 'nguoi_thu', nhan_vien_ten(t.nguoi_thu)) order by t.trang_thai, t.thu_luc desc), '[]')
  from thanh_toan t join lich_dat l on l.id = t.lich_dat_id
  where t.trang_thai = 'cho_xac_nhan' or t.thu_luc > now() - interval '7 days'
$$;

-- Bác sĩ cần thấy yêu cầu chưa ai nhận (RLS chưa cho vì chưa gắn bác sĩ) → definer + kiểm vai trò.
create or replace function tu_van_ds()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not co_vai_tro(array['bac_si']) then '[]'::jsonb else (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'ma_lich', l.ma_lich, 'la_goi_them', t.la_goi_them, 'yeu_cau_luc', t.yeu_cau_luc, 'goi_luc', t.goi_luc,
    'phan_hoi', t.phan_hoi, 'la_cua_toi', t.nguoi_tu_van = auth.uid(),
    'khach', (select jsonb_build_object('ho_ten', k.ho_ten, 'so_dien_thoai', k.so_dien_thoai) from khach_hang k where k.id = l.khach_hang_id)) order by t.goi_luc nulls first, t.yeu_cau_luc desc), '[]')
  from tu_van t join lich_dat l on l.id = t.lich_dat_id
  where t.goi_luc is null or t.nguoi_tu_van = auth.uid()) end
$$;

create or replace function thong_bao_ds()
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'tieu_de', tieu_de, 'noi_dung', noi_dung, 'lich_dat_id', lich_dat_id, 'da_doc', da_doc, 'tao_luc', tao_luc) order by tao_luc desc), '[]')
  from (select * from thong_bao where nguoi_nhan = auth.uid() order by tao_luc desc limit 50) x
$$;

create or replace function thong_bao_doc(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update thong_bao set da_doc = true where id = p_id and nguoi_nhan = auth.uid();
$$;

-- ============ Quyền gọi ============
do $$ declare v_ham text; begin
  foreach v_ham in array array[
    'khach_hang_luu(text, date, text, text, text, bigint)', 'lich_dat_dang_ky(text, date, text, text, jsonb, bigint[])',
    'lich_dat_xac_nhan(uuid, bigint[], text)', 'lich_dat_phan_viec(uuid, uuid)', 'lich_dat_mo_khoa_dv(uuid, text)',
    'lich_dat_nhan_viec(uuid)', 'lich_dat_chot_dv(uuid, bigint[])', 'lich_dat_khach_xac_nhan(uuid, text, text)',
    'lich_dat_thu_tien(uuid, text)', 'lich_dat_lay_mau(uuid)', 'lich_dat_giao_mau(uuid)', 'lich_dat_nhan_mau(uuid, text)',
    'lich_dat_huy(uuid, text)', 'thanh_toan_xac_nhan(uuid)', 'suc_khoe_xem(uuid)', 'tu_van_yeu_cau(uuid, boolean)',
    'tu_van_da_goi(uuid)', 'tu_van_phan_hoi(uuid, text)', 'bao_cao_mo(date)', 'bao_cao_khoa(date)',
    'nhan_vien_ten(uuid)', 'danh_muc_mo()', 'toi_mo()', 'lich_dat_tom_tat(lich_dat)', 'lich_dat_ds(text)', 'lich_dat_mo(uuid)', 'nguoi_lay_mau_ds()',
    'thanh_toan_ds()', 'tu_van_ds()', 'thong_bao_ds()', 'thong_bao_doc(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', v_ham);
    execute format('grant execute on function public.%s to authenticated', v_ham);
  end loop; end $$;

-- Kho chữ ký khách (riêng tư): người lấy mẫu tải lên thư mục mang id lịch; chỉ người lấy mẫu của lịch, tổ trưởng, quản trị đọc.
insert into storage.buckets (id, name, public) values ('chu_ky', 'chu_ky', false) on conflict do nothing;
create policy chu_ky_ghi on storage.objects for insert to authenticated with check (
  bucket_id = 'chu_ky' and exists (select 1 from lich_dat l where l.id::text = (storage.foldername(name))[1] and l.nguoi_lay_mau = auth.uid()));
create policy chu_ky_doc on storage.objects for select to authenticated using (
  bucket_id = 'chu_ky' and exists (select 1 from lich_dat l where l.id::text = (storage.foldername(name))[1]
    and (l.nguoi_lay_mau = auth.uid() or co_vai_tro(array['to_truong','quan_tri']))));

-- ============ HOÀN TÁC ============
-- drop policy chu_ky_ghi on storage.objects; drop policy chu_ky_doc on storage.objects; delete from storage.buckets where id = 'chu_ky';
-- drop function các hàm ở trên (xem danh sách trong khối "Quyền gọi" và mục Nội bộ, Báo cáo).
