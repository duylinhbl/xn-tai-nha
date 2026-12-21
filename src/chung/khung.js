// Tiện ích giao diện dùng chung (tìm phần tử, thoát HTML, thông báo nhỏ, hộp thoại trượt). Chỉ giao_dien.js import tệp này.
import { dinhDangKhiGo, GOI_Y_NGAY_SINH } from './ngay.js';
export const $ = (s, goc = document) => goc.querySelector(s);
export const $$ = (s, goc = document) => [...goc.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const khung = () => document.querySelector('#nd');
export const baoLoi = e => `<div class="uk-alert loi" role="alert">${esc((e && e.message) || e)}</div>`;
export const dangTai = () => '<div class="ds"><div class="uk-skel"></div><div class="uk-skel"></div><div class="uk-skel"></div></div>';
export const trong = (tieu, chu = '') => `<div class="uk-empty"><b>${esc(tieu)}</b>${esc(chu)}</div>`;
// Ô ngày sinh: gõ số là tự chèn "/" (xem dinhDangKhiGo). Gọi sau khi ô đã có trên trang.
export function ganONgay(o) {
  if (!o) return;
  o.addEventListener('input', () => { const v = dinhDangKhiGo(o.value); if (v !== o.value) { o.value = v; o.setSelectionRange(v.length, v.length); } });
}
// Ô ngày sinh dùng chung: bàn phím số, chỗ gợi ý cách gõ
export const oNgaySinh = (ten, giaTri = '') => `<label>Ngày sinh<input name="${ten}" inputmode="numeric" autocomplete="bday" maxlength="10" placeholder="15/03/1985" value="${esc(giaTri)}" required>
  <small class="goi-y">${esc(GOI_Y_NGAY_SINH)}</small></label>`;
let _hen = null;
export function toast(m) {
  const t = document.querySelector('#toast'); if (!t) return;
  t.textContent = m; t.classList.add('on'); clearTimeout(_hen); _hen = setTimeout(() => t.classList.remove('on'), 2600);
}
// Hộp thoại trượt từ dưới lên. noiDung là HTML (có thể chứa ô nhập). Trả về Promise:
//   bấm nút chính → { giaTri của các ô có name } ; bấm Hủy hoặc chạm nền → null.
// kiem(duLieu) trả chuỗi lỗi thì giữ hộp và hiện lỗi.
export function hop({ tieu, noiDung = '', nut = 'Đồng ý', nguy = false, kiem = null, sauKhiVe = null }) {
  return new Promise(xong => {
    const nen = document.createElement('div'); nen.className = 'uk-sheet-bg uk-open';
    const h = document.createElement('div'); h.className = 'uk-sheet'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true');
    h.innerHTML = `<h3 class="hop-tieu">${esc(tieu)}</h3><form class="hop-than">${noiDung}<div class="hop-loi"></div>
      <div class="hop-nut"><button type="button" class="sec" data-huy>Hủy</button><button type="submit" class="${nguy ? 'dng' : ''}">${esc(nut)}</button></div></form>`;
    document.body.append(nen, h);
    const dong = v => { nen.remove(); h.remove(); xong(v); };
    nen.onclick = () => dong(null);
    h.querySelector('[data-huy]').onclick = () => dong(null);
    h.querySelector('form').onsubmit = ev => {
      ev.preventDefault();
      const d = {};
      h.querySelectorAll('[name]').forEach(o => {
        if (o.type === 'checkbox') { (d[o.name] = d[o.name] || []); if (o.checked) d[o.name].push(o.value); }
        else if (o.type === 'radio') { if (o.checked) d[o.name] = o.value; else if (!(o.name in d)) d[o.name] = null; }
        else d[o.name] = o.value;
      });
      const loi = kiem && kiem(d);
      if (loi) { h.querySelector('.hop-loi').innerHTML = baoLoi(loi); return; }
      dong(d);
    };
    if (sauKhiVe) sauKhiVe(h);
    const o = h.querySelector('input,select,textarea'); if (o) setTimeout(() => o.focus(), 50);
  });
}
// Khoá nút trong lúc chờ máy chủ, tránh bấm hai lần.
export async function choNut(nut, viec) {
  const cu = nut.innerHTML; nut.disabled = true; nut.innerHTML = 'Đang gửi…';
  try { return await viec(); } finally { nut.disabled = false; nut.innerHTML = cu; }
}
