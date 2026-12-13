#!/usr/bin/env bash
# Chạy mọi bài kiểm thử JS (không cần mạng). Kiểm luồng SQL: tests/sql/luong_lich_dat.sql chạy trên CSDL thử.
set -e
cd "$(dirname "$0")/.."
for f in tests/*.test.js; do node "$f" | tail -1; done
