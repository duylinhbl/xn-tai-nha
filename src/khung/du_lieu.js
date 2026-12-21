// Lớp dữ liệu của khung app: kết nối, phiên đăng nhập, hồ sơ người dùng, thông báo, ghi lỗi.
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
export const dangNhapKhach = (dinhDanh, ngaySinh) => goiDichVu('dang-nhap-khach', { dinh_danh: dinhDanh, ngay_sinh: ngaySinh });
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
