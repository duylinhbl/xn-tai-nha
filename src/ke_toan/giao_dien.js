// Lớp giao diện màn Thu tiền: kế toán đối chiếu sao kê/tiền mặt rồi bấm xác nhận từng khoản.
import * as NV from './nghiep_vu.js';
import { $$, esc, toast, khung, dangTai, hop, choNut } from '../chung/khung.js';
import { gioVN, tien } from '../chung/ngay.js';
import { HINH_THUC, TRANG_THAI_TIEN, nhan } from '../chung/nhan.js';
import { app as A } from '../chung/ung_dung.js';

const dong = (t, nut) => `<div class="vr ${t.trang_thai === 'cho_xac_nhan' ? 'cho_xac_nhan' : 'da_dong'}"><i></i>
  <div class="n"><h3>${esc(t.ma_lich)} · ${nhan(HINH_THUC, t.hinh_thuc)}${t.la_goi_them_bac_si ? ' · gọi thêm bác sĩ' : ''}</h3><span class="mut">${t.la_goi_them_bac_si ? 'Khách chuyển khoản, xác nhận xong app chuyển cho bác sĩ' : esc(t.nguoi_thu || '') + ' thu'} lúc ${gioVN(t.thu_luc)} · ${nhan(TRANG_THAI_TIEN, t.trang_thai)}</span></div>
  <div class="p"><b>${tien(t.so_tien)}</b>${nut ? `<button class="nho" data-xn="${t.id}" data-ma="${esc(t.ma_lich)}" data-tien="${t.so_tien}">Xác nhận</button>` : ''}</div></div>`;
export async function veThuTien() {
  const l = A().luot(); khung().innerHTML = dangTai();
  const { cho, xong, tongCho } = await NV.moDs();
  if (l !== A().luot()) return;
  khung().innerHTML = `<div class="hero"><b>Thu tiền</b><div class="so"><b>${cho.length}</b> khoản chờ xác nhận · ${tien(tongCho)}</div></div>
    <div class="muc"><b>Chờ xác nhận</b></div>${cho.length ? '<div class="ds">' + cho.map(t => dong(t, true)).join('') + '</div>' : '<div class="ds"><div class="ds-trong">Không còn khoản nào chờ.</div></div>'}
    <div class="muc"><b>7 ngày qua</b></div>${xong.length ? '<div class="ds">' + xong.map(t => dong(t, false)).join('') + '</div>' : '<p class="mut">Chưa có.</p>'}`;
  $$('[data-xn]').forEach(n => n.onclick = async () => {
    const ok = await hop({ tieu: 'Xác nhận đã nhận ' + tien(n.dataset.tien), noiDung: `<p>Lịch <b>${esc(n.dataset.ma)}</b>. Chỉ bấm khi đã thấy tiền trên sao kê hoặc đã nhận tiền mặt.</p>`, nut: 'Đã nhận tiền' });
    if (!ok) return;
    try { await choNut(n, () => NV.xacNhan(n.dataset.xn)); toast('Đã xác nhận'); A().moThe('thu_tien'); } catch (e) { toast(e.message); }
  });
}
