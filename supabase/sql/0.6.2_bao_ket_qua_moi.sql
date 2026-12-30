-- 0.6.2 (30/12/2026): báo khách có kết quả mới. Theo quy trình 04/12: cầu nối nạp phiếu đã duyệt → app báo khách.
-- Cầu nối không đổi: hàm hẹn giờ 10 phút một lần quét phiếu được hiện mà chưa báo, gửi vào mục Thông báo
-- của mọi tài khoản khách có SĐT gắn với mã BN đó (kể cả mã cùng CCCD). Chỉ báo phiếu có kết quả trong 7 ngày gần đây.
-- Người chưa có tài khoản thì không ai nhận, phiếu vẫn đánh dấu đã báo.

alter table phieu_ket_qua add column da_bao_luc timestamptz;
update phieu_ket_qua set da_bao_luc = now() where da_bao_luc is null;    -- phiếu đã có trước bản này: không báo lại
alter table thong_bao add column phieu_ket_qua_id uuid references phieu_ket_qua (id) on delete cascade;

-- Tài khoản khách theo SĐT (hồ sơ khách hoặc tài khoản tạo lúc OTP), trừ nhân viên. Ngược với ket_qua_sdt_cua_toi().
create or replace function khach_theo_sdt(p_sdt text) returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from khach_hang where so_dien_thoai = p_sdt
  union
  select u.id from auth.users u where sdt_chuan(u.raw_user_meta_data ->> 'so_dien_thoai') = p_sdt
  except
  select id from nhan_vien
$$;

create or replace function ket_qua_bao_moi() returns int
language plpgsql security definer set search_path = public as $$
declare v_p record; v_dem int := 0;
begin
  for v_p in select p.id, p.ma_bn_his, p.ngay_ket_qua from phieu_ket_qua p
             where p.da_bao_luc is null and p.ma_phieu_lis not like 'THU-%' and phieu_duoc_hien(p.id)
             order by p.ngay_ket_qua limit 500 for update skip locked loop
    if v_p.ngay_ket_qua >= current_date - 7 then                        -- phiếu cũ của mã mới gắn SĐT: chỉ đánh dấu, không báo
    insert into thong_bao (nguoi_nhan, tieu_de, noi_dung, phieu_ket_qua_id)
    select distinct k, 'Có kết quả xét nghiệm', 'Ngày ' || to_char(v_p.ngay_ket_qua, 'DD/MM/YYYY'), v_p.id
    from nguoi_benh_sdt s, khach_theo_sdt(s.so_dien_thoai) k
    where s.ma_bn_his in (select v_p.ma_bn_his
                          union select n2.ma_bn_his from nguoi_benh n1 join nguoi_benh n2 on n2.so_cccd = n1.so_cccd
                                where n1.ma_bn_his = v_p.ma_bn_his and n1.so_cccd is not null);
    end if;
    update phieu_ket_qua set da_bao_luc = now() where id = v_p.id;
    v_dem := v_dem + 1;
  end loop;
  return v_dem;
end $$;
revoke all on function khach_theo_sdt(text), ket_qua_bao_moi() from public, anon, authenticated;

create or replace function thong_bao_ds()
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'tieu_de', tieu_de, 'noi_dung', noi_dung, 'lich_dat_id', lich_dat_id,
           'tu_van_id', tu_van_id, 'phieu_ket_qua_id', phieu_ket_qua_id, 'da_doc', da_doc, 'tao_luc', tao_luc) order by tao_luc desc), '[]')
  from (select * from thong_bao where nguoi_nhan = auth.uid() order by tao_luc desc limit 50) x
$$;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('xn_ket_qua_bao_moi', '*/10 * * * *', 'select public.ket_qua_bao_moi()');
  else
    raise notice 'Không có pg_cron: chưa hẹn giờ ket_qua_bao_moi()';
  end if;
end $$;

-- ============ HOÀN TÁC ============
-- select cron.unschedule('xn_ket_qua_bao_moi');
-- drop function ket_qua_bao_moi(); drop function khach_theo_sdt(text);
-- chạy lại thong_bao_ds() trong 0.5.0_tu_van_goi_lai.sql;
-- alter table thong_bao drop column phieu_ket_qua_id; alter table phieu_ket_qua drop column da_bao_luc;
