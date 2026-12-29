// Lớp dữ liệu của khung app: kết nối, phiên đăng nhập, mã máy quen, hồ sơ người dùng, thông báo, ghi lỗi.
import { ketNoi, mayChu, lay, goiHam, goiDichVu, moMayChuNguon, mayChuNguon } from '../chung/may_chu.js';

export const moKetNoi = cfg => { ketNoi(cfg); };
export const layPhien = async () => lay(await mayChu().auth.getSession()).session;
export const datPhien = async p => lay(await mayChu().auth.setSession(p));
export const dangXuat = async () => { await mayChu().auth.signOut(); };
export const moToi = () => goiHam('toi_mo');
export async function docCauHinh() {
  const ds = lay(await mayChu().from('cau_hinh_he_thong').select('khoa, gia_tri'));
  return Object.fromEntries((ds || []).map(x => [x.khoa, x.gia_tri]));
}
export const guiOtp = soDienThoai => goiDichVu('otp-gui', { so_dien_thoai: soDienThoai });
export const xacNhanOtp = (soDienThoai, ma) => goiDichVu('otp-xac-nhan', { so_dien_thoai: soDienThoai, ma });
export const dangNhapMayQuen = (soDienThoai, maMay) => goiDichVu('dang-nhap-khach', { so_dien_thoai: soDienThoai, ma_may: maMay });
// Mã máy quen (0.6.1): giữ trên máy theo từng SĐT, đăng xuất không xoá. Trình duyệt chặn lưu thì coi như máy lạ.
const KHOA_MAY = 'xn_may_quen';
const docBangMay = () => { try { return JSON.parse(localStorage.getItem(KHOA_MAY) || '{}') || {}; } catch (_) { return {}; } };
const ghiBangMay = b => { try { localStorage.setItem(KHOA_MAY, JSON.stringify(b)); } catch (_) { /* không lưu được thì lần sau hỏi OTP */ } };
export const docMaMay = sdt => docBangMay()[sdt] || null;
export const luuMaMay = (sdt, maMay) => { const b = docBangMay(); b[sdt] = maMay; ghiBangMay(b); };
export const xoaMaMay = sdt => { const b = docBangMay(); delete b[sdt]; ghiBangMay(b); };
export const dangNhapThu = vaiTro => goiDichVu('dang-nhap-thu', { vai_tro: vaiTro });
// ---- nhân viên: đăng nhập ở máy chủ giữ mật khẩu (QLHC), đổi phiên đó lấy phiên XN ----
export async function dangNhapNguonNhanVien(cfgNguon, email, matKhau) {
  const r = lay(await moMayChuNguon(cfgNguon).auth.signInWithPassword({ email, password: matKhau }));
  return r.session.access_token;
}
// Chỉ thu hồi đúng phiên vừa tạo (scope local); không đăng xuất người đó khỏi app QLHC ở máy khác.
export async function dangXuatNguonNhanVien() {
  const sb = mayChuNguon(); if (!sb) return;
  await sb.auth.signOut({ scope: 'local' });
}
export const doiPhienNhanVien = maTruyCap => goiDichVu('dang-nhap-nhan-vien', { phien_nguon: maTruyCap });
export const kiemLaiNhanVien = () => goiDichVu('nhan-vien-kiem-lai', {});
export const dsThongBao = () => goiHam('thong_bao_ds');
export const docThongBao = id => goiHam('thong_bao_doc', { p_id: id });
export async function ghiLoi(loi) {
  try { await mayChu().from('loi_app').insert(loi); } catch (_) { /* ghi lỗi không được thì thôi, không làm vỡ app */ }
}
