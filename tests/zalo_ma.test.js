// Kiểm lấy và tự làm mới mã truy cập Zalo OA (supabase/functions/_chung/zalo_ma.ts) bằng CSDL giả, Zalo giả; không cần mạng.
// Chạy được nhờ Node đọc thẳng TypeScript (--experimental-strip-types); máy không có thì bỏ qua.
import { kiem, ket } from './lib.js';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (!process.env.XN_TRONG_TS) {
  try {
    const ra = execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', fileURLToPath(import.meta.url)], { env: { ...process.env, XN_TRONG_TS: '1' }, encoding: 'utf8' });
    process.stdout.write(ra); process.exit(0);
  } catch (e) { process.stdout.write(e.stdout || ''); if (e.status) process.exit(e.status); console.log('✓ Kiểm mã Zalo: bỏ qua (Node không đọc được TypeScript)'); process.exit(0); }
}
const Z = await import('../supabase/functions/_chung/zalo_ma.ts');
const GIO = Date.parse('2026-12-30T08:00:00Z');

function taoCong({ dong = null, maNapTay = null, khoaBan = false, zalo = null } = {}) {
  const st = { dong: dong ? { ...dong } : null, khoa: false, goiZalo: [], ghi: 0, nha: [] };
  const c = {
    doc: async () => st.dong && { ...st.dong },
    giu: async () => { if (khoaBan || st.khoa) return false; st.khoa = true; return true; },
    ghi: async (d) => { st.dong = { ...(st.dong || {}), ...d }; st.khoa = false; st.ghi++; },
    nha: async (loi) => { st.khoa = false; st.nha.push(loi); },
    lamMoi: async (m) => { st.goiZalo.push(m); return zalo ? zalo(m) : { access_token: 'A-' + m, refresh_token: 'R-' + m, expires_in: '90000' }; },
    bam: async (s) => 'h:' + s,
    maNapTay, bayGio: () => GIO, cho: async () => {},
  };
  return { c, st };
}
const sau = (phut) => new Date(GIO + phut * 60_000).toISOString();

{ // còn hạn: dùng luôn, không gọi Zalo
  const { c, st } = taoCong({ dong: { ma_truy_cap: 'A1', ma_lam_moi: 'R1', het_han_luc: sau(120), hat_giong: 'h:N' }, maNapTay: 'N' });
  kiem(await Z.layMaTruyCap(c) === 'A1' && st.goiZalo.length === 0, 'mã còn hạn: dùng luôn');
}
{ // sắp hết hạn: làm mới bằng mã làm mới đang giữ, lưu mã làm mới mới
  const { c, st } = taoCong({ dong: { ma_truy_cap: 'A1', ma_lam_moi: 'R1', het_han_luc: sau(10), hat_giong: 'h:N' }, maNapTay: 'N' });
  const m = await Z.layMaTruyCap(c);
  kiem(m === 'A-R1' && st.goiZalo[0] === 'R1' && st.dong.ma_lam_moi === 'R-R1' && st.dong.het_han_luc === new Date(GIO + 90000e3).toISOString() && st.dong.hat_giong === 'h:N',
    'sắp hết hạn: làm mới, lưu mã làm mới mới, hạn 25 giờ');
}
{ // lần đầu: bảng trống, dùng mã nạp tay
  const { c, st } = taoCong({ dong: { ma_truy_cap: null, ma_lam_moi: null, het_han_luc: null, hat_giong: null }, maNapTay: 'N' });
  kiem(await Z.layMaTruyCap(c) === 'A-N' && st.goiZalo[0] === 'N' && st.dong.hat_giong === 'h:N', 'lần đầu: dùng mã nạp tay, ghi dấu đã nạp');
}
{ // nạp tay mã mới (mã cũ hết 3 tháng): bỏ mã đang giữ, dùng mã mới dù mã truy cập còn hạn
  const { c, st } = taoCong({ dong: { ma_truy_cap: 'A1', ma_lam_moi: 'R1', het_han_luc: sau(600), hat_giong: 'h:CU' }, maNapTay: 'MOI' });
  kiem(await Z.layMaTruyCap(c) === 'A-MOI' && st.goiZalo[0] === 'MOI' && st.dong.hat_giong === 'h:MOI', 'nạp mã mới: dùng mã mới');
}
{ // bắt buộc (ZNS báo mã hỏng): làm mới dù còn hạn
  const { c, st } = taoCong({ dong: { ma_truy_cap: 'A1', ma_lam_moi: 'R1', het_han_luc: sau(600), hat_giong: 'h:N' }, maNapTay: 'N' });
  kiem(await Z.layMaTruyCap(c, true) === 'A-R1' && st.goiZalo.length === 1, 'bắt buộc: làm mới dù còn hạn');
}
{ // lượt khác đang làm mới: không gọi Zalo, đọc lại mã
  const { c, st } = taoCong({ dong: { ma_truy_cap: 'A1', ma_lam_moi: 'R1', het_han_luc: sau(10), hat_giong: 'h:N' }, maNapTay: 'N', khoaBan: true });
  kiem(await Z.layMaTruyCap(c) === 'A1' && st.goiZalo.length === 0, 'đang có lượt làm mới: không gọi Zalo lần hai, dùng mã còn sống');
}
{ // Zalo từ chối: nhả khoá, ghi lỗi, không ghi đè mã
  const { c, st } = taoCong({ dong: { ma_truy_cap: 'A1', ma_lam_moi: 'R1', het_han_luc: sau(-5), hat_giong: 'h:N' }, maNapTay: 'N', zalo: () => ({ error: -14014, error_name: 'Invalid refresh token' }) });
  kiem(await Z.layMaTruyCap(c) === null && st.nha.length === 1 && /-14014/.test(st.nha[0]) && st.dong.ma_lam_moi === 'R1' && st.ghi === 0, 'Zalo từ chối: trả null, giữ mã cũ, ghi lỗi');
}
{ // không có mã nào
  const { c } = taoCong({ dong: null, maNapTay: null });
  kiem(await Z.layMaTruyCap(c) === null, 'chưa nạp mã: trả null');
}
kiem(Z.LOI_MA_HONG.has(-124) && Z.LOI_MA_HONG.has(-216), 'mã lỗi mã truy cập hỏng có -124, -216');
ket('Kiểm mã Zalo');
