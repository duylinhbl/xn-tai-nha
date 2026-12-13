#!/usr/bin/env bash
# Đóng gói mã nguồn src/ thành app.js (đọc được) và app.min.js (chạy trên máy), kèm .map để tra lỗi về đúng dòng.
# Sửa src/ xong PHẢI chạy lại tệp này (tests/lop.test.js báo lỗi nếu bản đóng gói cũ hơn mã nguồn).
set -euo pipefail
cd "$(dirname "$0")/.."
ESB=${ESBUILD:-"npx --yes esbuild@0.24.0"}
$ESB src/khung/giao_dien.js --bundle --format=iife --charset=utf8 --legal-comments=none --log-level=warning \
  --banner:js="// TỰ SINH từ src/ bằng tools/thu_gon.sh — ĐỪNG SỬA TỆP NÀY, sửa trong src/" --outfile=app.js
$ESB app.js --minify-whitespace --minify-syntax --legal-comments=none --charset=utf8 --sourcemap --log-level=warning --outfile=app.min.js
$ESB style.css --minify --charset=utf8 --log-level=warning --outfile=style.min.css
echo "Đã đóng gói app.js, app.min.js, style.min.css"
