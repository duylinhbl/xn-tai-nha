// Lớp nghiệp vụ của khung app: khởi động, đăng nhập (khách: SĐT + OTP, máy quen; nhân viên: tài khoản QLHC; đăng nhập thử), chọn thẻ theo vai trò.
import * as DL from './du_lieu.js';
import { datToi, toi } from '../chung/phien.js';
import { VAI_XEM_BAO_CAO } from '../chung/nhan.js';

// Số điện thoại VN → dạng 0xxxxxxxxx (giống hàm chuanHoaSdt của máy chủ); sai → null
export function chuanSdt(s) {
  let d = String(s || '').replace(/[\s.()-]/g, '');
  if (d.startsWith('+84')) d = '0' + d.slice(3); else if (d.startsWith('84') && d.length === 11) d = '0' + d.slice(2);
  return /^0[35789]\d{8}$/.test(d) ? d : null;
}

let _cauHinh = {}, _cfg = {};
export const cheDoThu = () => _cauHinh.che_do_thu === '1';

// Mở app: kết nối, đọc cấu hình, nếu còn phiên thì nạp hồ sơ. Trả { daDangNhap }.
export async function khoiDong(cfg) {
  _cfg = cfg;
  DL.moKetNoi(cfg);
  try { _cauHinh = await DL.docCauHinh(); } catch (_) { _cauHinh = {}; }
  const p = await DL.layPhien();
  if (!p) return { daDangNhap: false };
  await napToi();
  return { daDangNhap: true };
}
export async function napToi() { const t = await DL.moToi(); datToi(t); return t; }

// ---- khách: SĐT + OTP; máy quen vào lại không cần OTP (0.6.1) ----
// Trả { daVao: true } khi máy quen; còn lại gửi OTP, trả { sdt, kenh, maThu }.
export async function tiepTuc(sdtNhap) {
  const sdt = chuanSdt(sdtNhap);
  if (!sdt) throw new Error('Số điện thoại không hợp lệ');
  const maMay = DL.docMaMay(sdt);
  if (maMay) {
    try {
      const r = await DL.dangNhapMayQuen(sdt, maMay);
      await DL.datPhien(r.phien);
      await napToi();
      return { daVao: true };
    } catch (e) {
      if (/quá 5 lần/.test(e.message || '')) throw e;
      DL.xoaMaMay(sdt);   // mã hết hạn hoặc bị thu: chuyển sang OTP
    }
  }
  const r = await DL.guiOtp(sdt);
  return { daVao: false, sdt, kenh: r.kenh, maThu: r.ma_thu || null };
}
export async function xacNhanMa(sdt, ma) {
  if (!/^\d{6}$/.test(String(ma || '').trim())) throw new Error('Mã gồm 6 chữ số');
  const r = await DL.xacNhanOtp(sdt, String(ma).trim());
  await DL.datPhien(r.phien);
  if (r.ma_may) DL.luuMaMay(sdt, r.ma_may);
  return napToi();
}
// ---- đăng nhập thử (chỉ khi máy chủ bật chế độ thử) ----
export const VAI_THU = [
  ['khach', 'Khách hàng'], ['cham_soc', 'Chăm sóc KH'], ['to_truong', 'Tổ trưởng'], ['lay_mau', 'Người lấy mẫu'],
  ['lay_mau_2', 'Người lấy mẫu 2'], ['nhan_mau', 'Nhận mẫu'], ['ke_toan', 'Kế toán'], ['bac_si', 'Bác sĩ'], ['quan_tri', 'Quản trị']
];
export async function vaoThu(vai) {
  const r = await DL.dangNhapThu(vai);
  await DL.datPhien(r.phien);
  return napToi();
}
// ---- nhân viên: đăng nhập bằng tài khoản phần mềm Quản lý hành chính (QLHC) ----
// Mật khẩu chỉ gửi tới máy chủ QLHC; máy chủ XN nhận phiên QLHC, hỏi lại QLHC rồi cấp phiên XN (docs/DANG_NHAP_NHAN_VIEN.md).
// SĐT → email giống hệt app QLHC (emailTu: bỏ ký tự không phải số + '@bv.local'); thêm đổi +84/84 → 0 để gõ kiểu nào cũng ra một tài khoản.
export function emailNhanVien(sdtNhap) {
  let so = String(sdtNhap || '').replace(/\D/g, '');
  if (so.startsWith('84') && so.length === 11) so = '0' + so.slice(2);
  if (!/^0\d{9}$/.test(so)) throw new Error('Số điện thoại phải đủ 10 chữ số');
  return so + '@bv.local';
}
// Máy chủ giữ mật khẩu nhân viên: cấu hình nv_xac_thuc_url/key trên máy chủ XN; để trống (chế độ thử) là chính máy chủ XN.
export const mayChuXacThucNhanVien = () => ({ URL: _cauHinh.nv_xac_thuc_url || _cfg.URL, KEY: _cauHinh.nv_xac_thuc_key || _cfg.KEY });
const laSaiMatKhau = e => e && (e.ma === 'invalid_credentials' || /invalid login credentials/i.test(e.message || ''));
export async function dangNhapNhanVien(sdtNhap, matKhau) {
  const email = emailNhanVien(sdtNhap);
  if (!matKhau) throw new Error('Chưa nhập mật khẩu');
  let maTruyCap;
  try { maTruyCap = await DL.dangNhapNguonNhanVien(mayChuXacThucNhanVien(), email, matKhau); }
  catch (e) {
    if (laSaiMatKhau(e)) throw new Error('Số điện thoại hoặc mật khẩu không đúng');
    if (e && e.ma === 'over_request_rate_limit') throw new Error('Sai quá số lần. Thử lại sau');
    throw new Error('Không kết nối được máy chủ Quản lý hành chính');
  }
  try {
    const r = await DL.doiPhienNhanVien(maTruyCap);
    await DL.datPhien(r.phien);
  } finally {
    try { await DL.dangXuatNguonNhanVien(); } catch (_) { /* phiên QLHC tự hết hạn sau 1 giờ, không làm hỏng đăng nhập XN */ }
  }
  const t = await napToi();
  if (!t.nhan_vien) { await thoat(); throw new Error('Tài khoản chưa được cấp quyền'); }
  return t;
}
// Mỗi lần mở app: nhân viên lấy từ QLHC được kiểm lại vai. QLHC đã thu vai thì đăng xuất ngay. Lỗi mạng thì để lần sau.
export async function kiemLaiNhanVien() {
  if (!toi().nhan_vien) return { conQuyen: true };
  let r;
  try { r = await DL.kiemLaiNhanVien(); } catch (_) { return { conQuyen: true }; }
  if (r.con_quyen === false) { await thoat(); return { conQuyen: false, thongDiep: r.thong_diep || 'Tài khoản không còn quyền xét nghiệm tại nhà' }; }
  const vaiMoi = (r.vai || []).slice().sort().join(), vaiCu = (toi().vai_tro || []).slice().sort().join();
  if (!r.bo_qua && vaiMoi !== vaiCu) { await napToi(); return { conQuyen: true, doiVai: true }; }
  return { conQuyen: true };
}
export const laNhanVien = () => !!toi().nhan_vien;
export async function thoat() { await DL.dangXuat(); datToi(null); }

// ---- thẻ dưới đáy theo vai trò ----
// Khách: Lịch của tôi, Đặt lịch, Kết quả, Thông báo, Hồ sơ. Chưa khai hồ sơ (người khám tại viện chỉ xem kết quả): Kết quả, Thông báo, Hồ sơ.
// Nhân viên: Việc (+ các thẻ theo vai), Thông báo.
const THE_KET_QUA = { ma: 'ket_qua', chu: 'Kết quả', hinh: 'ong' };
export function dsThe(t = toi()) {
  if (!t.nhan_vien) {
    if (!t.khach_hang) return [THE_KET_QUA, { ma: 'thong_bao', chu: 'Thông báo', hinh: 'chuong' }, { ma: 'ho_so', chu: 'Hồ sơ', hinh: 'nguoi' }];
    return [{ ma: 'lich_cua_toi', chu: 'Lịch của tôi', hinh: 'lich' }, { ma: 'dat_lich', chu: 'Đặt lịch', hinh: 'cong' }, THE_KET_QUA,
      { ma: 'thong_bao', chu: 'Thông báo', hinh: 'chuong' }, { ma: 'ho_so', chu: 'Hồ sơ', hinh: 'nguoi' }];
  }
  const v = t.vai_tro || [], the = [];
  if (v.some(x => ['cham_soc', 'to_truong', 'lay_mau', 'nhan_mau', 'quan_tri'].includes(x))) the.push({ ma: 'viec', chu: 'Việc', hinh: 'viec' });
  if (v.includes('bac_si')) the.push({ ma: 'tu_van', chu: 'Tư vấn', hinh: 'dt' });
  if (v.includes('ke_toan')) the.push({ ma: 'thu_tien', chu: 'Thu tiền', hinh: 'tien' });
  if (v.some(x => VAI_XEM_BAO_CAO.includes(x))) the.push({ ma: 'bao_cao', chu: 'Báo cáo', hinh: 'bieu' });
  the.push({ ma: 'thong_bao', chu: 'Thông báo', hinh: 'chuong' });
  if (v.includes('quan_tri')) the.push({ ma: 'quan_tri', chu: 'Quản trị', hinh: 'banh' });
  return the;
}
export const theDau = (t = toi()) => dsThe(t)[0].ma;
export const tenHienThi = (t = toi()) => (t.nhan_vien && t.nhan_vien.ho_ten) || (t.khach_hang && t.khach_hang.ho_ten) || 'Khách mới';

// ---- thông báo ----
export async function moThongBao() {
  const ds = await DL.dsThongBao();
  return { ds, chuaDoc: ds.filter(x => !x.da_doc).length };
}
export const daDoc = id => DL.docThongBao(id);
export const ghiLoi = (trang, e) => DL.ghiLoi({ nguoi: toi().id, trang, thong_diep: String((e && (e.goc || e.message)) || e).slice(0, 500), chi_tiet: String((e && e.stack) || '').slice(0, 2000) });
