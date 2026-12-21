-- Kiểm bác sĩ gọi lại tư vấn (0.5.0), theo thiết kế 04/12 và các điểm chốt 19/12. Tự hoàn tác bằng RAISE ở cuối.
-- Kết quả mong đợi: lỗi 'KIEM_XONG ...'. Giờ hành chính được đặt ngay trong bài để không phụ thuộc giờ chạy.
do $$
declare
  v_kh uuid := gen_random_uuid(); v_bs1 uuid := gen_random_uuid(); v_bs2 uuid := gen_random_uuid(); v_bs3 uuid := gen_random_uuid();
  v_tt uuid := gen_random_uuid(); v_kt uuid := gen_random_uuid(); v_qt uuid := gen_random_uuid();
  v_lich uuid := gen_random_uuid(); v_lich2 uuid := gen_random_uuid(); v_lich3 uuid := gen_random_uuid();
  v_ch bigint := (select max(id) from cau_hinh_phu_thu);
  r jsonb; v_tv uuid; v_tv2 uuid; v_tv3 uuid; v_tt_id uuid; v_loi text; v_so int; v_ds jsonb;
  dat_ai text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1, ''role'', ''authenticated'')::text, true)';
  mo_ca_ngay text := $q$update cau_hinh_he_thong set gia_tri = case khoa when 'gio_lam_sang' then '00:00-12:00' when 'gio_lam_chieu' then '12:00-23:59' else '1' end
                        where khoa in ('gio_lam_sang','gio_lam_chieu','lam_thu_7','lam_chu_nhat')$q$;
  dong_ca_ngay text := $q$update cau_hinh_he_thong set gia_tri = 'tat' where khoa in ('gio_lam_sang','gio_lam_chieu')$q$;
begin
  insert into auth.users (id, instance_id, aud, role, email) select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u::text || '@kiem.local'
    from unnest(array[v_kh, v_bs1, v_bs2, v_bs3, v_tt, v_kt, v_qt]) u;
  insert into nhan_vien (id, ho_ten) values (v_bs1, 'BS Một'), (v_bs2, 'BS Hai'), (v_bs3, 'BS Ba'), (v_tt, 'TT Kiểm'), (v_kt, 'KT Kiểm'), (v_qt, 'QT Kiểm');
  insert into nhan_vien_vai_tro values (v_bs1, 'bac_si'), (v_bs2, 'bac_si'), (v_bs3, 'bac_si'), (v_tt, 'to_truong'), (v_kt, 'ke_toan'), (v_qt, 'quan_tri');
  insert into khach_hang (id, ho_ten, ngay_sinh, gioi_tinh, so_dien_thoai, dia_chi, so_cccd) values (v_kh, 'Khách Kiểm', '1980-01-01', 'nu', '0909999777', '1 Đường Kiểm', '079180000001');
  insert into lich_dat (id, ma_lich, khach_hang_id, dia_chi_lay_mau, ngay_hen, buoi_hen, trang_thai, cau_hinh_phu_thu_id, tien_xet_nghiem, tien_phu_thu, ma_bn_his) values
    (v_lich,  'XN9999-00001', v_kh, '1 Đường Kiểm', current_date, 'sang', 'da_nhan_mau', v_ch, 100000, 20000, 'BNK1'),
    (v_lich2, 'XN9999-00002', v_kh, '1 Đường Kiểm', current_date, 'sang', 'da_lay_mau', v_ch, 100000, 20000, null),
    (v_lich3, 'XN9999-00003', v_kh, '1 Đường Kiểm', current_date, 'sang', 'da_nhan_mau', v_ch, 100000, 20000, 'BNK3');
  insert into lich_dat_log (lich_dat_id, hanh_dong, luc) values (v_lich, 'giao_mau', now()), (v_lich3, 'giao_mau', now());
  insert into phieu_ket_qua (ma_bn_his, lich_dat_id, ngay_ket_qua, file_path, da_ky) values ('BNK3', v_lich3, current_date, 'thu/BNK3.pdf', true);
  execute mo_ca_ngay;

  -- 1. chỉ nhờ khi có kết quả; khách chọn BS Một, hình thức video, có câu hỏi: chỉ BS Một được báo
  execute dat_ai using v_kh;
  if not (bac_si_ds() @> jsonb_build_array(jsonb_build_object('id', v_bs1, 'ho_ten', 'BS Một'))) then raise exception '1. khách không thấy danh sách bác sĩ'; end if;
  begin perform tu_van_yeu_cau(v_lich, false, v_bs1); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Có kết quả xét nghiệm rồi%' then raise exception '1a. nhờ tư vấn khi chưa có kết quả: %', v_loi; end if;
  begin perform tu_van_yeu_cau(v_lich2, false, null); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Có kết quả xét nghiệm rồi%' then raise exception '1b. lịch chưa có mã BN: %', v_loi; end if;
  insert into phieu_ket_qua (ma_bn_his, lich_dat_id, ngay_ket_qua, file_path, da_ky) values ('BNK1', v_lich, current_date, 'thu/BNK1.pdf', true);
  begin perform tu_van_yeu_cau(v_lich, false, v_bs1, 'zalo'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Hình thức tư vấn không hợp lệ%' then raise exception '1c. hình thức lạ: %', v_loi; end if;
  r := tu_van_yeu_cau(v_lich, false, v_bs1, 'video', 'Đường huyết 7,2 có sao không?'); v_tv := (r->>'id')::uuid;
  if not (r->>'trong_gio')::boolean or (r->>'cho_thanh_toan')::boolean then raise exception '1d. kết quả nhờ tư vấn: %', r; end if;
  if not exists (select 1 from tu_van where id = v_tv and trang_thai = 'cho_goi' and hinh_thuc = 'video' and cau_hoi like 'Đường huyết%' and la_khach_chon) then raise exception '1e. ca lưu sai'; end if;
  if not exists (select 1 from thong_bao where nguoi_nhan = v_bs1 and tu_van_id = v_tv) or exists (select 1 from thong_bao where nguoi_nhan = v_bs2 and tu_van_id = v_tv) then raise exception '1f. báo sai bác sĩ'; end if;
  begin perform tu_van_yeu_cau(v_lich, false, null); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Anh/chị đang có một yêu cầu%' then raise exception '1g. nhờ chồng ca: %', v_loi; end if;
  if (lich_dat_mo(v_lich)->'tu_van'->0->>'cau_hoi') is null then raise exception '1h. khách không thấy câu hỏi của mình'; end if;
  execute dat_ai using v_bs2;
  if jsonb_array_length(tu_van_ds()) <> 0 then raise exception '1i. BS Hai thấy ca của BS Một'; end if;
  begin perform tu_van_ho_so(v_tv); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception '1j. BS Hai mở được hồ sơ ca BS Một'; end if;

  -- 2. BS Một mở hồ sơ (ghi lịch sử, có câu hỏi, có phiếu kết quả, không CCCD); gọi 3 lần không được: đóng ca, báo khách kèm giờ
  execute dat_ai using v_bs1;
  v_ds := tu_van_ds();
  if jsonb_array_length(v_ds) <> 1 or v_ds->0->'khach'->>'so_dien_thoai' <> '0909999777' or v_ds->0->>'hinh_thuc' <> 'video' then raise exception '2. danh sách BS Một: %', v_ds; end if;
  r := tu_van_ho_so(v_tv);
  if r->'ca'->>'cau_hoi' not like 'Đường huyết%' or r::text like '%079180000001%' or r::text like '%1 Đường Kiểm%'
     or jsonb_array_length(r->'lich'->0->'ket_qua') + jsonb_array_length(r->'lich'->1->'ket_qua') + jsonb_array_length(r->'lich'->2->'ket_qua') <> 2
     or (r->'ca'->>'so_lan_goi_toi_da')::int <> 3 then raise exception '2b. hồ sơ: %', r; end if;
  if not exists (select 1 from xem_ho_so_log where khach_hang_id = v_kh and nguoi_xem = v_bs1 and tu_van_id = v_tv) then raise exception '2c. không ghi lịch sử xem'; end if;
  perform tu_van_ghi_lan_goi(v_tv, 'khong_lien_lac', 'Thuê bao');
  perform tu_van_ghi_lan_goi(v_tv, 'khong_lien_lac', null);
  if (select trang_thai from tu_van where id = v_tv) <> 'cho_goi' or exists (select 1 from thong_bao where nguoi_nhan = v_kh and tieu_de like 'Bác sĩ đã gọi nhưng%') then
    raise exception '2d. mới 2 lần mà đã đóng ca hoặc đã báo khách'; end if;
  perform tu_van_ghi_lan_goi(v_tv, 'khong_lien_lac', 'Không nghe máy');
  if not exists (select 1 from tu_van where id = v_tv and trang_thai = 'khong_lien_lac' and goi_luc is null and ket_thuc_luc is not null) then raise exception '2e. 3 lần không được mà chưa đóng ca'; end if;
  if not exists (select 1 from thong_bao where nguoi_nhan = v_kh and tieu_de = 'Bác sĩ đã gọi nhưng không liên lạc được' and noi_dung like 'Bác sĩ đã gọi 3 lần (%') then raise exception '2f. không báo khách đủ 3 lần'; end if;
  begin perform tu_van_ghi_lan_goi(v_tv, 'da_tu_van', null); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Ca này đã đóng%' then raise exception '2g. ghi sau khi đóng: %', v_loi; end if;
  execute dat_ai using v_kh;
  if jsonb_array_length(lich_dat_mo(v_lich)->'tu_van'->0->'lan_khong_lien_lac') <> 3 then raise exception '2h. khách không thấy thời điểm 3 lần gọi'; end if;
  begin perform tu_van_phan_hoi(v_tv, 'hai_long'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Bác sĩ chưa tư vấn xong%' then raise exception '2i. đánh giá khi chưa tư vấn: %', v_loi; end if;

  -- 3. không liên lạc được thì nhờ lại vẫn miễn phí; BS Một tư vấn xong; khách Hài lòng một lần
  r := tu_van_yeu_cau(v_lich, false, v_bs1, 'goi', null); v_tv := (r->>'id')::uuid;
  if (r->>'can_dong_y') is not null or (r->>'tien_goi_them')::numeric <> 0 then raise exception '3. nhờ lại sau khi gọi không được mà bắt trả thêm: %', r; end if;
  execute dat_ai using v_bs1;
  perform tu_van_ghi_lan_goi(v_tv, 'da_tu_van', 'Đã giải thích chỉ số đường huyết');
  if not exists (select 1 from tu_van where id = v_tv and trang_thai = 'da_tu_van' and goi_luc is not null) then raise exception '3b. đã tư vấn mà chưa đóng ca'; end if;
  if jsonb_array_length(tu_van_ho_so(v_tv)->'tu_van_truoc') <> 4 then raise exception '3c. hồ sơ thiếu ghi chú các lần gọi'; end if;
  execute dat_ai using v_kh;
  perform tu_van_phan_hoi(v_tv, 'hai_long');
  begin perform tu_van_phan_hoi(v_tv, 'chua_hai_long'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Đã ghi nhận đánh giá%' then raise exception '3d. đánh giá hai lần: %', v_loi; end if;

  -- 4. ngoài giờ: gọi thêm phải đồng ý trả thêm, bác sĩ khác; trả xong (Kế toán xác nhận) mới mở ca; chưa báo bác sĩ tới đầu giờ làm
  execute dong_ca_ngay;
  r := tu_van_yeu_cau(v_lich, false, null);
  if not coalesce((r->>'can_dong_y')::boolean, false) or (r->>'tien_goi_them')::numeric <> 6000 then raise exception '4. gọi thêm chưa hỏi đồng ý: %', r; end if;
  begin perform tu_van_yeu_cau(v_lich, true, v_bs1); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Bác sĩ này đã tư vấn%' then raise exception '4b. gọi thêm đúng bác sĩ cũ: %', v_loi; end if;
  r := tu_van_yeu_cau(v_lich, true, null); v_tv2 := (r->>'id')::uuid;
  if not (r->>'cho_thanh_toan')::boolean then raise exception '4c. gọi thêm chưa chờ trả tiền: %', r; end if;
  perform tu_van_huy(v_tv2);
  if not exists (select 1 from tu_van where id = v_tv2 and trang_thai = 'huy') or exists (select 1 from thanh_toan where tu_van_id = v_tv2 and trang_thai <> 'huy') then raise exception '4d. hủy gọi thêm sai'; end if;
  r := tu_van_yeu_cau(v_lich, true, null, 'nhan', 'Hỏi thêm về chế độ ăn'); v_tv2 := (r->>'id')::uuid;
  select id into v_tt_id from thanh_toan where tu_van_id = v_tv2 and trang_thai = 'cho_xac_nhan' and so_tien = 6000 and hinh_thuc = 'qr';
  if v_tt_id is null then raise exception '4e. không tạo khoản thu gọi thêm'; end if;
  if not exists (select 1 from thong_bao t where t.nguoi_nhan = v_kt and t.lich_dat_id = v_lich and t.tieu_de like 'Cần xác nhận tiền gọi thêm%') then raise exception '4f. không báo Kế toán'; end if;
  if exists (select 1 from thong_bao where tu_van_id = v_tv2) then raise exception '4g. chưa trả tiền mà đã báo bác sĩ'; end if;
  execute dat_ai using v_bs2;
  if jsonb_array_length(tu_van_ds()) <> 0 then raise exception '4h. bác sĩ thấy ca chưa trả tiền'; end if;
  execute dat_ai using v_kt;
  perform thanh_toan_xac_nhan(v_tt_id);
  if not exists (select 1 from tu_van where id = v_tv2 and trang_thai = 'cho_goi' and bao_bac_si_luc is null) then raise exception '4i. trả tiền xong chưa mở ca, hoặc báo bác sĩ ngoài giờ'; end if;
  if not exists (select 1 from thong_bao where nguoi_nhan = v_kh and tieu_de = 'Đã nhận tiền gọi thêm bác sĩ') then raise exception '4j. không báo khách đã nhận tiền'; end if;
  if not (thanh_toan_ds() @> jsonb_build_array(jsonb_build_object('id', v_tt_id, 'la_goi_them_bac_si', true))) then raise exception '4k. Kế toán không thấy đây là tiền gọi thêm'; end if;
  execute dat_ai using v_bs1;
  if exists (select 1 from jsonb_array_elements(tu_van_ds()) x where (x->>'id')::uuid = v_tv2) then raise exception '4l. BS Một (đã tư vấn lịch này) vẫn thấy ca gọi thêm: %', tu_van_ds(); end if;
  execute dat_ai using v_bs2;
  if jsonb_array_length(tu_van_ds()) <> 1 then raise exception '4m. BS Hai không thấy ca chung đã trả tiền'; end if;
  begin perform tu_van_nhan_ca(v_tv2); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Ngoài giờ hành chính%' then raise exception '4n. nhận ca ngoài giờ: %', v_loi; end if;
  update tu_van set cho_tu_luc = now() - interval '3 days' where id = v_tv2;
  r := tu_van_dinh_ky();
  if (r->>'bao_bac_si')::int <> 0 or (r->>'bao_to_truong')::int <> 0 then raise exception '4o. ngoài giờ mà vẫn báo: %', r; end if;

  -- 5. vào giờ: báo bác sĩ (trừ BS Một); quá 120 phút giờ hành chính báo tổ trưởng một lần; tổ trưởng chuyển BS Ba
  execute mo_ca_ngay;
  r := tu_van_dinh_ky();
  if (r->>'bao_bac_si')::int <> 1 or (r->>'bao_to_truong')::int <> 1 then raise exception '5. đầu giờ phải báo bác sĩ và tổ trưởng: %', r; end if;
  if not exists (select 1 from thong_bao where nguoi_nhan = v_bs2 and tu_van_id = v_tv2) or exists (select 1 from thong_bao where nguoi_nhan = v_bs1 and tu_van_id = v_tv2) then raise exception '5b. báo sai bác sĩ'; end if;
  if not exists (select 1 from thong_bao where nguoi_nhan = v_tt and lich_dat_id = v_lich and tieu_de like 'Khách chờ bác sĩ quá 120 phút%') then raise exception '5c. tổ trưởng không nhận thông báo'; end if;
  r := tu_van_dinh_ky();
  if (r->>'bao_bac_si')::int <> 0 or (r->>'bao_to_truong')::int <> 0 then raise exception '5d. báo lặp: %', r; end if;
  execute dat_ai using v_bs1;
  begin perform tu_van_nhan_ca(v_tv2); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Anh/chị đã tư vấn lịch này%' then raise exception '5e. bác sĩ cũ nhận ca gọi thêm: %', v_loi; end if;
  begin perform tu_van_chuyen(v_tv2, v_bs3); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception '5f. bác sĩ chuyển được ca'; end if;
  execute dat_ai using v_tt;
  begin perform tu_van_chuyen(v_tv2, v_bs1); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Bác sĩ này đã tư vấn%' then raise exception '5g. chuyển cho bác sĩ cũ: %', v_loi; end if;
  perform tu_van_chuyen(v_tv2, v_bs3);
  if not exists (select 1 from tu_van where id = v_tv2 and nguoi_tu_van = v_bs3 and bao_qua_han_luc is null and cho_tu_luc = now()) then raise exception '5h. chuyển ca sai'; end if;
  if not exists (select 1 from thong_bao where nguoi_nhan = v_bs3 and tu_van_id = v_tv2 and noi_dung like 'Tổ trưởng chuyển%') then raise exception '5i. không báo bác sĩ mới'; end if;

  -- 6. BS Ba tư vấn; khách không đánh giá quá 24 giờ: không đánh giá được nữa, ghi "không tương tác"
  execute dat_ai using v_bs3;
  if tu_van_ho_so(v_tv2)->'ca'->>'hinh_thuc' <> 'nhan' then raise exception '6. bác sĩ không thấy hình thức khách chọn'; end if;
  perform tu_van_ghi_lan_goi(v_tv2, 'da_tu_van', 'Nhắn Zalo hướng dẫn chế độ ăn');
  update tu_van set goi_luc = now() - interval '25 hours' where id = v_tv2;
  execute dat_ai using v_kh;
  begin perform tu_van_phan_hoi(v_tv2, 'chua_hai_long'); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi not like 'Đã quá 24 giờ%' then raise exception '6b. đánh giá sau 24 giờ: %', v_loi; end if;
  r := tu_van_dinh_ky();
  if (r->>'khong_tuong_tac')::int <> 1 or (select phan_hoi from tu_van where id = v_tv2) <> 'khong_tuong_tac' then raise exception '6c. không ghi không tương tác: %', r; end if;

  -- 7. lịch 3: gọi 3 lần không được → bệnh viện giữ 6%
  r := tu_van_yeu_cau(v_lich3, false, v_bs2); v_tv3 := (r->>'id')::uuid;
  execute dat_ai using v_bs2;
  perform tu_van_ghi_lan_goi(v_tv3, 'khong_lien_lac'); perform tu_van_ghi_lan_goi(v_tv3, 'khong_lien_lac'); perform tu_van_ghi_lan_goi(v_tv3, 'khong_lien_lac');

  -- 8. báo cáo tháng: lịch 1 = 14% + 6% BS Một (Hài lòng) + gọi thêm 6.000 BS Ba (không tương tác); lịch 3 = 6% bệnh viện
  select count(*) into v_so from bao_cao_tinh(date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh')::date) b
   where (b.lich_dat_id = v_lich and b.vai = 'thuc_hien' and b.so_tien = 14000)
      or (b.lich_dat_id = v_lich and b.vai = 'bac_si' and b.nguoi_huong = v_bs1 and b.so_tien = 6000)
      or (b.lich_dat_id = v_lich and b.vai = 'bac_si' and b.nguoi_huong = v_bs3 and b.so_tien = 6000)
      or (b.lich_dat_id = v_lich3 and b.vai = 'benh_vien' and b.nguoi_huong is null and b.so_tien = 6000);
  if v_so <> 4 or (select count(*) from bao_cao_tinh(date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh')::date) b where b.lich_dat_id in (v_lich, v_lich3)) <> 5 then
    raise exception '8. báo cáo chia tiền sai: %', (select jsonb_agg(to_jsonb(b)) from bao_cao_tinh(date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh')::date) b where b.lich_dat_id in (v_lich, v_lich3));
  end if;

  -- 8b. (0.5.1) giá lẻ: Giá DV 85.670, khách trả 103.000; gọi thêm 6.000 (6% = 5.140 làm tròn lên nghìn).
  --     Bác sĩ được đúng 6% Giá DV; chênh làm tròn (196 phụ thu, 860 gọi thêm) bệnh viện giữ.
  update lich_dat set tien_xet_nghiem = 85670, tien_phu_thu = 17330 where id = v_lich;
  select count(*) into v_so from bao_cao_tinh(date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh')::date) b
   where b.lich_dat_id = v_lich and ((b.vai = 'thuc_hien' and b.so_tien = 11994)
      or (b.vai = 'bac_si' and b.nguoi_huong = v_bs1 and b.so_tien = 5140) or (b.vai = 'bac_si' and b.nguoi_huong = v_bs3 and b.so_tien = 5140)
      or (b.vai = 'benh_vien' and b.so_tien = 196) or (b.vai = 'benh_vien' and b.so_tien = 860));
  if v_so <> 5 or (select count(*) from bao_cao_tinh(date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh')::date) b where b.lich_dat_id = v_lich) <> 5 then
    raise exception '8b. chia tiền khi làm tròn sai: %', (select jsonb_agg(to_jsonb(b)) from bao_cao_tinh(date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh')::date) b where b.lich_dat_id = v_lich);
  end if;

  -- 9. giờ hành chính mặc định: T2-T6 7:00-11:30, 13:00-17:00; thứ 7, chủ nhật tắt; quản trị bật được thứ 7
  update cau_hinh_he_thong set gia_tri = case khoa when 'gio_lam_sang' then '07:00-11:30' when 'gio_lam_chieu' then '13:00-17:00' else '0' end
   where khoa in ('gio_lam_sang','gio_lam_chieu','lam_thu_7','lam_chu_nhat');
  if phut_gio_hanh_chinh('2026-12-21 16:00+07', '2026-12-22 08:00+07') <> 120 then raise exception '9. phút giờ hành chính T2 sang T3 sai: %', phut_gio_hanh_chinh('2026-12-21 16:00+07', '2026-12-22 08:00+07'); end if;
  if phut_gio_hanh_chinh('2026-12-18 16:30+07', '2026-12-21 07:30+07') <> 60 then raise exception '9b. qua thứ 7, chủ nhật sai: %', phut_gio_hanh_chinh('2026-12-18 16:30+07', '2026-12-21 07:30+07'); end if;
  if la_gio_hanh_chinh('2026-12-21 12:00+07') or not la_gio_hanh_chinh('2026-12-21 13:30+07') or la_gio_hanh_chinh('2026-12-19 09:00+07') then raise exception '9c. trong/ngoài giờ sai'; end if;
  if mo_ta_gio_hanh_chinh() <> 'Thứ 2 đến thứ 6, 07h00 đến 11h30 và 13h00 đến 17h00' then raise exception '9d. mô tả giờ: %', mo_ta_gio_hanh_chinh(); end if;
  execute dat_ai using v_kh;
  begin perform gio_hanh_chinh_luu(true, false); v_loi := null; exception when others then v_loi := sqlerrm; end;
  if v_loi is null then raise exception '9e. khách đổi được giờ làm'; end if;
  execute dat_ai using v_qt;
  perform gio_hanh_chinh_luu(true, false);
  if phut_gio_hanh_chinh('2026-12-18 16:30+07', '2026-12-21 07:30+07') <> 570 or not (gio_hanh_chinh()->>'lam_thu_7')::boolean
     or mo_ta_gio_hanh_chinh() not like 'Thứ 2 đến thứ 7,%' then raise exception '9f. bật thứ 7 chưa ăn'; end if;

  -- 10. quyền
  if has_function_privilege('authenticated', 'tu_van_dinh_ky()', 'execute') or has_function_privilege('authenticated', 'ho_so_khach_json(uuid)', 'execute')
     or has_function_privilege('authenticated', 'cau_hinh_lay(text, text)', 'execute') or has_function_privilege('authenticated', 'tu_van_bao_ca_moi(uuid)', 'execute')
     or has_function_privilege('anon', 'tu_van_ds()', 'execute') or has_function_privilege('anon', 'gio_hanh_chinh()', 'execute')
     or not has_function_privilege('authenticated', 'tu_van_huy(uuid)', 'execute') then raise exception '10. quyền gọi hàm sai'; end if;

  raise exception 'KIEM_XONG tu_van_goi_lai: 11 nhóm đạt';
end $$;
