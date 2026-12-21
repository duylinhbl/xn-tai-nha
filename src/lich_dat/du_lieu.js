// Lớp dữ liệu màn Lịch đặt: danh sách theo việc, chi tiết, các bước xử lý, chữ ký, câu trả lời sức khỏe.
import { mayChu, lay, goiHam } from '../chung/may_chu.js';

export const ds = loai => goiHam('lich_dat_ds', { p_loai: loai });
export const mo = id => goiHam('lich_dat_mo', { p_lich_dat_id: id });
export const danhMuc = () => goiHam('danh_muc_mo');
export const dsNguoiLayMau = () => goiHam('nguoi_lay_mau_ds');
export const sucKhoe = id => goiHam('suc_khoe_xem', { p_lich_dat_id: id });

export const xacNhan = (id, dichVuIds, ghiChu) => goiHam('lich_dat_xac_nhan', { p_lich_dat_id: id, p_dich_vu_ids: dichVuIds, p_ghi_chu: ghiChu });
export const phanViec = (id, nguoiLayMau) => goiHam('lich_dat_phan_viec', { p_lich_dat_id: id, p_nguoi_lay_mau: nguoiLayMau });
export const moKhoaDichVu = (id, lyDo) => goiHam('lich_dat_mo_khoa_dv', { p_lich_dat_id: id, p_ly_do: lyDo });
export const nhanViec = id => goiHam('lich_dat_nhan_viec', { p_lich_dat_id: id });
export const chotDichVu = (id, dichVuIds) => goiHam('lich_dat_chot_dv', { p_lich_dat_id: id, p_dich_vu_ids: dichVuIds });
export const khachXacNhan = (id, kieu, duongDanChuKy = null) => goiHam('lich_dat_khach_xac_nhan', { p_lich_dat_id: id, p_kieu: kieu, p_chu_ky_file_path: duongDanChuKy });
export const thuTien = (id, hinhThuc) => goiHam('lich_dat_thu_tien', { p_lich_dat_id: id, p_hinh_thuc: hinhThuc });
export const layMau = id => goiHam('lich_dat_lay_mau', { p_lich_dat_id: id });
export const giaoMau = id => goiHam('lich_dat_giao_mau', { p_lich_dat_id: id });
export const nhanMau = (id, maBn) => goiHam('lich_dat_nhan_mau', { p_lich_dat_id: id, p_ma_bn_his: maBn });
export const huy = (id, lyDo) => goiHam('lich_dat_huy', { p_lich_dat_id: id, p_ly_do: lyDo });
export const tuVanYeuCau = (id, dongYTraThem, bacSi, hinhThuc, cauHoi) =>
  goiHam('tu_van_yeu_cau', { p_lich_dat_id: id, p_dong_y_tra_them: dongYTraThem, p_bac_si: bacSi, p_hinh_thuc: hinhThuc, p_cau_hoi: cauHoi });
export const tuVanHuy = tuVanId => goiHam('tu_van_huy', { p_tu_van_id: tuVanId });
export const gioHanhChinh = () => goiHam('gio_hanh_chinh');
export const dsBacSi = () => goiHam('bac_si_ds');
export const chuyenTuVan = (tuVanId, bacSi) => goiHam('tu_van_chuyen', { p_tu_van_id: tuVanId, p_bac_si: bacSi });
export const tuVanPhanHoi = (tuVanId, phanHoi) => goiHam('tu_van_phan_hoi', { p_tu_van_id: tuVanId, p_phan_hoi: phanHoi });

// Ảnh chữ ký khách → kho riêng 'chu_ky', thư mục = mã lịch (id). Trả đường dẫn để ghi vào lịch.
export async function taiChuKy(id, anh) {
  const duongDan = `${id}/${Date.now()}.png`;
  lay(await mayChu().storage.from('chu_ky').upload(duongDan, anh, { contentType: 'image/png', upsert: false }));
  return duongDan;
}
