-- 0.7.0: giữ mã truy cập Zalo OA để gửi OTP qua ZNS.
-- Mã truy cập (access token) sống khoảng 25 giờ; mã làm mới (refresh token) sống 3 tháng và chỉ dùng được một lần,
-- mỗi lần làm mới Zalo trả mã làm mới mới. Vì vậy phải lưu ở CSDL (không lưu ở tệp env được) và chỉ một lượt được làm mới cùng lúc.
-- Chỉ edge function (service_role) đọc, ghi. App, khách, nhân viên không thấy bảng này.
create table if not exists zalo_ma_truy_cap (
  id               smallint primary key default 1 check (id = 1),
  ma_truy_cap      text,
  ma_lam_moi       text,
  het_han_luc      timestamptz,
  hat_giong        text,          -- băm SHA-256 của mã làm mới nạp tay lần gần nhất (ZALO_OA_REFRESH_TOKEN); nạp mã khác thì dùng lại từ đầu
  dang_lam_moi_luc timestamptz,   -- khoá: lượt đang làm mới; quá 60 giây coi như bỏ
  loi_cuoi         text,
  cap_nhat_luc     timestamptz not null default now()
);
insert into zalo_ma_truy_cap (id) values (1) on conflict (id) do nothing;
alter table zalo_ma_truy_cap enable row level security;
revoke all on zalo_ma_truy_cap from public, anon, authenticated;
grant select, update on zalo_ma_truy_cap to service_role;

-- HOÀN TÁC:
-- drop table if exists zalo_ma_truy_cap;
