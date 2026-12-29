#!/usr/bin/env bash
# Nối đăng nhập nhân viên app XN vào QLHC thật (QLHC 2.10.0 hoặc 2.11.0). CHỈ CHẠY KHI ANH ĐỒNG Ý.
#   sudo bash noi-qlhc.sh kiem                        chỉ kiểm, không đổi gì (ngoài chép mật khẩu xn_dong_bo về /srv/xn, quyền 600)
#        (cuối bước kiểm: tìm quản trị XN đầu tiên trong view theo họ tên, mặc định "Bùi Lê Duy Linh", in ra để anh xác nhận)
#   sudo bash noi-qlhc.sh kiem --quan-tri-ten "Họ Tên"   tìm theo họ tên khác
#   sudo bash noi-qlhc.sh bat --quan-tri-id <mã in ở bước kiểm>   kiểm lại rồi mới đổi cấu hình XN sang nhân sự QLHC, cấp quản trị XN đầu tiên
# Mạng giao_tiep_xn (internal) và mật khẩu /srv/xn/bi-mat-dong-bo.env (root 600, biến XN_DONG_BO_MK) do kênh QLHC làm 19/12.
# Đọc QLHC (không ghi gì vào QLHC): view giao_tiep.nhan_su_xn bằng tài khoản chỉ đọc xn_dong_bo, khoá CÔNG KHAI trong /srv/qlhc/.env.
# Không in mật khẩu ra màn hình. Gặp lỗi là dừng, in NOI_QLHC_LOI.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Chạy bằng sudo" >&2; exit 1; }
CHE_DO=${1:-}; TEN_QT="Bùi Lê Duy Linh"; ID_QT=""
case "${2:-}" in
  --quan-tri-ten) TEN_QT="${3:-}" ;;
  --quan-tri-id)  ID_QT=$(tr -cd '0-9a-f-' <<<"${3:-}") ;;
esac
[[ $CHE_DO == kiem || $CHE_DO == bat ]] || { echo "Dùng: noi-qlhc.sh kiem [--quan-tri-ten \"Họ Tên\"] | bat --quan-tri-id <mã in ở bước kiểm>" >&2; exit 1; }
[[ $CHE_DO == kiem || $ID_QT =~ ^[0-9a-f-]{36}$ ]] || { echo "Chế độ bat cần --quan-tri-id <mã quản trị XN đầu tiên, in ở cuối bước kiem>" >&2; exit 1; }
D=/srv/xn; Q=/srv/qlhc; MANG=giao_tiep_xn; API_QLHC=https://api-hanhchinh.benhviencaosudautieng.vn; API_XN=https://api-xn.benhviencaosudautieng.vn
ok()   { printf '  ✓ %s\n' "$*"; }
dung() { printf '  ✗ %s\nNOI_QLHC_LOI\n' "$*" >&2; exit 1; }
doc() { grep -m1 "^$2=" "$1" 2>/dev/null | cut -d= -f2- || true; }
psql_xn() { (cd $D && docker compose exec -T db psql -U supabase_admin -d postgres -X -q -v ON_ERROR_STOP=1 "$@"); }
# Hỏi view QLHC đúng như functions XN sẽ hỏi: tài khoản xn_dong_bo, qua tên qlhc-db trên mạng riêng (chạy psql trong container Postgres QLHC).
psql_dong_bo() { docker exec -i -e PGPASSWORD="$MK" -e PGCONNECT_TIMEOUT=5 qlhc-db-1 psql -h qlhc-db -U xn_dong_bo -d postgres -X -q -tA -v ON_ERROR_STOP=1 "$@"; }

echo "== 1. Mạng riêng $MANG"
docker network inspect $MANG >/dev/null 2>&1 || dung "Chưa có mạng $MANG (việc kênh QLHC, xem viec-qlhc-truoc-dang-nhap-xn.md mục 1)"
tv=$(docker network inspect -f '{{range .Containers}}{{.Name}} {{end}}' $MANG)
grep -qw qlhc-db-1 <<<"$tv" || dung "Postgres QLHC (qlhc-db-1) chưa vào mạng $MANG"
grep -qw xn-functions-1 <<<"$tv" || dung "functions XN chưa vào mạng $MANG: chạy lại dung-xn.sh (tự chọn bản override đã nối QLHC)"
ok "Trên $MANG có: $tv"
LA=$(tr ' ' '\n' <<<"$tv" | grep -v -e '^$' -e '^qlhc-db-1$' -e '^xn-functions-1$' || true)
[[ -z $LA ]] || dung "Mạng $MANG có thêm container lạ: $LA (chỉ được Postgres QLHC và functions XN)"
docker port qlhc-db-1 2>/dev/null | grep -q . && dung "Postgres QLHC đang mở cổng ra máy: $(docker port qlhc-db-1 | tr '\n' ' ')"
ok "Postgres QLHC không mở cổng ra ngoài"

echo "== 2. Mật khẩu xn_dong_bo"
if [[ ! -f $D/bi-mat-dong-bo.env ]] && grep -q '^XN_DONG_BO_MK=' $Q/bi-mat-dong-bo.env 2>/dev/null; then
  install -m 600 /dev/null $D/bi-mat-dong-bo.env
  grep -m1 '^XN_DONG_BO_MK=' $Q/bi-mat-dong-bo.env >$D/bi-mat-dong-bo.env
  ok "Chép mật khẩu từ $Q/bi-mat-dong-bo.env sang $D/bi-mat-dong-bo.env (không in ra)"
fi
[[ -f $D/bi-mat-dong-bo.env ]] || dung "Không thấy $D/bi-mat-dong-bo.env (QLHC 2.10.0 đặt XN_DONG_BO_MK ở đây). Hỏi kênh QLHC đã lưu ở đâu"
chmod 600 $D/bi-mat-dong-bo.env
MK=$(doc $D/bi-mat-dong-bo.env XN_DONG_BO_MK)
[[ -n $MK ]] || dung "$D/bi-mat-dong-bo.env không có dòng XN_DONG_BO_MK="
ok "Có mật khẩu xn_dong_bo, tệp chỉ root đọc"

echo "== 3. Đọc view giao_tiep.nhan_su_xn bằng xn_dong_bo"
so=$(psql_dong_bo -c "select count(*) || ' người, ' || count(*) filter (where auth_id is not null) || ' có tài khoản, ' || count(*) filter (where con_lam_xn) || ' đang có vai XN' from giao_tiep.nhan_su_xn") \
  || dung "xn_dong_bo không đọc được view (sai mật khẩu, chưa cho kết nối, hoặc view chưa có)"
ok "View: $so"
cot=$(psql_dong_bo -c "select string_agg(column_name || ':' || data_type, ',' order by ordinal_position) from information_schema.columns where table_schema = 'giao_tiep' and table_name = 'nhan_su_xn'")
# 8 cột QLHC 2.10.0; QLHC 2.11.0 thêm 2 cột nghề nghiệp ở cuối. App XN đọc được cả hai dạng.
COT8='nguoi_dung_id:uuid,auth_id:uuid,ho_ten:text,so_dien_thoai:text,ten_khoa_phong:text,dang_lam:boolean,vai:ARRAY,con_lam_xn:boolean'
if [[ $cot == "$COT8" ]]; then ok "View đúng 8 cột app XN dùng (chưa có cột nghề nghiệp, màn cấp vai không lọc theo nghề)"
elif [[ $cot == "$COT8,nghe_nghiep_ma:text,ten_nghe_nghiep:text" ]]; then ok "View 8 cột + 2 cột nghề nghiệp (QLHC 2.11.0)"
else dung "View khác các cột đã chốt: $cot"; fi
psql_dong_bo -c "select 1 from public.nguoi_dung limit 1" >/dev/null 2>&1 && dung "xn_dong_bo đọc được public.nguoi_dung (phải bị chặn)"
ok "xn_dong_bo không đọc được bảng gốc"

echo "== 4. Cổng đăng nhập QLHC cho tên miền app XN (CORS) và khoá công khai"
curl -si -m 8 -X OPTIONS "$API_QLHC/auth/v1/token?grant_type=password" -H 'Origin: https://xn.benhviencaosudautieng.vn' -H 'Access-Control-Request-Method: POST' \
  | grep -qi '^access-control-allow-origin' && ok "Auth QLHC cho app XN gọi" || dung "Auth QLHC chưa cho https://xn.benhviencaosudautieng.vn gọi (CORS)"
ANON_QLHC=$(doc $Q/.env ANON_KEY)
[[ $ANON_QLHC == eyJ* ]] || dung "Không đọc được khoá công khai ANON_KEY trong $Q/.env"
ok "Có khoá công khai QLHC"

# Một dòng mô tả người trong view để anh nhận ra: họ tên · khoa/phòng · nghề · SĐT che 7 số đầu · trạng thái · mã
MO_TA="ho_ten || ' · ' || coalesce(ten_khoa_phong, 'chưa có khoa/phòng') || ' · ' || coalesce(to_jsonb(v)->>'ten_nghe_nghiep', 'chưa có nghề')
  || ' · SĐT ' || coalesce('*******' || right(so_dien_thoai, 3), 'trống')
  || case when not dang_lam then ' · ĐÃ KHOÁ' when auth_id is null then ' · CHƯA CÓ TÀI KHOẢN ĐĂNG NHẬP' else '' end || ' · mã ' || nguoi_dung_id"

if [[ $CHE_DO == kiem ]]; then
  echo "== 5. Quản trị XN đầu tiên: tìm theo họ tên \"$TEN_QT\" (chưa cấp gì)"
  ds=$(psql_dong_bo -v ten="$TEN_QT" <<<"select $MO_TA from giao_tiep.nhan_su_xn v
    where regexp_replace(lower(trim(ho_ten)), '\s+', ' ', 'g') = regexp_replace(lower(trim(:'ten')), '\s+', ' ', 'g') order by dang_lam desc, ho_ten")
  if [[ -z $ds ]]; then echo "  • Không thấy ai tên \"$TEN_QT\" trong view. Chạy lại với --quan-tri-ten \"Họ Tên đúng như trên QLHC\""
  else
    sed 's/^/  • /' <<<"$ds"
    n=$(grep -c . <<<"$ds")
    [[ $n -eq 1 ]] && echo "  → Đúng người thì chạy: sudo bash noi-qlhc.sh bat --quan-tri-id $(sed 's/.* · mã //' <<<"$ds")" \
                   || echo "  → Có $n người trùng tên: chọn đúng mã, chạy: sudo bash noi-qlhc.sh bat --quan-tri-id <mã>"
  fi
  echo "NOI_QLHC_KIEM_XONG (chưa đổi gì)"; exit 0
fi

echo "== 5. Quản trị XN đầu tiên (mã $ID_QT)"
QT=$(psql_dong_bo -v id="$ID_QT" <<<"select $MO_TA from giao_tiep.nhan_su_xn v where nguoi_dung_id = :'id'::uuid and dang_lam and auth_id is not null")
[[ -n $QT ]] || dung "Mã $ID_QT không có trong view, đã khoá, hoặc chưa có tài khoản đăng nhập QLHC. Chạy lại bước kiem để xem mã"
ok "Người được cấp: $QT"
kq=$(psql_xn -tAc "select vai_noi_bo_cap_quan_tri_dau('$ID_QT')")
[[ $kq == t ]] && ok "Đã cấp vai Quản trị trong app XN" || ok "Đã có quản trị XN từ trước, không cấp thêm"

echo "== 6. Đổi cấu hình XN sang nhân sự QLHC"
psql_xn -v url="$API_QLHC" -v khoa="$ANON_QLHC" <<'SQL'
update cau_hinh_he_thong set gia_tri = :'url', sua_luc = now() where khoa = 'nv_xac_thuc_url';
update cau_hinh_he_thong set gia_tri = :'khoa', sua_luc = now() where khoa = 'nv_xac_thuc_key';
update cau_hinh_he_thong set gia_tri = 'qlhc', sua_luc = now() where khoa = 'nguon_nhan_su';
SQL
(cd $D && docker compose up -d --force-recreate functions >/dev/null) && sleep 8
ok "nguon_nhan_su = qlhc, functions đã chạy lại"

echo "== 7. Thử từ functions XN"
ANON_XN=$(doc $D/.env ANON_KEY)
r=$(curl -s -m 30 -o /dev/null -w '%{http_code}' -X POST -H "apikey: $ANON_XN" -H 'Content-Type: application/json' -d '{"phien_nguon":"a.b.c"}' $API_XN/functions/v1/dang-nhap-nhan-vien)
[[ $r == 401 ]] && ok "functions XN hỏi được auth QLHC (phiên giả bị từ chối đúng)" || dung "dang-nhap-nhan-vien trả $r, cần 401 (functions XN không gọi được auth QLHC?). Quay lại: đặt nguon_nhan_su = 'thu'"
echo "NOI_QLHC_XONG. Bước kế: anh đăng nhập app XN bằng SĐT và mật khẩu QLHC của mình, vào Quản trị xem danh sách nhân sự trước khi cho mọi người dùng."
echo "Quay lại bản thử: update cau_hinh_he_thong set gia_tri = 'thu' where khoa = 'nguon_nhan_su'; rồi docker compose up -d --force-recreate functions"
