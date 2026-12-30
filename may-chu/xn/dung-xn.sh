#!/usr/bin/env bash
# Dựng app XN tại nhà lên ngăn /srv/xn của máy chủ nền. CHỈ DỮ LIỆU GIẢ, chế độ thử bật, OTP kênh giả.
# Dùng (trên máy chủ, trong thư mục đã giải nén gói):  sudo bash dung-xn.sh
# Chạy lại an toàn: SQL đã nạp thì bỏ qua (ghi dấu ở /srv/xn/.sql-da-nap), functions và override ghi đè có sao lưu.
# Không đụng /srv/qlhc, tên miền hanhchinh, tường lửa, SSH. Gặp lỗi là dừng ngay, in lý do.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Chạy bằng sudo" >&2; exit 1; }
GOI=$(cd "$(dirname "$0")" && pwd)
D=/srv/xn; API=api-xn.benhviencaosudautieng.vn; IP=103.151.241.245
DAU=$D/.sql-da-nap; CU=$D/.cu/$(date +%F_%H%M%S)
buoc() { printf '\n== %s\n' "$*"; }
ok()   { printf '  ✓ %s\n' "$*"; }
dung() { printf '  ✗ %s\nDUNG_XN_LOI\n' "$*" >&2; exit 1; }
doc_env() { grep -m1 "^$1=" "$D/.env" | cut -d= -f2-; }
dc() { (cd "$D" && docker compose "$@"); }
# psql trong container db. $1 = vai đăng nhập. Mật khẩu lấy từ biến môi trường của container, không qua dòng lệnh máy chủ.
psql_db() {
  local vai=$1; shift
  if [[ $vai == postgres ]]; then
    dc exec -T db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -h localhost -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@"' sh "$@"
  else
    dc exec -T db psql -U supabase_admin -d postgres -X -q -v ON_ERROR_STOP=1 "$@"
  fi
}

buoc "0. Kiểm trước"
for l in docker python3 curl getent; do command -v $l >/dev/null || dung "Thiếu lệnh $l"; done
[[ -f $D/.env && -f $D/docker-compose.yml ]] || dung "Chưa có ngăn $D (chạy: sudo /srv/nen/bin/them-app xn $API xn.benhviencaosudautieng.vn 8001)"
grep -qx 'TEN_APP=xn' $D/.env || dung "$D/.env không phải của app xn"
grep -q '=SINH_TU_DONG$' $D/.env && dung "Còn khoá chưa sinh trong $D/.env"
[[ $(doc_env CONG_QUAN_TRI) == 8001 ]] || dung "Cổng quản trị của xn không phải 8001"
for f in docker-compose.override.yml docker-compose.override.noi-qlhc.yml tests/luong_lich_dat.sql tests/dang_nhap_nhan_vien.sql tests/tu_van_goi_lai.sql tests/nap_gia_his.sql tests/ket_qua_lis.sql tests/zalo_ma.sql nap-zalo.sh thu-vai-tro.py; do [[ -f $GOI/$f ]] || dung "Gói thiếu $f"; done
ls "$GOI"/sql/*.sql >/dev/null 2>&1 || dung "Gói thiếu thư mục sql"
getent ahostsv4 $API | awk '{print $1}' | grep -qx "$IP" && ok "$API trỏ về $IP" || dung "$API chưa trỏ về $IP (DNS chưa nhận). Chờ vài phút rồi chạy lại"
tr=$(free -m | awk '/Mem:/{print $7}'); (( tr > 700 )) && ok "RAM còn trống $tr MB" || dung "RAM trống chỉ $tr MB, không đủ dựng thêm XN"
(cd /srv/qlhc 2>/dev/null && docker compose ps --format '{{.Service}}:{{.Health}}' | tr '\n' ' ' | sed 's/^/  • QLHC trước khi dựng: /'; echo) || true

buoc "0b. Lưu bản quay lại CSDL XN"
mkdir -p "$CU"
if dc ps --status running --services 2>/dev/null | grep -qx db; then
  dc exec -T db pg_dump -U supabase_admin -d postgres -Fc >"$CU/csdl-truoc.dump" || dung "Không lưu được bản CSDL trước khi lên bản"
  chmod 600 "$CU/csdl-truoc.dump"; ok "Đã lưu $CU/csdl-truoc.dump ($(du -h "$CU/csdl-truoc.dump" | cut -f1))"
else echo "  • CSDL XN chưa chạy (lần dựng đầu), không có gì để lưu"; fi

buoc "1. Sửa kiểm tra sức khoẻ storage (chỉ ngăn XN)"
mkdir -p "$CU"
[[ -f $D/docker-compose.override.yml ]] && cp -a $D/docker-compose.override.yml "$CU/"
BAN_OVERRIDE=docker-compose.override.yml
if docker network inspect giao_tiep_xn >/dev/null 2>&1; then BAN_OVERRIDE=docker-compose.override.noi-qlhc.yml; fi   # đã có mạng riêng tới CSDL QLHC
install -m 644 "$GOI/$BAN_OVERRIDE" $D/docker-compose.override.yml
dc config -q || dung "docker compose config báo lỗi sau khi thêm override"
ok "Đã đặt $D/docker-compose.override.yml (bản $BAN_OVERRIDE)"
[[ -f $D/bi-mat-dong-bo.env ]] && chmod 600 $D/bi-mat-dong-bo.env

buoc "2. Chép edge functions"
F=$D/volumes/functions
[[ -f $F/main/index.ts ]] || dung "Thiếu bộ định tuyến $F/main (mẫu ngăn hỏng)"
for t in "$GOI"/functions/*/; do
  ten=$(basename "$t")
  [[ $ten == main ]] && dung "Gói không được có thư mục functions/main"
  [[ -d $F/$ten ]] && { mkdir -p "$CU/functions"; cp -a "$F/$ten" "$CU/functions/"; rm -rf -- "${F:?}/$ten"; }
  cp -a "$t" "$F/$ten"
done
chown -R root:root $F
ok "Đã chép: $(ls "$GOI/functions" | tr '\n' ' ')"

buoc "3. Chạy ngăn XN"
# 30/12: bat-app dựng lại xn.caddy từ khuôn, làm mất khoá IP phần khách (@khach_ngoai). Giữ bản có khoá, dựng xong chép lại ngay.
CADDY_XN=/srv/nen/caddy/app/xn.caddy; KHOA_IP=""
if [[ -f $CADDY_XN ]] && grep -q khach_ngoai $CADDY_XN; then KHOA_IP=$CU/xn.caddy.co-khoa; cp -a $CADDY_XN $KHOA_IP; fi
giu_khoa_ip() {
  [[ -n $KHOA_IP ]] || return 0
  grep -q khach_ngoai $CADDY_XN && return 0
  cp -a $KHOA_IP $CADDY_XN
  docker exec nen-caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || dung "Khoá IP phần khách: cấu hình Caddy không hợp lệ sau khi chép lại"
  docker exec nen-caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || dung "Khoá IP phần khách: nạp lại Caddy lỗi"
  ok "Giữ khoá IP phần khách (chép lại xn.caddy có @khach_ngoai)"
}
trap giu_khoa_ip EXIT
if ! /srv/nen/bin/bat-app xn; then
  for p in $(dc ps --format '{{.Service}} {{.Health}}' | awk '$2!="healthy"{print $1}'); do
    echo "--- nhật ký $p (40 dòng cuối)"; dc logs --tail 40 "$p" 2>&1 | grep -viE 'key|password|secret|token' || true
  done
  dung "bat-app xn chưa xong"
fi
giu_khoa_ip

buoc "4. Nạp CSDL (tệp SQL chưa nạp)"
touch $DAU
co_bang=$(psql_db supabase_admin -tAc "select to_regclass('public.lich_dat') is not null")
if [[ ! -s $DAU && $co_bang == t ]]; then dung "CSDL đã có bảng lich_dat nhưng chưa có dấu đã nạp. Không nạp chồng, cần xem tay"; fi
for f in "$GOI"/sql/*.sql; do
  ten=$(basename "$f")
  grep -qx "$ten" $DAU && { echo "  • $ten đã nạp trước đó, bỏ qua"; continue; }
  if out=$(psql_db postgres -1 <"$f" 2>&1); then ok "$ten (vai postgres)"
  else
    echo "  • $ten với vai postgres lỗi: $(tail -2 <<<"$out")"
    out=$(psql_db supabase_admin -1 <"$f" 2>&1) || dung "$ten lỗi: $(tail -5 <<<"$out")"
    ok "$ten (vai supabase_admin)"
  fi
  echo "$ten" >>$DAU
done
psql_db supabase_admin -c "notify pgrst, 'reload schema'" >/dev/null
sleep 3

buoc "5. Kiểm luồng lịch đặt trên CSDL (tự hoàn tác)"
out=$(psql_db supabase_admin <"$GOI/tests/luong_lich_dat.sql" 2>&1 || true)
grep -q 'KIEM_XONG' <<<"$out" && ok "$(grep -o 'KIEM_XONG[^"]*' <<<"$out" | head -1)" || dung "Kiểm luồng hỏng: $(tail -5 <<<"$out")"
for t in dang_nhap_nhan_vien tu_van_goi_lai nap_gia_his ket_qua_lis zalo_ma; do
  out=$(psql_db supabase_admin <"$GOI/tests/$t.sql" 2>&1 || true)
  grep -q 'KIEM_XONG' <<<"$out" && ok "$(grep -o 'KIEM_XONG[^"]*' <<<"$out" | head -1)" || dung "Kiểm $t hỏng: $(tail -5 <<<"$out")"
done
psql_db supabase_admin -tAc "select 1 from cron.job where jobname = 'xn_tu_van_dinh_ky'" 2>/dev/null | grep -q 1 && ok "Hẹn giờ việc tư vấn định kỳ (10 phút một lần)" || echo "  • Chưa có hẹn giờ xn_tu_van_dinh_ky (pg_cron): ca ngoài giờ chưa tự báo bác sĩ, ca chờ lâu chưa báo tổ trưởng, chưa tự ghi không tương tác"
cauhinh=$(psql_db supabase_admin -tAc "select string_agg(khoa||'='||gia_tri, ' ' order by khoa) from cau_hinh_he_thong where khoa in ('che_do_thu','otp_kenh')")
case $cauhinh in
  "che_do_thu=1 otp_kenh=gia")  ok "Cấu hình: $cauhinh (chế độ thử, OTP giả)" ;;
  "che_do_thu=0 otp_kenh=zalo") ok "Cấu hình: $cauhinh (chạy thật, OTP qua Zalo)" ;;
  *) dung "Cấu hình lạ: $cauhinh" ;;
esac
grep -q '^ZALO_APP_ID=' $D/bi-mat-functions.env 2>/dev/null && ok "Đã có khoá Zalo OA trong bi-mat-functions.env" || echo "  • Chưa nạp khoá Zalo OA (nap-zalo.sh khi bệnh viện có OA)"
NGUON=$(psql_db supabase_admin -tAc "select gia_tri from cau_hinh_he_thong where khoa = 'nguon_nhan_su'")
ok "Nguồn nhân sự: $NGUON (thu = danh sách giả; qlhc = đã nối QLHC bằng noi-qlhc.sh)"
so=$(psql_db supabase_admin -tAc "select (select count(*) from dm_dich_vu)||' dịch vụ, '||(select count(*) from nhan_vien)||' nhân viên giả, '||(select count(*) from lich_dat)||' lịch giả'")
ok "Dữ liệu: $so"

buoc "6. Kiểm qua HTTPS https://$API"
ANON=$(doc_env ANON_KEY)
for _ in $(seq 1 24); do curl -fs -m 8 -o /dev/null -H "apikey: $ANON" https://$API/auth/v1/health && break; sleep 5; done
curl -fs -m 8 -o /dev/null -H "apikey: $ANON" https://$API/auth/v1/health && ok "Auth trả lời, chứng chỉ HTTPS hợp lệ" || dung "https://$API chưa trả lời (xem: docker logs nen-caddy --tail 50)"
# Khoá IP phần khách (@khach_ngoai) có thể chặn chính máy chủ: 403 không nội dung là khoá chặn, không phải hỏng.
r=$(curl -sS -m 8 -w '\n%{http_code}' -H "apikey: $ANON" "https://$API/rest/v1/cau_hinh_he_thong?select=khoa") || dung "REST lỗi"
ma=${r##*$'\n'}; r=${r%$'\n'*}
if grep -q che_do_thu <<<"$r"; then ok "REST đọc được bảng cau_hinh_he_thong"
elif [[ $ma == 403 && -z $r ]]; then ok "REST: khoá IP phần khách chặn máy chủ (đúng)"
else dung "REST trả lạ: $ma $r"; fi
r=$(curl -sS -m 60 -w '\n%{http_code}' -X POST -H "apikey: $ANON" -H "Content-Type: application/json" -d '{}' https://$API/functions/v1/dang-nhap-thu)
ma=${r##*$'\n'}; r=${r%$'\n'*}
if grep -q 'Vai trò không có' <<<"$r"; then ok "Edge function chạy và đọc được CSDL"
elif [[ $ma == 403 && -z $r ]]; then
  r=$(curl -sS -m 60 -X POST -H "apikey: $ANON" -H "Content-Type: application/json" -d '{}' http://127.0.0.1:8001/functions/v1/dang-nhap-thu)
  grep -q 'Vai trò không có' <<<"$r" && ok "Edge function chạy (gọi trong máy; ngoài HTTPS bị khoá IP chặn, đúng)" || dung "Edge function trả lạ: $r"
else dung "Edge function trả lạ: $ma $r"; fi
c=$(curl -s -m 8 -o /dev/null -w '%{http_code}' https://$API/pg/) ; [[ $c == 404 ]] && ok "Đường quản trị bị chặn từ ngoài" || dung "Đường /pg/ trả $c, phải là 404"

buoc "7. Chạy thử các vai trò và đăng nhập nhân viên bằng tài khoản giả"
NGUON_NHAN_SU=$NGUON python3 -I "$GOI/thu-vai-tro.py" "https://$API" $D/.env || dung "Có vai trò chạy thử hỏng"

buoc "8. Kiểm toàn máy (XN chưa có bản sao lưu là đúng: bản đầu chạy lúc 01:30 đêm nay)"
/srv/nen/bin/kiem-tra || true

echo
echo "Khoá công khai (KEY trong config.js của app, không phải khoá bí mật):"
echo "$ANON"
echo "DUNG_XN_XONG"
