-- 0.5.0 sửa (21/12/2026): cấp quản trị XN đầu tiên bỏ qua tài khoản thử.
-- Lỗi gặp trên máy chủ 19/12: dữ liệu thử có sẵn "Quản trị thử" (vai_noi_bo quan_tri), nên noi-qlhc.sh bat
-- thấy "đã có quản trị" và không cấp cho anh Linh. Tài khoản thử = người có trong nguon_nhan_su_thu (danh sách QLHC giả).
-- Cũng vậy khi bỏ vai Quản trị: quản trị cuối cùng là quản trị thật cuối cùng, không tính tài khoản thử.
-- Chạy sau 0.5.0_dang_nhap_nhan_vien.sql. Chạy lại được.

create or replace function la_tai_khoan_thu(p_nguon_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from nguon_nhan_su_thu where nguoi_dung_id = p_nguon_id)
$$;
revoke all on function la_tai_khoan_thu(uuid) from public, anon, authenticated;

create or replace function vai_noi_bo_cap_quan_tri_dau(p_nguon_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_nguon_id is null then raise exception 'Thiếu nguoi_dung_id'; end if;
  if la_tai_khoan_thu(p_nguon_id) then raise exception 'Không cấp quản trị đầu tiên cho tài khoản thử'; end if;
  if exists (select 1 from vai_noi_bo where vai_tro = 'quan_tri' and ket_thuc_luc is null and not la_tai_khoan_thu(nguon_id)) then return false; end if;
  insert into vai_noi_bo (nguon_id, vai_tro) values (p_nguon_id, 'quan_tri');
  return true;
end $$;
revoke all on function vai_noi_bo_cap_quan_tri_dau(uuid) from public, anon, authenticated;
grant execute on function vai_noi_bo_cap_quan_tri_dau(uuid) to service_role;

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
     and not exists (select 1 from vai_noi_bo where nguon_id <> p_nguon_id and vai_tro = 'quan_tri' and ket_thuc_luc is null
                       and not la_tai_khoan_thu(nguon_id)) then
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

-- Đã nối QLHC thật (nguon_nhan_su = qlhc): đóng vai cấp trong app của tài khoản thử (không xoá, còn lịch sử).
update vai_noi_bo set ket_thuc_luc = now()
 where ket_thuc_luc is null and la_tai_khoan_thu(nguon_id)
   and (select gia_tri from cau_hinh_he_thong where khoa = 'nguon_nhan_su') = 'qlhc';

-- HOÀN TÁC: chạy lại vai_noi_bo_cap_quan_tri_dau và vai_noi_bo_luu trong 0.5.0_dang_nhap_nhan_vien.sql, rồi
-- drop function la_tai_khoan_thu(uuid);
