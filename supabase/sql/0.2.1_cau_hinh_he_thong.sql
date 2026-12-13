-- 0.2.1 Cấu hình hệ thống đọc từ edge function (13/12/2026)
-- che_do_thu: '1' = bật đăng nhập nhanh theo vai trò và hiện mã OTP giả. Bản chính thức phải là '0'.
-- otp_kenh: 'gia' | 'zalo'. Khoá bí mật Zalo vẫn để ở biến bí mật của edge function, không để ở đây.
create table cau_hinh_he_thong (
  khoa     text primary key check (khoa in ('che_do_thu','otp_kenh')),
  gia_tri  text not null,
  sua_luc  timestamptz not null default now()
);
alter table cau_hinh_he_thong enable row level security;
create policy doc on cau_hinh_he_thong for select to anon, authenticated using (true);   -- app cần biết đang chế độ thử để hiện nút
insert into cau_hinh_he_thong (khoa, gia_tri) values ('che_do_thu','1'), ('otp_kenh','gia');

-- HOÀN TÁC
-- drop table cau_hinh_he_thong;
