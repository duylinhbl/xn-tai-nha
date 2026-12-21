// Lớp nghiệp vụ màn Lịch đặt: danh sách nào ai thấy, bước nào ai được bấm, nhóm dịch vụ theo giai đoạn, tiến độ.
// Máy chủ vẫn tự kiểm lại mọi bước; ở đây chỉ để vẽ đúng nút.
import * as DL from './du_lieu.js';
import { toi } from '../chung/phien.js';
import { THU_TU_BUOC, HINH_THUC_TU_VAN, TRANG_THAI_TU_VAN } from '../chung/nhan.js';

// Danh sách việc theo vai trò. Người nhiều vai thấy nhiều danh sách.
const LOAI = [
  { loai: 'cho_goi', chu: 'Chờ gọi', vai: ['cham_soc'] },
  { loai: 'phan_viec', chu: 'Phân việc', vai: ['to_truong'] },
  { loai: 'viec_toi', chu: 'Việc của tôi', vai: ['lay_mau'] },
  { loai: 'nhan_mau', chu: 'Nhận mẫu', vai: ['nhan_mau'] },
  { loai: 'tat_ca', chu: '60 ngày qua', vai: ['cham_soc', 'to_truong', 'nhan_mau', 'quan_tri'] }
];
export const dsLoai = (t = toi()) => LOAI.filter(x => x.vai.some(v => (t.vai_tro || []).includes(v)));
export const moDs = loai => DL.ds(loai);
export const moChiTiet = id => DL.mo(id);

const co = (t, ...v) => (t.vai_tro || []).some(x => v.includes(x));
const HUY_DUOC = ['cho_goi', 'da_xac_nhan', 'da_phan_viec', 'da_nhan_viec', 'da_chot_dv'];
export const coDvChot = ct => ct.dich_vu.some(d => d.giai_doan === 'chot');

// Các bước người này bấm được trên lịch này, theo thứ tự hiện nút.
export function buocDuocLam(ct, t = toi()) {
  const tt = ct.trang_thai, b = [];
  if (tt === 'cho_goi' && co(t, 'cham_soc')) b.push('xac_nhan');
  if (['da_xac_nhan', 'da_phan_viec'].includes(tt) && co(t, 'to_truong')) b.push('phan_viec');
  if (tt === 'da_phan_viec' && ct.la_viec_toi) b.push('nhan_viec');
  if (tt === 'da_nhan_viec' && ct.la_viec_toi) b.push('chot_dv');
  if (tt === 'da_nhan_viec' && ct.la_viec_toi && coDvChot(ct)) b.push('ky_tren_may_nv');
  if (tt === 'da_nhan_viec' && ct.la_cua_toi && coDvChot(ct)) b.push('khach_xac_nhan');
  if (tt === 'da_chot_dv' && ct.la_viec_toi) b.push('thu_tien');
  if (tt === 'da_chot_dv' && co(t, 'to_truong')) b.push('mo_khoa_dv');
  if (tt === 'da_thu_tien' && ct.la_viec_toi) b.push('lay_mau');
  if (tt === 'da_lay_mau' && ct.la_viec_toi) b.push('giao_mau');
  if (tt === 'da_giao_mau' && co(t, 'nhan_mau')) b.push('nhan_mau');
  if (ct.la_cua_toi && ct.co_ket_qua && !ct.tu_van.some(tuVanDangMo)) b.push('tu_van');
  if (ct.la_cua_toi && ct.tu_van.some(v => duocDanhGia(v))) b.push('phan_hoi');
  if (ct.la_cua_toi && ct.tu_van.some(v => v.trang_thai === 'cho_thanh_toan')) b.push('huy_goi_them');
  if (HUY_DUOC.includes(tt) && (ct.la_cua_toi || co(t, 'cham_soc', 'to_truong'))) b.push('huy');
  return b;
}
// Ai được bấm xem câu trả lời sức khỏe (máy chủ kiểm lại và ghi nhật ký mỗi lần xem)
// Chăm sóc thấy nút ở mọi bước; máy chủ chỉ cho người đã xác nhận lịch đó (hoặc bất kỳ ai khi lịch còn chờ gọi).
export const xemSucKhoeDuoc = (ct, t = toi()) => ct.la_cua_toi || ct.la_viec_toi || co(t, 'cham_soc');
export const laNhanVien = (t = toi()) => !!t.nhan_vien;

// Dịch vụ theo giai đoạn. Danh sách "đang dùng" là giai đoạn mới nhất có dữ liệu.
export function dichVuTheoGiaiDoan(ct) {
  const g = { khach_chon: [], du_kien: [], chot: [] };
  ct.dich_vu.forEach(d => g[d.giai_doan].push(d));
  return { ...g, hienTai: g.chot.length ? 'chot' : g.du_kien.length ? 'du_kien' : 'khach_chon' };
}
// Tổng theo giá khách (đã gồm phụ thu)
export const tongGia = ds => ds.reduce((s, d) => s + Number(d.gia || 0), 0);
// Thanh tiến độ: số bước đã qua / tổng
export const tienDo = ct => ct.trang_thai === 'huy' ? { xong: 0, tong: THU_TU_BUOC.length, huy: true } : { xong: THU_TU_BUOC.indexOf(ct.trang_thai) + 1, tong: THU_TU_BUOC.length };
// Nội dung chuyển khoản: mã lịch (kế toán dò sao kê theo mã này)
export const noiDungChuyenKhoan = ct => ct.ma_lich.replace('-', ' ');

let _dm = null;
export async function danhMucDichVu() { if (!_dm) _dm = (await DL.danhMuc()).dich_vu; return _dm; }
export const dsNguoiLayMau = () => DL.dsNguoiLayMau();
// Câu trả lời đã lưu → chữ đọc được
export const docTraLoi = v => Array.isArray(v) ? v.join(', ') : v === 'co' || v === true ? 'Có' : v === 'khong' || v === false ? 'Không' : String(v ?? '');
export const xemSucKhoe = id => DL.sucKhoe(id);

const canDv = ids => { if (!ids || !ids.length) throw new Error('Chọn ít nhất một dịch vụ'); return ids.map(Number); };
const canLyDo = s => { s = String(s || '').trim(); if (s.length < 3) throw new Error('Chưa nhập lý do'); return s; };
export const xacNhan = (id, ids, ghiChu) => DL.xacNhan(id, canDv(ids), String(ghiChu || '').trim());
export const phanViec = (id, nguoi) => { if (!nguoi) throw new Error('Chọn người lấy mẫu'); return DL.phanViec(id, nguoi); };
export const moKhoaDichVu = (id, lyDo) => DL.moKhoaDichVu(id, canLyDo(lyDo));
export const nhanViec = id => DL.nhanViec(id);
export const chotDichVu = (id, ids) => DL.chotDichVu(id, canDv(ids));
export const khachXacNhanTrenMay = id => DL.khachXacNhan(id, 'tren_may_khach');
export async function khachKyTrenMayNv(id, anh) {
  if (!anh) throw new Error('Chưa ký');
  const p = await DL.taiChuKy(id, anh);
  return DL.khachXacNhan(id, 'ky_tren_may_nv', p);
}
export const thuTien = (id, hinhThuc) => DL.thuTien(id, hinhThuc);
export const layMau = id => DL.layMau(id);
export const giaoMau = id => DL.giaoMau(id);
export function nhanMau(id, maBn) {
  const m = String(maBn || '').trim().toUpperCase();
  if (m.length < 3) throw new Error('Chưa nhập mã bệnh nhân HIS');
  return DL.nhanMau(id, m);
}
export const huy = (id, lyDo) => DL.huy(id, canLyDo(lyDo));
// ---- Tư vấn (thiết kế 04/12, chốt 19/12) ----
// Chỉ nhờ khi đã có kết quả. Lần đầu miễn phí. Gọi thêm: máy chủ trả { can_dong_y, tien_goi_them } để hỏi khách;
// đồng ý thì chờ khách chuyển khoản, Kế toán xác nhận xong mới chuyển cho bác sĩ.
// bacSi: id bác sĩ khách chọn; trống (BAC_SI_NAO_CUNG_DUOC) = bác sĩ nào cũng được. Bác sĩ gọi lại cho khách.
export const BAC_SI_NAO_CUNG_DUOC = '';
export const CAU_HOI_TOI_DA = 1000;
export const tuVanDangMo = v => v.trang_thai === 'cho_thanh_toan' || v.trang_thai === 'cho_goi';
// Khách đánh giá được: bác sĩ đã tư vấn, chưa đánh giá, còn trong hạn (24 giờ từ lúc bác sĩ gọi xong)
export const duocDanhGia = (v, nay = new Date()) => v.trang_thai === 'da_tu_van' && !v.phan_hoi && (!v.han_phan_hoi || new Date(v.han_phan_hoi) > nay);
export function kiemNhoTuVan(f) {
  if (!HINH_THUC_TU_VAN[f.hinh_thuc]) throw new Error('Chọn hình thức liên hệ');
  const cauHoi = String(f.cau_hoi || '').trim();
  if (cauHoi.length > CAU_HOI_TOI_DA) throw new Error('Câu hỏi tối đa ' + CAU_HOI_TOI_DA + ' ký tự');
  return { bacSi: f.bs || null, hinhThuc: f.hinh_thuc, cauHoi: cauHoi || null };
}
export function nhoTuVan(id, f, dongY = false) { const g = kiemNhoTuVan(f); return DL.tuVanYeuCau(id, dongY, g.bacSi, g.hinhThuc, g.cauHoi); }
export const dsBacSi = () => DL.dsBacSi();
export const gioHanhChinh = () => DL.gioHanhChinh();
export const huyGoiThem = ct => DL.tuVanHuy(ct.tu_van.find(v => v.trang_thai === 'cho_thanh_toan').id);
// Trạng thái một lần nhờ tư vấn, để khách và nhân viên đọc
export const trangThaiTuVan = v => TRANG_THAI_TU_VAN[v.trang_thai] || v.trang_thai;
// Tổ trưởng chuyển ca đang chờ cho bác sĩ khác (trống = trả về ca chung)
export const chuyenTuVanDuoc = (v, t = toi()) => v.trang_thai === 'cho_goi' && co(t, 'to_truong', 'quan_tri');
export const chuyenTuVan = (tuVanId, bacSi) => DL.chuyenTuVan(tuVanId, bacSi || null);
// Khoản gọi thêm bác sĩ đang chờ khách chuyển khoản
export const khoanGoiThemCho = ct => ct.thanh_toan.find(t => t.la_goi_them_bac_si && t.trang_thai === 'cho_xac_nhan');
export const phanHoi = (tuVanId, kq) => DL.tuVanPhanHoi(tuVanId, kq);
