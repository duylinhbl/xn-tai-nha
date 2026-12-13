// Lớp nghiệp vụ màn Khách: kiểm hồ sơ, kiểm phiếu đặt lịch, nhóm dịch vụ, tạm tính. Không đụng màn hình.
import * as DL from './du_lieu.js';
import { toi } from '../chung/phien.js';
import { homNay, congNgay, docNgayVN, tuoi } from '../chung/ngay.js';

let _danhMuc = null;
export async function danhMuc() { if (!_danhMuc) _danhMuc = await DL.moDanhMuc(); return _danhMuc; }
export const hoSo = () => toi().khach_hang;

// Dữ liệu form hồ sơ → bản ghi gửi máy chủ, hoặc ném lỗi dễ hiểu.
export function kiemHoSo(f, dieuKhoanId) {
  const ho_ten = String(f.ho_ten || '').trim().replace(/\s+/g, ' ');
  if (ho_ten.length < 2) throw new Error('Nhập họ và tên');
  const ngay_sinh = docNgayVN(f.ngay_sinh);
  if (!ngay_sinh) throw new Error('Ngày sinh ghi dạng ngày/tháng/năm, ví dụ 15/03/1985');
  const t = tuoi(ngay_sinh);
  if (t < 0 || t > 120) throw new Error('Ngày sinh chưa đúng');
  if (!['nam', 'nu'].includes(f.gioi_tinh)) throw new Error('Chọn giới tính');
  const so_cccd = String(f.so_cccd || '').replace(/\s/g, '');
  if (!/^\d{12}$/.test(so_cccd)) throw new Error('Số CCCD gồm 12 chữ số');
  const dia_chi = String(f.dia_chi || '').trim();
  if (dia_chi.length < 5) throw new Error('Nhập địa chỉ');
  if (!f.dong_y || !f.dong_y.length) throw new Error('Cần đồng ý điều khoản để bệnh viện xử lý thông tin');
  return { ho_ten, ngay_sinh, gioi_tinh: f.gioi_tinh, so_cccd, dia_chi, dieu_khoan_id: dieuKhoanId };
}
export const luuHoSo = h => DL.luuHoSo(h);

// Ngày hẹn được chọn: từ hôm nay đến 30 ngày tới.
export const khoangNgayHen = () => ({ tu: homNay(), den: congNgay(homNay(), 30) });

// Câu trả lời trong form: tên ô 'ch_<id>'. Trả mảng [{cau_hoi_id, tra_loi}] đúng kiểu từng câu.
export function gomTraLoi(f, cauHoi) {
  return cauHoi.map(c => {
    const v = f['ch_' + c.id];
    let tra_loi = null;
    if (c.kieu === 'chon_nhieu') tra_loi = Array.isArray(v) ? v : [];
    else if (c.kieu === 'co_khong') tra_loi = ['co', 'khong'].includes(v) ? v : null;   // lưu 'co' | 'khong'
    else tra_loi = v == null ? null : String(v).trim();
    return { cau_hoi_id: c.id, tra_loi };
  });
}
const conTrong = x => x == null || x === '' || (Array.isArray(x) && !x.length);
export function kiemDatLich(f, dm) {
  const dia_chi_lay_mau = String(f.dia_chi_lay_mau || '').trim();
  if (dia_chi_lay_mau.length < 5) throw new Error('Nhập địa chỉ lấy mẫu');
  const { tu, den } = khoangNgayHen();
  if (!f.ngay_hen || f.ngay_hen < tu || f.ngay_hen > den) throw new Error('Chọn ngày hẹn từ hôm nay đến 30 ngày tới');
  if (!['sang', 'chieu'].includes(f.buoi_hen)) throw new Error('Chọn buổi sáng hoặc chiều');
  const tra_loi = gomTraLoi(f, dm.cau_hoi);
  const thieu = dm.cau_hoi.find(c => c.la_bat_buoc && conTrong(tra_loi.find(t => t.cau_hoi_id === c.id).tra_loi));
  if (thieu) throw new Error('Chưa trả lời câu ' + thieu.thu_tu);
  // "Không có" đi cùng lựa chọn khác là mâu thuẫn
  const mau = tra_loi.find(t => Array.isArray(t.tra_loi) && t.tra_loi.includes('Không có') && t.tra_loi.length > 1);
  if (mau) throw new Error('Câu ' + dm.cau_hoi.find(c => c.id === mau.cau_hoi_id).thu_tu + ': đã chọn "Không có" thì bỏ các lựa chọn khác');
  return {
    dia_chi_lay_mau, ngay_hen: f.ngay_hen, buoi_hen: f.buoi_hen, ghi_chu: String(f.ghi_chu || '').trim(),
    tra_loi: tra_loi.filter(t => !conTrong(t.tra_loi)), dich_vu_ids: (f.dich_vu || []).map(Number)
  };
}
export const dangKyLich = l => DL.dangKyLich(l);

// Danh mục dịch vụ nhóm theo nhóm, giữ thứ tự thường quy → tầm soát → chuyên sâu
export function nhomDichVu(ds) {
  const thuTu = ['thuong_quy', 'tam_soat', 'cao_cap'], g = {};
  ds.forEach(d => (g[d.nhom] = g[d.nhom] || []).push(d));
  return thuTu.filter(n => g[n]).map(n => ({ nhom: n, ds: g[n] }));
}
export const tamTinh = (ids, ds) => ds.filter(d => ids.includes(d.id)).reduce((s, d) => s + Number(d.don_gia), 0);

export async function lichCuaToi() {
  const ds = await DL.dsLichCuaToi();
  const daXong = l => ['da_nhan_mau', 'huy'].includes(l.trang_thai);
  return { dang: ds.filter(l => !daXong(l)), xong: ds.filter(daXong).reverse() };
}
