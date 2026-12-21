-- 0.5.0 Dữ liệu GIẢ cho đăng nhập nhân viên (19/12/2026). Chỉ chế độ thử. Tên người đều là tên bịa.
-- Đứng thay QLHC khi chưa nối: tài khoản "QLHC giả" <SĐT>@bv.local trên auth của chính XN (cùng cách đổi SĐT thành email như QLHC),
-- và các dòng nhân sự trong nguon_nhan_su_thu (cùng hình dạng view giao_tiep.nhan_su_xn).
-- Mật khẩu chung của mọi tài khoản giả: XnThu@2026 (chỉ mở được dữ liệu giả, như nút vào thử theo vai).
-- Bảy người gắn vào nhân viên giả sẵn có của 0.2.2, để đăng nhập là thấy ngay việc giả của họ.
-- Bác sĩ, nhận mẫu, quản trị thử có vai cấp trong app (vai_noi_bo), không có quyền xn_* bên QLHC.
do $$
declare
  v_tk record; v_auth uuid; v_nguon uuid; v_nv uuid;
begin
  -- Đã nối QLHC thật thì không nạp tài khoản thử nữa
  if (select gia_tri from cau_hinh_he_thong where khoa = 'nguon_nhan_su') = 'qlhc' then
    raise notice 'nguon_nhan_su = qlhc: bỏ qua dữ liệu thử nhân viên'; return;
  end if;
  for v_tk in select * from (values
    -- sdt,          họ tên,               khoa/phòng,                đang làm, vai QLHC,                         vai cấp trong app XN,   gắn vào nhân viên giả
    ('0911000001', 'Phạm Thu Hà',        'Phòng Kế hoạch tổng hợp', true,  array['xn_tu_van'],                 array[]::text[],       'cham_soc@thu.xn.local'),
    ('0911000002', 'Võ Minh Tâm',        'Khoa Xét nghiệm',         true,  array['xn_to_truong','xn_lay_mau'], array[]::text[],       'to_truong@thu.xn.local'),
    ('0911000003', 'Đỗ Thanh Bình',      'Khoa Khám bệnh',          true,  array['xn_lay_mau'],                array[]::text[],       'lay_mau@thu.xn.local'),
    ('0911000004', 'Trịnh Thu Trang',    'Phòng Tài chính kế toán', true,  array['xn_ke_toan'],                array[]::text[],       'ke_toan@thu.xn.local'),
    ('0911000005', 'BS Lâm Hoàng Nam',   'Khoa Nội',                true,  array[]::text[],                    array['bac_si'],       'bac_si@thu.xn.local'),
    ('0911000006', 'Hồ Văn Nghỉ',        'Khoa Khám bệnh',          false, array['xn_lay_mau'],                array[]::text[],       null),   -- đã nghỉ việc
    ('0911000007', 'Lê Thị Chưa',        'Khoa Ngoại',              true,  array[]::text[],                    array[]::text[],       null),   -- chưa có vai nào
    ('0911000008', 'Nguyễn Văn Mới',     'Khoa Hồi sức cấp cứu',    true,  array['xn_lay_mau'],                array[]::text[],       null),   -- lần đầu vào XN: tự tạo tài khoản
    ('0911000009', 'Quản trị thử',       'Phòng Tổ chức hành chính', true, array[]::text[],                    array['quan_tri'],     'quan_tri@thu.xn.local'),
    ('0911000010', 'Mai Quốc Huy',       'Khoa Xét nghiệm',         true,  array[]::text[],                    array['nhan_mau'],     'nhan_mau@thu.xn.local')
  ) t(sdt, ho_ten, khoa, dang_lam, vai, vai_xn, gan_vao)
  loop
    v_auth := gen_random_uuid(); v_nguon := gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values (v_auth, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_tk.sdt || '@bv.local',
      extensions.crypt('XnThu@2026', extensions.gen_salt('bf')), now(), '', '', '', '',
      '{"provider":"email","providers":["email"],"qlhc_gia":true}', '{}', now(), now());
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_auth, v_auth::text, 'email', jsonb_build_object('sub', v_auth::text, 'email', v_tk.sdt || '@bv.local', 'email_verified', true), now(), now(), now());
    insert into nguon_nhan_su_thu (nguoi_dung_id, auth_id, ho_ten, so_dien_thoai, ten_khoa_phong, dang_lam, vai)
    values (v_nguon, v_auth, v_tk.ho_ten, v_tk.sdt, v_tk.khoa, v_tk.dang_lam, v_tk.vai);
    insert into vai_noi_bo (nguon_id, vai_tro) select v_nguon, unnest(v_tk.vai_xn);
    if v_tk.gan_vao is not null then
      select id into v_nv from auth.users where email = v_tk.gan_vao;
      update nhan_vien set nguon_id = v_nguon, nguon_dang_lam = v_tk.dang_lam where id = v_nv;
      if not found then raise exception 'Không thấy nhân viên giả % (chưa nạp 0.2.2?)', v_tk.gan_vao; end if;
    end if;
  end loop;
  -- Nghề nghiệp giả theo danh mục QLHC 2.11.0; Lê Thị Chưa để trống như người chưa được điền nghề
  update nguon_nhan_su_thu s set nghe_nghiep_ma = x.ma, ten_nghe_nghiep = x.ten from (values
    ('0911000001', 'dieu_duong', 'Điều dưỡng'), ('0911000002', 'ktv_xet_nghiem', 'Kỹ thuật viên xét nghiệm'),
    ('0911000003', 'ktv_xet_nghiem', 'Kỹ thuật viên xét nghiệm'), ('0911000004', 'ke_toan', 'Kế toán'),
    ('0911000005', 'bac_si', 'Bác sĩ'), ('0911000006', 'ktv_xet_nghiem', 'Kỹ thuật viên xét nghiệm'),
    ('0911000008', 'dieu_duong', 'Điều dưỡng'), ('0911000009', 'hanh_chinh', 'Hành chính'),
    ('0911000010', 'ktv_xet_nghiem', 'Kỹ thuật viên xét nghiệm')) x(sdt, ma, ten)
  where s.so_dien_thoai = x.sdt;
end $$;

-- HOÀN TÁC (xoá dữ liệu giả của bản này; nhân viên XN tạo khi thử đăng nhập có email @nv.xn.local)
-- delete from nhan_vien_dong_bo_log where nguon_id in (select nguoi_dung_id from nguon_nhan_su_thu);
-- delete from vai_noi_bo where nguon_id in (select nguoi_dung_id from nguon_nhan_su_thu);
-- delete from auth.users where email like '%@nv.xn.local';      -- nhân viên tự tạo khi thử (nếu đã được giao lịch giả thì xoá lịch giả trước)
-- update nhan_vien set nguon_id = null where nguon_id in (select nguoi_dung_id from nguon_nhan_su_thu);
-- delete from nguon_nhan_su_thu;
-- delete from auth.users where email like '%@bv.local';
