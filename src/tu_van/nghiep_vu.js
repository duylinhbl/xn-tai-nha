// Lớp nghiệp vụ màn Tư vấn: chia ca (của tôi đang chờ, ca chung chưa ai nhận, đã tư vấn), kiểm kết quả lần gọi.
import * as DL from './du_lieu.js';
import { tuoi } from '../chung/ngay.js';

export const KET_QUA_GOI = { da_tu_van: 'Đã tư vấn', khong_lien_lac: 'Không liên lạc được' };
// Ca còn chờ bác sĩ (cho_goi). Ca đã đóng: đã tư vấn, hoặc gọi đủ số lần mà không liên lạc được.
export const laDangCho = v => v.trang_thai === 'cho_goi';

export async function moDs() {
  const [ds, gio] = await Promise.all([DL.ds(), DL.gioHanhChinh()]);
  return {
    cuaToi: ds.filter(v => laDangCho(v) && v.la_cua_toi),
    caChung: ds.filter(v => laDangCho(v) && v.la_ca_chung),
    daXong: ds.filter(v => !laDangCho(v)),
    gio
  };
}
// Lần gọi tiếp theo là lần thứ mấy trên tổng số lần tối đa, ví dụ "lần 2/3"
export const lanGoiTiep = ca => {
  const daGoi = (ca.lan_goi || []).filter(g => g.ket_qua === 'khong_lien_lac').length;
  return { thu: daGoi + 1, toiDa: ca.so_lan_goi_toi_da || 3, laLanCuoi: daGoi + 1 >= (ca.so_lan_goi_toi_da || 3) };
};
// Khách chờ bao lâu (tính từ lúc nhờ hoặc lúc tổ trưởng chuyển), ví dụ "35 phút", "2 giờ 10 phút"
export function thoiGianCho(tuLuc, nay = new Date()) {
  const phut = Math.max(0, Math.floor((nay - new Date(tuLuc)) / 60000));
  if (phut < 60) return phut + ' phút';
  const gio = Math.floor(phut / 60), du = phut % 60;
  return gio + ' giờ' + (du ? ' ' + du + ' phút' : '');
}
export const nhanCa = id => DL.nhanCa(id);
export async function moHoSo(id) {
  const h = await DL.hoSo(id);
  return { ...h, tuoi: h.khach && h.khach.ngay_sinh ? tuoi(h.khach.ngay_sinh) : null };
}
export function kiemLanGoi(f) {
  if (!KET_QUA_GOI[f.ket_qua]) throw new Error('Chọn kết quả cuộc gọi');
  const ghiChu = String(f.ghi_chu || '').trim();
  if (f.ket_qua === 'da_tu_van' && ghiChu.length < 3) throw new Error('Ghi chú nội dung đã tư vấn để lần sau đọc lại');
  if (ghiChu.length > 2000) throw new Error('Ghi chú tối đa 2000 ký tự');
  return { ketQua: f.ket_qua, ghiChu };
}
export function ghiLanGoi(id, f) { const g = kiemLanGoi(f); return DL.ghiLanGoi(id, g.ketQua, g.ghiChu); }
