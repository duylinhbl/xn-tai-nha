// Lớp giao diện màn Tư vấn: bác sĩ gọi khách rồi bấm Đã gọi (bác sĩ đầu tiên bấm là người nhận yêu cầu).
import * as NV from './nghiep_vu.js';
import { $$, esc, toast, khung, dangTai, hop, choNut } from '../chung/khung.js';
import { gioVN } from '../chung/ngay.js';
import { PHAN_HOI, nhan } from '../chung/nhan.js';
import { app as A } from '../chung/ung_dung.js';

export async function veTuVan() {
  const l = A().luot(); khung().innerHTML = dangTai();
  const { cho, daGoi } = await NV.moDs();
  if (l !== A().luot()) return;
  const dong = (v, nut) => `<div class="vr ${nut ? 'moi' : 'da_dong'}"><i></i><div class="n"><h3>${esc(v.khach.ho_ten)} · ${esc(v.ma_lich)}</h3>
    <span class="mut">${v.la_goi_them ? 'Gọi thêm (khách trả thêm)' : 'Lần đầu'} · ${nut ? 'yêu cầu ' + gioVN(v.yeu_cau_luc) : 'đã gọi ' + gioVN(v.goi_luc)}${v.phan_hoi ? ' · ' + nhan(PHAN_HOI, v.phan_hoi) : ''}</span></div>
    <div class="p">${nut ? `<a class="btn nho sec" href="tel:${esc(v.khach.so_dien_thoai)}">Gọi</a> <button class="nho" data-g="${v.id}">Đã gọi</button>` : ''}</div></div>`;
  khung().innerHTML = `<div class="hero"><b>Tư vấn kết quả</b><div class="so"><b>${cho.length}</b> khách chờ gọi</div></div>
    <div class="muc"><b>Chờ gọi</b></div>${cho.length ? '<div class="ds">' + cho.map(v => dong(v, true)).join('') + '</div>' : '<div class="ds"><div class="ds-trong">Không có khách nào chờ.</div></div>'}
    <div class="muc"><b>Tôi đã gọi</b></div>${daGoi.length ? '<div class="ds">' + daGoi.map(v => dong(v, false)).join('') + '</div>' : '<p class="mut">Chưa có.</p>'}
    <p class="mut">Khách đánh giá Hài lòng, hoặc không đánh giá trong 24 giờ, thì bác sĩ được tính phần tư vấn.</p>`;
  $$('[data-g]').forEach(n => n.onclick = async () => {
    if (!(await hop({ tieu: 'Đã gọi tư vấn cho khách?', nut: 'Đã gọi' }))) return;
    try { await choNut(n, () => NV.daGoi(n.dataset.g)); toast('Đã ghi'); A().moThe('tu_van'); } catch (e) { toast(e.message); }
  });
}
