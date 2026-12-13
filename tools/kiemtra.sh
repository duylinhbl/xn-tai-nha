#!/usr/bin/env bash
# Chạy trước mỗi lần đẩy code: đóng gói lại, kiểm số bản khớp 3 chỗ và có trong NHAT_KY, rồi chạy kiểm thử JS.
set -euo pipefail
cd "$(dirname "$0")/.."
tools/thu_gon.sh
BAN=$(sed -n "s/.*BAN: '\([0-9.]*\)'.*/\1/p" config.js)
VS=$(sed -n "s/.*const VS = '\([0-9.]*\)'.*/\1/p" sw.js)
[[ $BAN =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "LỖI: số bản trong config.js sai dạng: $BAN"; exit 1; }
[[ $BAN == "$VS" ]] || { echo "LỖI: config.js ($BAN) khác sw.js ($VS)"; exit 1; }
if grep -o '?v=[0-9.]*' index.html | grep -vq "?v=$BAN$"; then echo "LỖI: index.html có ?v= khác $BAN"; exit 1; fi
grep -q "^## $BAN " docs/NHAT_KY.md || { echo "LỖI: docs/NHAT_KY.md chưa có mục ## $BAN"; exit 1; }
for f in app.js app.min.js sw.js; do node --check "$f"; done
tests/chay_tat_ca.sh
echo "Kiểm tra xong bản $BAN"
