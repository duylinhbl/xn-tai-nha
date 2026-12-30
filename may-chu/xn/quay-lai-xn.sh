#!/usr/bin/env bash
# Quay lại khi dựng XN hỏng. App thật vẫn chạy trên Supabase cloud (không đụng tới), nên quay lại chỉ là dừng ngăn XN.
#   sudo bash quay-lai-xn.sh            dừng XN, đóng cổng web api-xn, giữ dữ liệu giả
#   sudo bash quay-lai-xn.sh --lam-lai  thêm: cất CSDL XN sang /srv/xn/.cu/ để chạy lại dung-xn.sh từ đầu (phải gõ LAM LAI)
# Không đụng /srv/qlhc.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Chạy bằng sudo" >&2; exit 1; }
D=/srv/xn
/srv/nen/bin/tat-app xn
if [[ ${1:-} == --lam-lai ]]; then
  read -r -p "Cất CSDL giả của XN để dựng lại từ đầu? Gõ LAM LAI: " x
  [[ $x == "LAM LAI" ]] || { echo "Không làm gì thêm"; exit 0; }
  dich=$D/.cu/db-$(date +%F_%H%M%S); mkdir -p "$dich"
  mv $D/volumes/db/data "$dich/"; mkdir -p $D/volumes/db/data
  rm -f $D/.sql-da-nap
  (cd $D && docker compose down)
  echo "Đã cất CSDL cũ ở $dich. Chạy lại: sudo bash dung-xn.sh"
fi
echo "QUAY_LAI_XONG"
