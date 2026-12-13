-- 0.2.2 Tài khoản và lịch GIẢ để bấm thử (13/12/2026). Tên người đều là tên bịa. Không chạy trên bản chính thức.
-- Đăng nhập thử bằng edge function dang-nhap-thu (chỉ khi che_do_thu = 1), không có mật khẩu.
do $$
declare
  v_tk record; v_id uuid; v_ids jsonb := '{}'; v_dv bigint[]; v_l jsonb; v_lich uuid; v_tl jsonb;
begin
  for v_tk in select * from (values
    ('khach',     '84900000001@khach.xn.local', null::text,          null::text[]),
    ('cham_soc',  'cham_soc@thu.xn.local',      'Phạm Thu Hà',       array['cham_soc']),
    ('to_truong', 'to_truong@thu.xn.local',     'Võ Minh Tâm',       array['to_truong','lay_mau']),
    ('lay_mau',   'lay_mau@thu.xn.local',       'Đỗ Thanh Bình',     array['lay_mau']),
    ('lay_mau_2', 'lay_mau_2@thu.xn.local',     'Hồ Ngọc Lan',       array['lay_mau']),
    ('nhan_mau',  'nhan_mau@thu.xn.local',      'Mai Quốc Huy',      array['nhan_mau']),
    ('ke_toan',   'ke_toan@thu.xn.local',       'Trịnh Thu Trang',   array['ke_toan']),
    ('bac_si',    'bac_si@thu.xn.local',        'BS Lâm Hoàng Nam',  array['bac_si']),
    ('quan_tri',  'quan_tri@thu.xn.local',      'Quản trị thử',      array['quan_tri'])) t(ma, email, ho_ten, vai)
  loop
    v_id := gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_tk.email, '', now(), '', '', '', '',
      '{"provider":"email","providers":["email"]}',
      case when v_tk.ma = 'khach' then '{"so_dien_thoai":"0900000001"}'::jsonb else '{}'::jsonb end, now(), now());
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text, 'email', jsonb_build_object('sub', v_id::text, 'email', v_tk.email, 'email_verified', true), now(), now(), now());
    if v_tk.ho_ten is not null then
      insert into nhan_vien (id, ho_ten, so_dien_thoai) values (v_id, v_tk.ho_ten, null);
      insert into nhan_vien_vai_tro (nhan_vien_id, vai_tro) select v_id, unnest(v_tk.vai);
    end if;
    v_ids := v_ids || jsonb_build_object(v_tk.ma, v_id);
  end loop;

  -- khách thử
  perform set_config('request.jwt.claims', json_build_object('sub', v_ids->>'khach')::text, true);
  perform khach_hang_luu('Nguyễn Thị Thử', '1985-03-15', 'nu', null, '12 Đường 30/4, TT Dầu Tiếng', (select max(id) from dm_dieu_khoan));
  v_tl := (select jsonb_agg(jsonb_build_object('cau_hoi_id', id, 'tra_loi',
            case kieu when 'co_khong' then '"khong"'::jsonb when 'chon_nhieu' then '["Không có"]'::jsonb when 'chon_mot' then to_jsonb(lua_chon->>0) else '""'::jsonb end))
           from dm_cau_hoi_suc_khoe where la_bat_buoc);
  select array_agg(id) into v_dv from dm_dich_vu where ma_his in ('GIA-CTM','GIA-GLU','GIA-HBA1C');

  -- 5 lịch ở các bước khác nhau để mỗi vai trò có việc ngay khi bấm thử
  for i in 1..5 loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_ids->>'khach')::text, true);
    v_l := lich_dat_dang_ky('12 Đường 30/4, TT Dầu Tiếng', current_date + i, case when i % 2 = 0 then 'chieu' else 'sang' end, 'Gọi trước khi đến', v_tl, v_dv);
    v_lich := (v_l->>'id')::uuid;
    continue when i = 1;                                   -- lịch 1: chờ chăm sóc gọi
    perform set_config('request.jwt.claims', json_build_object('sub', v_ids->>'cham_soc')::text, true);
    perform lich_dat_xac_nhan(v_lich, v_dv, 'Khách nhịn ăn được từ tối');
    continue when i = 2;                                   -- lịch 2: chờ tổ trưởng phân việc
    perform set_config('request.jwt.claims', json_build_object('sub', v_ids->>'to_truong')::text, true);
    perform lich_dat_phan_viec(v_lich, (v_ids->>'lay_mau')::uuid);
    continue when i = 3;                                   -- lịch 3: chờ người lấy mẫu nhận việc
    perform set_config('request.jwt.claims', json_build_object('sub', v_ids->>'lay_mau')::text, true);
    perform lich_dat_nhan_viec(v_lich);
    continue when i = 4;                                   -- lịch 4: đã nhận việc, chờ chốt dịch vụ
    perform lich_dat_chot_dv(v_lich, v_dv);
    perform lich_dat_khach_xac_nhan(v_lich, 'ky_tren_may_nv', v_lich::text || '/chu_ky_thu.png');
    perform lich_dat_thu_tien(v_lich, 'tien_mat');
    perform lich_dat_lay_mau(v_lich);
    perform lich_dat_giao_mau(v_lich);                     -- lịch 5: chờ nhận mẫu, tiền chờ kế toán xác nhận
  end loop;
end $$;

-- HOÀN TÁC (xoá toàn bộ dữ liệu thử)
-- delete from lich_dat where khach_hang_id in (select id from auth.users where email like '%@khach.xn.local' or email like '%@thu.xn.local');
-- delete from auth.users where email like '%@thu.xn.local' or email = '84900000001@khach.xn.local';
