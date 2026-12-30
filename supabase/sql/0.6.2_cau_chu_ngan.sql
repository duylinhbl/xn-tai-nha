-- 0.6.2 (30/12/2026): câu báo lỗi của máy chủ viết ngắn theo kiểu phần mềm hành chính (anh Linh yêu cầu 30/12:
-- bỏ chữ gợi ý, chữ thừa). Chỉ đổi chữ trong thân hàm, không đổi nghiệp vụ, quyền, tham số.
-- Cách làm: lấy định nghĩa từng hàm public có câu cũ (pg_get_functiondef), thay câu, chạy lại CREATE OR REPLACE (giữ quyền).

create temporary table _doi_cau (cu text primary key, moi text not null) on commit drop;
insert into _doi_cau values
  ('Anh/chị chưa khai báo hồ sơ', 'Chưa khai hồ sơ'),
  ('Anh/chị chưa đồng ý điều khoản xử lý dữ liệu mới nhất', 'Chưa đồng ý điều khoản xử lý dữ liệu'),
  ('Anh/chị không xem được báo cáo', 'Không có quyền xem báo cáo'),
  ('Anh/chị không được giao lịch này nên không xem được câu trả lời sức khỏe', 'Không được giao lịch này'),
  ('Anh/chị không được hủy lịch này', 'Không được hủy lịch này'),
  ('Anh/chị đang có một yêu cầu chờ bác sĩ gọi lại', 'Đang có yêu cầu chờ bác sĩ gọi lại'),
  ('Anh/chị đã phản hồi rồi', 'Đã phản hồi'),
  ('Anh/chị đã tư vấn lịch này, ca gọi thêm phải do bác sĩ khác nhận', 'Đã tư vấn lịch này, ca gọi thêm do bác sĩ khác nhận'),
  ('Bác sĩ này hiện không nhận tư vấn, anh/chị chọn bác sĩ khác', 'Bác sĩ này không nhận tư vấn'),
  ('Bác sĩ này đã tư vấn cho anh/chị, gọi thêm thì chọn bác sĩ khác', 'Bác sĩ này đã tư vấn, chọn bác sĩ khác'),
  ('Ca này không phải của anh/chị', 'Ca không thuộc tài khoản này'),
  ('Câu hỏi dài quá, anh/chị viết gọn dưới 1.000 chữ', 'Câu hỏi tối đa 1.000 chữ'),
  ('Không tìm thấy lịch của anh/chị', 'Không có lịch'),
  ('Không tìm thấy yêu cầu tư vấn của anh/chị', 'Không có yêu cầu tư vấn'),
  ('Lịch này không giao cho anh/chị', 'Lịch không giao cho tài khoản này');

do $$
declare r record; v_def text; v_doi record; v_dem int := 0;
begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' and exists (select 1 from _doi_cau d where position(d.cu in p.prosrc) > 0) loop
    v_def := pg_get_functiondef(r.oid);
    for v_doi in select * from _doi_cau loop v_def := replace(v_def, v_doi.cu, v_doi.moi); end loop;
    execute v_def; v_dem := v_dem + 1;
  end loop;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and exists (select 1 from _doi_cau d where position(d.cu in p.prosrc) > 0)) then
    raise exception '0.6.2: còn hàm giữ câu cũ';
  end if;
  raise notice '0.6.2: đổi câu trong % hàm', v_dem;
end $$;

-- ============ HOÀN TÁC ============
-- Chạy lại khối trên với cột đổi chỗ: insert into _doi_cau select moi, cu from (values …) như trên, tức thay "moi" về "cu".
-- Hoặc khôi phục từ bản lưu trước khi đưa lên (/srv/xn/.cu/<ngày giờ>/).
