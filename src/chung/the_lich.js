// Vẽ một dòng lịch đặt trong danh sách (dùng chung màn Khách và màn Việc). Chỉ giao_dien.js import tệp này.
import { esc } from './khung.js';
import { ngayNgan, tien } from './ngay.js';
import { TRANG_THAI, BUOI, nhan } from './nhan.js';

// Rãnh màu: xanh lá non = đang chờ người khác; xanh logo = đang làm; xám = đã xong/hủy
const MAU = { cho_goi: 'moi', da_xac_nhan: 'moi', da_phan_viec: 'moi', da_nhan_viec: 'dang_lam', da_chot_dv: 'dang_lam', da_thu_tien: 'dang_lam',
  da_lay_mau: 'dang_lam', da_giao_mau: 'cho_xac_nhan', da_nhan_mau: 'da_dong', huy: 'huy' };
export function dongLich(l, { hienKhach = true } = {}) {
  const k = l.khach || {};
  const tieu = hienKhach ? `${esc(k.ho_ten || '')} · ${esc(l.ma_lich)}` : esc(l.ma_lich);
  const phu = [nhan(TRANG_THAI, l.trang_thai), l.nguoi_lay_mau ? 'NV: ' + l.nguoi_lay_mau : '', hienKhach ? l.dia_chi_lay_mau : ''].filter(Boolean).map(esc).join(' · ');
  return `<div class="vr ${MAU[l.trang_thai] || ''}" data-lich="${l.id}" role="button" tabindex="0"><i></i>
    <div class="n"><h3>${tieu}</h3><span class="mut">${phu}</span></div>
    <div class="p"><b>${ngayNgan(l.ngay_hen)}</b><span>${nhan(BUOI, l.buoi_hen)}${Number(l.tong_tien) ? ' · ' + tien(l.tong_tien) : ''}</span></div></div>`;
}
