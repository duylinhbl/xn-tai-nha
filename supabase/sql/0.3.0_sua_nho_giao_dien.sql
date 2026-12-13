-- 0.3.0 (13/12/2026): hai chỗ lộ ra khi dựng giao diện.
-- 1. Báo lỗi sai bước hiện tên bước bằng chữ tiếng Việt, không hiện mã (trước: 'đang ở bước "cho_goi"').
-- 2. Khách hủy lịch chưa ai nhận (chờ gọi) thì báo nhóm chăm sóc; trước đây không ai được báo.
create or replace function trang_thai_ten(p_trang_thai text)
returns text language sql immutable set search_path = public as $$
  select case p_trang_thai
    when 'cho_goi' then 'chờ gọi xác nhận' when 'da_xac_nhan' then 'đã xác nhận' when 'da_phan_viec' then 'đã phân việc'
    when 'da_nhan_viec' then 'đã nhận việc' when 'da_chot_dv' then 'đã chốt dịch vụ' when 'da_thu_tien' then 'đã thu tiền'
    when 'da_lay_mau' then 'đã lấy mẫu' when 'da_giao_mau' then 'đã giao mẫu' when 'da_nhan_mau' then 'lab đã nhận mẫu'
    when 'huy' then 'đã hủy' else p_trang_thai end
$$;

create or replace function lich_dat_lay_de_sua(p_lich_dat_id uuid, p_trang_thai text[])
returns lich_dat language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat;
begin
  select * into v_lich from lich_dat where id = p_lich_dat_id for update;
  if not found then raise exception 'Không tìm thấy lịch đặt'; end if;
  if not (v_lich.trang_thai = any (p_trang_thai)) then
    raise exception 'Lịch % đang ở bước "%", không làm bước này được. Mở lại lịch để xem bước mới nhất.', v_lich.ma_lich, trang_thai_ten(v_lich.trang_thai);
  end if;
  return v_lich;
end $$;
revoke execute on function lich_dat_lay_de_sua(uuid, text[]) from public, anon, authenticated;

create or replace function lich_dat_huy(p_lich_dat_id uuid, p_ly_do text)
returns void language plpgsql security definer set search_path = public as $$
declare v_lich lich_dat; v_nguoi uuid;
begin
  if coalesce(trim(p_ly_do), '') = '' then raise exception 'Phải ghi lý do hủy'; end if;
  v_lich := lich_dat_lay_de_sua(p_lich_dat_id, array['cho_goi','da_xac_nhan','da_phan_viec','da_nhan_viec','da_chot_dv']);
  if not (v_lich.khach_hang_id = auth.uid() or co_vai_tro(array['cham_soc','to_truong'])) then
    raise exception 'Anh/chị không được hủy lịch này'; end if;
  update lich_dat set trang_thai = 'huy', sua_luc = now() where id = p_lich_dat_id;
  perform lich_dat_ghi_log(p_lich_dat_id, 'huy', p_ly_do);
  if v_lich.khach_hang_id = auth.uid() then
    v_nguoi := coalesce(v_lich.nguoi_lay_mau, v_lich.nguoi_cham_soc);
    if v_nguoi is null then
      perform thong_bao_gui_vai_tro('cham_soc', 'Khách hủy ' || v_lich.ma_lich, p_ly_do, p_lich_dat_id);
    else
      perform thong_bao_gui(v_nguoi, 'Khách hủy ' || v_lich.ma_lich, p_ly_do, p_lich_dat_id);
    end if;
  else
    perform thong_bao_gui(v_lich.khach_hang_id, 'Lịch ' || v_lich.ma_lich || ' đã hủy', p_ly_do, p_lich_dat_id);
  end if;
end $$;
revoke execute on function lich_dat_huy(uuid, text) from public, anon;
grant execute on function lich_dat_huy(uuid, text) to authenticated;

-- HOÀN TÁC: chạy lại hai hàm lich_dat_lay_de_sua, lich_dat_huy trong 0.2.0_buoc_lich_dat.sql; drop function trang_thai_ten(text);
