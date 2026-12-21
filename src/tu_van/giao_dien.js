// Lớp giao diện màn Tư vấn (bác sĩ): khách chờ gọi lại, nhận ca chung, hồ sơ khách, gọi bằng điện thoại của máy, ghi kết quả.
// App không gọi điện: nút Gọi mở trình gọi điện của máy với số khách.
import * as NV from './nghiep_vu.js';
import { $, $$, esc, toast, khung, dangTai, baoLoi, hop, choNut } from '../chung/khung.js';
import { gioVN, ngayVN } from '../chung/ngay.js';
import { TRANG_THAI, GIOI_TINH, PHAN_HOI, HINH_THUC_TU_VAN, TRANG_THAI_TU_VAN, nhan } from '../chung/nhan.js';
import { hinh } from '../chung/hinh.js';
import { app as A } from '../chung/ung_dung.js';

let _hen = null;
const TU_LAM_MOI_GIAY = 30;   // đang mở màn thì tự tải lại để thấy ca mới

export async function veTuVan() {
  clearTimeout(_hen);
  const l = A().luot();
  if (!khung().querySelector('.tv')) khung().innerHTML = dangTai();
  const { cuaToi, caChung, daXong, gio } = await NV.moDs();
  if (l !== A().luot()) return;
  const dong = (v, kieu) => `<div class="vr ${kieu === 'xong' ? 'da_dong' : 'moi'}" ${kieu !== 'chung' ? `data-hs="${v.id}"` : ''}><i></i>
    <div class="n"><h3>${esc(v.khach.ho_ten)} · ${esc(v.ma_lich)}</h3><span class="mut">${kieu === 'xong' ? nhan(TRANG_THAI_TU_VAN, v.trang_thai) + ' ' + gioVN(v.ket_thuc_luc) + (v.phan_hoi ? ' · ' + nhan(PHAN_HOI, v.phan_hoi) : '')
      : (v.la_khach_chon ? 'Khách chọn anh/chị' : kieu === 'chung' ? 'Ca chung' : 'Được chuyển cho anh/chị') + ' · chờ ' + NV.thoiGianCho(v.cho_tu_luc)
        + ' · ' + nhan(HINH_THUC_TU_VAN, v.hinh_thuc).toLowerCase()
        + (v.so_lan_khong_lien_lac ? ' · đã gọi ' + v.so_lan_khong_lien_lac + ' lần chưa được' : '') + (v.la_goi_them ? ' · gọi thêm' : '')}</span></div>
    <div class="p">${kieu === 'chung' ? `<button class="nho" data-nhan="${v.id}" ${gio.trong_gio ? '' : 'disabled'}>Nhận ca</button>` : ''}</div></div>`;
  const nhom = (tieu, ds, kieu, rong) => `<div class="muc"><b>${tieu}</b><span>${ds.length || ''}</span></div>`
    + (ds.length ? '<div class="ds">' + ds.map(v => dong(v, kieu)).join('') + '</div>' : `<div class="ds"><div class="ds-trong">${rong}</div></div>`);
  khung().innerHTML = `<div class="tv"><div class="hero"><b>Khách chờ bác sĩ gọi lại</b><div class="so"><b>${cuaToi.length}</b> ca của anh/chị · <b>${caChung.length}</b> ca chung</div></div>
    ${gio.trong_gio ? '' : `<div class="uk-alert">Ngoài giờ nhận tư vấn (${esc(gio.mo_ta)}). Ca chung chỉ nhận được trong giờ; khách đã được báo bác sĩ gọi trong giờ hành chính.</div>`}
    ${nhom('Ca của tôi', cuaToi, 'toi', 'Không có khách nào chờ anh/chị.')}
    ${nhom('Ca chung chưa ai nhận', caChung, 'chung', 'Không có ca chung.')}
    ${daXong.length ? nhom('Đã xong 7 ngày qua', daXong, 'xong', '') : ''}
    <p class="mut">Chạm một ca để xem hồ sơ khách và gọi. Ca chung: bấm Nhận ca, bác sĩ khác sẽ không thấy ca đó nữa.</p></div>`;
  $$('[data-hs]').forEach(r => r.onclick = () => A().moHoSoTuVan(r.dataset.hs));
  $$('[data-nhan]').forEach(n => n.onclick = async ev => {
    ev.stopPropagation();
    try { await choNut(n, () => NV.nhanCa(n.dataset.nhan)); A().moHoSoTuVan(n.dataset.nhan); } catch (e) { toast(e.message); veTuVan(); }
  });
  _hen = setTimeout(() => { if (l === A().luot()) veTuVan().catch(() => {}); }, TU_LAM_MOI_GIAY * 1000);
}

// Hồ sơ khách của một ca. Mỗi lần mở, máy chủ ghi lịch sử xem.
export async function veHoSo(id) {
  clearTimeout(_hen);
  const l = A().luot(); khung().innerHTML = dangTai();
  let h;
  try { h = await NV.moHoSo(id); } catch (e) { h = { loi: e }; }
  if (l !== A().luot()) return;
  if (h.loi) {
    const canNhan = /Nhận ca/.test(h.loi.message || '');
    khung().innerHTML = `<button class="sec lui" id="lui">${hinh('lui')} Quay lại</button>${baoLoi(h.loi)}${canNhan ? '<button class="full" id="nhan">Nhận ca này</button>' : ''}`;
    $('#lui').onclick = () => A().quayLai();
    if (canNhan) $('#nhan').onclick = () => choNut($('#nhan'), async () => { try { await NV.nhanCa(id); veHoSo(id); } catch (e) { toast(e.message); } });
    return;
  }
  const k = h.khach || {}, ca = h.ca || {}, dangCho = NV.laDangCho(ca), lan = NV.lanGoiTiep(ca);
  khung().innerHTML = `<button class="sec lui" id="lui">${hinh('lui')} Quay lại</button>
    <div class="card ct-dau"><div class="ct-ma"><h2>${esc(k.ho_ten)}</h2><span class="tag ${dangCho ? 'amb' : ca.trang_thai === 'da_tu_van' ? 'grn' : 'red'}">${esc(nhan(TRANG_THAI_TU_VAN, ca.trang_thai))}</span></div>
      <dl class="dl2"><dt>Điện thoại</dt><dd><b>${esc(k.so_dien_thoai)}</b></dd>
      <dt>Ngày sinh</dt><dd>${ngayVN(k.ngay_sinh)}${h.tuoi !== null ? ` (${h.tuoi} tuổi)` : ''} · ${nhan(GIOI_TINH, k.gioi_tinh)}</dd>
      <dt>Ca</dt><dd>${esc(ca.ma_lich)} · ${ca.la_khach_chon ? 'khách chọn anh/chị' : 'ca chung hoặc được chuyển'}${ca.la_goi_them ? ' · gọi thêm' : ''} · nhờ lúc ${gioVN(ca.yeu_cau_luc)}</dd>
      <dt>Khách muốn</dt><dd><b>${esc(nhan(HINH_THUC_TU_VAN, ca.hinh_thuc))}</b></dd>
      ${ca.cau_hoi ? `<dt>Câu hỏi</dt><dd>${esc(ca.cau_hoi)}</dd>` : ''}</dl>
      ${dangCho && !ca.trong_gio ? `<p class="mut">Ngoài giờ nhận tư vấn (${esc(ca.gio_hanh_chinh)}).</p>` : ''}
      ${dangCho ? `<div class="nut-buoc"><a class="btn" href="tel:${esc(k.so_dien_thoai)}">Gọi ${esc(k.so_dien_thoai)}</a><button class="sec" id="ghi">Ghi kết quả lần ${lan.thu}/${lan.toiDa}</button></div>` : ''}</div>
    ${(ca.lan_goi || []).length ? `<div class="card"><h3>Các lần gọi ca này</h3>${ca.lan_goi.map(g => `<div class="dong"><span>${gioVN(g.goi_luc)} · ${esc(g.bac_si)}</span><span>${esc(NV.KET_QUA_GOI[g.ket_qua])}</span></div>${g.ghi_chu ? `<p class="mut">${esc(g.ghi_chu)}</p>` : ''}`).join('')}</div>` : ''}
    <div class="card"><h3>Lịch đặt và kết quả</h3>${(h.lich || []).map(x => `<div class="gd"><div class="gd-ten"><b>${esc(x.ma_lich)}</b> · ${ngayVN(x.ngay_hen)} · ${esc(nhan(TRANG_THAI, x.trang_thai))}</div>
      <p>${x.dich_vu.length ? esc(x.dich_vu.join(', ')) : '<span class="mut">Chưa chốt dịch vụ</span>'}</p>
      <p class="mut">${x.ket_qua.length ? 'Phiếu kết quả ngày ' + x.ket_qua.map(p => ngayVN(p.ngay_ket_qua)).join(', ') : 'Chưa có phiếu kết quả'}</p>
      ${x.ghi_chu_khach ? `<p class="mut">Khách ghi: ${esc(x.ghi_chu_khach)}</p>` : ''}${x.ghi_chu_cham_soc ? `<p class="mut">Chăm sóc ghi: ${esc(x.ghi_chu_cham_soc)}</p>` : ''}</div>`).join('') || '<p class="mut">Không có.</p>'}</div>
    <div class="card"><h3>Ghi chú tư vấn trước</h3>${(h.tu_van_truoc || []).filter(g => g.ghi_chu).map(g => `<div class="dong"><span>${gioVN(g.goi_luc)} · ${esc(g.bac_si)} · ${esc(g.ma_lich)}</span></div><p>${esc(g.ghi_chu)}</p>`).join('') || '<p class="mut">Chưa có.</p>'}</div>`;
  $('#lui').onclick = () => A().quayLai();
  if ($('#ghi')) $('#ghi').onclick = async () => {
    const r = await hop({ tieu: 'Kết quả cuộc gọi', nut: 'Lưu',
      noiDung: `<p class="mut">Lần gọi ${lan.thu}/${lan.toiDa}.${lan.laLanCuoi ? ' Nếu lần này không liên lạc được, ca sẽ đóng và app báo khách bác sĩ đã gọi ' + lan.toiDa + ' lần.' : ''}</p>`
        + Object.entries(NV.KET_QUA_GOI).map(([v, c]) => `<label class="chon"><input type="radio" name="ket_qua" value="${v}">${esc(c)}</label>`).join('')
        + '<label>Ghi chú tư vấn<textarea name="ghi_chu" rows="4" maxlength="2000" placeholder="Nội dung đã tư vấn, dặn dò, hẹn gọi lại"></textarea></label>',
      kiem: f => { try { NV.kiemLanGoi(f); return null; } catch (e) { return e.message; } } });
    if (!r) return;
    try { await choNut($('#ghi'), () => NV.ghiLanGoi(id, r)); toast(r.ket_qua === 'da_tu_van' ? 'Đã ghi, đã mời khách đánh giá' : lan.laLanCuoi ? 'Đã ghi, ca đóng và đã báo khách' : 'Đã ghi, nhớ gọi lại cho khách'); veHoSo(id); }
    catch (e) { toast(e.message); }
  };
}
