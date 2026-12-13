#!/usr/bin/env bash
# Đổi số phiên bản ở mọi chỗ cùng lúc: config.js (BAN), sw.js (VS), index.html (?v=).
# Dùng: tools/bump.sh va | phu | chinh | 0.3.1
set -euo pipefail
cd "$(dirname "$0")/.."
CU=$(sed -n "s/.*BAN: '\([0-9.]*\)'.*/\1/p" config.js)
IFS=. read -r C P V <<< "$CU"
case "${1:?Cần va, phu, chinh hoặc số bản, ví dụ 0.3.1}" in
  va) MOI="$C.$P.$((V+1))" ;;
  phu) MOI="$C.$((P+1)).0" ;;
  chinh) MOI="$((C+1)).0.0" ;;
  *) MOI=$1 ;;
esac
[[ $MOI =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Số bản sai dạng chính.phụ.vá: $MOI"; exit 1; }
sed -i "s/BAN: '$CU'/BAN: '$MOI'/" config.js
sed -i "s/const VS = '$CU'/const VS = '$MOI'/" sw.js
sed -i "s/?v=$CU/?v=$MOI/g" index.html
echo "Đã đổi $CU → $MOI. Nhớ ghi docs/NHAT_KY.md và chạy tools/kiemtra.sh"
