#!/usr/bin/env bash
# Gom gói dựng máy chủ XN từ mã nguồn (bản git archive của nhánh), rồi chạy dung-xn.sh.
# Dùng trên máy chủ, sau khi giải nén mã nguồn:  sudo bash may-chu/xn/goi-tu-ma-nguon.sh
# Gói gom vào /tmp/xn-goi (xoá làm lại mỗi lần). Không đụng /srv/qlhc.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Chạy bằng sudo" >&2; exit 1; }
NGUON=$(cd "$(dirname "$0")/../.." && pwd)
K=$NGUON/may-chu/xn
GOI=/tmp/xn-goi
for f in dung-xn.sh noi-qlhc.sh quay-lai-xn.sh nap-zalo.sh thu-vai-tro.py docker-compose.override.yml docker-compose.override.noi-qlhc.yml; do
  [[ -f $K/$f ]] || { echo "Thiếu $K/$f" >&2; exit 1; }
done
ls "$NGUON"/supabase/sql/*.sql "$NGUON"/tests/sql/*.sql >/dev/null
[[ -d $NGUON/supabase/functions ]] || { echo "Thiếu $NGUON/supabase/functions" >&2; exit 1; }
rm -rf -- "$GOI"; mkdir -p "$GOI/sql" "$GOI/tests" "$GOI/functions"
cp "$K"/dung-xn.sh "$K"/noi-qlhc.sh "$K"/quay-lai-xn.sh "$K"/nap-zalo.sh "$K"/thu-vai-tro.py "$K"/docker-compose.override.yml "$K"/docker-compose.override.noi-qlhc.yml "$GOI/"
cp "$NGUON"/supabase/sql/*.sql "$GOI/sql/"
cp "$NGUON"/tests/sql/*.sql "$GOI/tests/"
cp -r "$NGUON"/supabase/functions/. "$GOI/functions/"
echo "Đã gom gói ở $GOI: $(ls "$GOI/sql" | wc -l) tệp SQL, $(ls "$GOI/functions" | wc -l) functions"
exec bash "$GOI/dung-xn.sh"
