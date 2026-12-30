#!/usr/bin/env bash
# Nạp khoá Zalo OA vào máy chủ XN để gửi OTP qua ZNS (0.7.0). Anh tự gõ trên máy chủ, khoá không qua chat, không hiện trên màn hình.
# Dùng:  sudo bash nap-zalo.sh
# Ghi /srv/xn/bi-mat-functions.env (quyền 600), khởi động lại edge functions, rồi gửi thử một mã tới số điện thoại anh nhập.
# Không đổi kênh OTP của app (otp_kenh vẫn như cũ), không đụng khoá IP, QLHC, cầu nối.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Chạy bằng sudo" >&2; exit 1; }
D=/srv/xn; F=$D/bi-mat-functions.env
ok()   { printf '  ✓ %s\n' "$*"; }
dung() { printf '  ✗ %s\nNAP_ZALO_LOI\n' "$*" >&2; exit 1; }
doc_env() { grep -m1 "^$1=" "$D/.env" | cut -d= -f2-; }
[[ -f $D/.env ]] && grep -qx 'TEN_APP=xn' $D/.env || dung "Không thấy ngăn $D của app xn"
command -v curl >/dev/null && command -v python3 >/dev/null || dung "Thiếu curl hoặc python3"

hoi()  { local v; read -r -p "$1: " v; printf '%s' "$v"; }
hoiAn(){ local v; read -r -s -p "$1 (gõ ẩn): " v; echo >&2; printf '%s' "$v"; }
APP_ID=$(hoi "App ID")
[[ $APP_ID =~ ^[0-9]{5,30}$ ]] || dung "App ID phải là dãy số"
BI_MAT=$(hoiAn "Secret Key")
[[ ${#BI_MAT} -ge 10 && $BI_MAT != *[[:space:]]* ]] || dung "Secret Key trống hoặc sai dạng"
MAU=$(hoi "Template ID (mẫu ZNS OTP đã duyệt)")
[[ $MAU =~ ^[0-9]{3,20}$ ]] || dung "Template ID phải là dãy số"
THAM=$(hoi "Tên tham số mã trong mẫu [otp]"); THAM=${THAM:-otp}
[[ $THAM =~ ^[A-Za-z0-9_]{1,30}$ ]] || dung "Tên tham số sai dạng"
LAM_MOI=$(hoiAn "Refresh Token")
[[ ${#LAM_MOI} -ge 20 && $LAM_MOI != *[[:space:]]* ]] || dung "Refresh Token trống hoặc sai dạng"
THU=$(hoi "Gửi thử, chỉ tới quản trị viên OA? (c/k) [c]"); THU=${THU:-c}

buoc_cu=$D/.cu/$(date +%F_%H%M%S)_nap-zalo; mkdir -p "$buoc_cu"
[[ -f $F ]] && cp -a "$F" "$buoc_cu/" && chmod 600 "$buoc_cu/$(basename "$F")"
umask 077
{ [[ -f $F ]] && grep -v '^ZALO_' "$F" || true
  echo "ZALO_APP_ID=$APP_ID"; echo "ZALO_APP_SECRET=$BI_MAT"; echo "ZALO_ZNS_TEMPLATE_OTP=$MAU"
  echo "ZALO_ZNS_TEN_THAM_SO=$THAM"; echo "ZALO_OA_REFRESH_TOKEN=$LAM_MOI"
  [[ $THU == c ]] && echo "ZALO_ZNS_CHE_DO=development"
} >"$F.moi"
mv "$F.moi" "$F"; chmod 600 "$F"; chown root:root "$F"
unset BI_MAT LAM_MOI
ok "Đã ghi $F (bản cũ ở $buoc_cu)"

(cd $D && docker compose up -d --force-recreate --no-deps functions >/dev/null 2>&1) || dung "Khởi động lại functions lỗi"
for _ in $(seq 1 20); do (cd $D && docker compose ps functions --format '{{.State}}') | grep -q running && break; sleep 3; done
ok "Đã khởi động lại edge functions"

SDT=$(hoi "Số điện thoại nhận mã thử (số có Zalo, là quản trị viên OA nếu gửi thử)")
[[ $SDT =~ ^0[35789][0-9]{8}$ ]] || dung "Số điện thoại sai dạng"
ANON=$(doc_env ANON_KEY); SR=$(doc_env SERVICE_ROLE_KEY)
[[ -n $ANON && -n $SR ]] || dung "Không đọc được khoá trong $D/.env"
sleep 5
r=$(curl -sS -m 60 -X POST http://127.0.0.1:8001/functions/v1/zalo-thu -H "apikey: $ANON" -H "Authorization: Bearer $SR" \
     -H "Content-Type: application/json" -d "{\"so_dien_thoai\":\"$SDT\"}") || dung "Không gọi được zalo-thu"
python3 -I -c '
import json,sys
r=json.loads(sys.argv[1])
if r.get("thanh_cong"):
    print("  ✓ Zalo nhận tin. Mã gửi thử:", r.get("ma_gui_thu"), "(mở Zalo xem có đúng mã này không)")
    print("  ✓ Mã truy cập hết hạn lúc:", r.get("ma_truy_cap_het_han"), "(máy chủ tự làm mới)")
    print("NAP_ZALO_XONG")
else:
    print("  ✗ Chưa gửi được:", r.get("loi") or r.get("loi_lam_moi") or r)
    if r.get("loi_lam_moi"): print("  • Lỗi làm mới mã:", r.get("loi_lam_moi"))
    print("NAP_ZALO_LOI"); sys.exit(1)
' "$r"
