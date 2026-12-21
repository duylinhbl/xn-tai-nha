// Lớp giao diện màn Quản trị: cấu hình, nhân sự và vai cấp trong app, bảng giá dịch vụ (sửa giá, bật/tắt), lỗi app gần đây.
import * as NV from './nghiep_vu.js';
import { $, $$, esc, toast, khung, dangTai, hop } from '../chung/khung.js';
import { gioVN, tien } from '../chung/ngay.js';
import { NHOM_DV, VAI_TRO, nhan } from '../chung/nhan.js';
import { app as A } from '../chung/ung_dung.js';

let _ds = [], _ns = { ds: [], loi: null, nguon: '' }, _tim = '', _loc = 'co_vai';
export async function veQuanTri() {
  const l = A().luot(); khung().innerHTML = dangTai();
  const [ds, loi, ch, ns, lsGia] = await Promise.all([NV.dsDichVu(), NV.dsLoi(), NV.cauHinh(), NV.moNhanSu().catch(e => ({ ds: [], loi: e })), NV.dsLichSuGia()]);
  if (l !== A().luot()) return;
  _ds = ds; _ns = ns;
  khung().innerHTML = `<div class="card"><h3>Cấu hình</h3><dl class="dl2"><dt>Chế độ</dt><dd>${ch.cheDoThu ? '<span class="tag amb">Bản thử</span>' : '<span class="tag grn">Dùng thật</span>'}</dd><dt>Gửi OTP</dt><dd>${esc(ch.kenhOtp)}</dd></dl></div>
    <div class="card"><h3>Giờ tư vấn</h3><dl class="dl2"><dt>Giờ hành chính</dt><dd>${esc(ch.gio.mo_ta)}</dd>
      <dt>Báo tổ trưởng sau</dt><dd>${ch.choToiDaPhut} phút</dd><dt>Số lần gọi tối đa</dt><dd>${ch.soLanGoi}</dd></dl>
      <label class="chon"><input type="checkbox" id="t7" ${ch.gio.lam_thu_7 ? 'checked' : ''}>Thứ 7</label>
      <label class="chon"><input type="checkbox" id="cn" ${ch.gio.lam_chu_nhat ? 'checked' : ''}>Chủ nhật</label></div>
    <div class="muc"><b>Nhân sự</b><span>${ns.loi ? '' : ns.ds.length + ' người'}</span></div>
    ${ns.loi ? `<div class="uk-alert loi" role="alert">${esc(ns.loi.message || ns.loi)}</div>` : `<div class="card">
      <label>Tìm<input id="tim-ns" value="${esc(_tim)}" placeholder="Tên hoặc số điện thoại" autocomplete="off"></label>
      <div class="uk-seg" role="tablist"><button data-loc="co_vai" class="${_loc === 'co_vai' ? 'uk-on' : ''}">Đang có vai</button><button data-loc="tat_ca" class="${_loc === 'tat_ca' ? 'uk-on' : ''}">Tất cả</button><button data-loc="bac_si" class="${_loc === 'bac_si' ? 'uk-on' : ''}">Bác sĩ</button></div>
      <div id="loc-nghe"></div><div id="ds-ns" class="ds"></div></div>`}
    <div class="muc"><b>Bảng giá dịch vụ</b><span><button class="sec nho" id="nap-his">Nạp từ HIS</button> <button class="sec nho" id="them">Thêm</button></span></div>
    <input type="file" id="tep-his" accept=".xlsx,.txt,.tsv,.csv" hidden>
    <div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã HIS</th><th>Tên</th><th>Nhóm</th><th>Giá DV</th><th>Giá khách</th><th></th></tr></thead><tbody>
    ${ds.map(d => `<tr class="${d.hoat_dong ? '' : 'tat'}" data-dv="${d.id}"><td>${esc(d.ma_his)}</td><td>${esc(d.ten)}</td><td>${nhan(NHOM_DV, d.nhom)}</td><td class="n">${tien(d.don_gia)}</td><td class="n">${tien(d.gia)}</td><td>${d.hoat_dong ? '' : '<span class="tag">Tắt</span>'}</td></tr>`).join('')}</tbody></table></div>
    ${lsGia.length ? `<details class="card nk"><summary>Lịch sử giá (${lsGia.length})</summary><ol>${lsGia.map(g => `<li>${esc(g.ma_his)}: ${g.gia_cu == null ? '' : tien(g.gia_cu) + ' → '}${tien(g.gia_moi)} · ${g.nguon === 'nap_his' ? 'HIS' : 'Sửa tay'} · ${gioVN(g.luc)}</li>`).join('')}</ol></details>` : ''}
    <div class="muc"><b>Lỗi app gần đây</b><span>${loi.length}</span></div>
    ${loi.length ? '<div class="ds">' + loi.map(x => `<div class="vr"><i></i><div class="n"><h3>${esc(x.thong_diep)}</h3><span class="mut">${esc(x.trang || '')} · ${gioVN(x.luc)}</span></div></div>`).join('') + '</div>' : '<div class="ds"><div class="ds-trong">Chưa có lỗi nào.</div></div>'}`;
  $('#them').onclick = () => suaDv(null);
  $('#nap-his').onclick = () => $('#tep-his').click();
  $('#tep-his').onchange = ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) napHis(f); };
  const luuNgay = async () => {
    try { await NV.luuNgayTuVan($('#t7').checked, $('#cn').checked); toast('Đã lưu'); }
    catch (e) { toast(e.message); veQuanTri(); }
  };
  $('#t7').onchange = luuNgay; $('#cn').onchange = luuNgay;
  if (!ns.loi) {
    veDsNhanSu();
    $('#tim-ns').oninput = ev => { _tim = ev.target.value; veDsNhanSu(); };
    $$('[data-loc]').forEach(b => b.onclick = () => { _loc = b.dataset.loc; $$('[data-loc]').forEach(x => x.classList.toggle('uk-on', x === b)); veDsNhanSu(); });
  }
  $$('[data-dv]').forEach(r => r.onclick = () => suaDv(+r.dataset.dv));
}
async function suaDv(id) {
  const d = _ds.find(x => x.id === id) || { hoat_dong: true, nhom: 'thuong_quy' };
  const r = await hop({ tieu: id ? 'Sửa dịch vụ' : 'Thêm dịch vụ', nut: 'Lưu',
    noiDung: `<label>Mã HIS<input name="ma_his" value="${esc(d.ma_his || '')}"></label><label>Tên<input name="ten" value="${esc(d.ten || '')}"></label>
      <label>Nhóm<select name="nhom">${Object.entries(NHOM_DV).map(([v, c]) => `<option value="${v}" ${d.nhom === v ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label>Giá DV (HIS)<input name="don_gia" inputmode="numeric" value="${d.don_gia ?? ''}"></label>
      <label class="chon"><input type="checkbox" name="hoat_dong" value="1" ${d.hoat_dong ? 'checked' : ''}>Đang dùng</label>`,
    kiem: f => { try { NV.kiemDichVu(f); return null; } catch (e) { return e.message; } } });
  if (!r) return;
  try { await NV.luuDichVu(id, r); toast('Đã lưu'); A().moThe('quan_tri'); } catch (e) { toast(e.message); }
}

// Nạp giá từ tệp HIS: đọc, so với bảng giá, xem trước, xác nhận
async function napHis(tep) {
  let kq;
  try { kq = NV.soSanhGiaHis(_ds, await NV.docTepHis(await tep.arrayBuffer(), tep.name)); } catch (e) { toast(e.message); return; }
  const bang = ds => `<div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã HIS</th><th>Tên</th><th>Cũ</th><th>Mới</th></tr></thead><tbody>${ds.map(x => `<tr><td>${esc(x.ma_his)}</td><td>${esc(x.ten)}</td><td class="n">${tien(x.gia_cu)}</td><td class="n">${tien(x.gia_moi)}</td></tr>`).join('')}</tbody></table></div>`;
  const ten = ds => esc(ds.map(x => x.ma_his + ' ' + x.ten).join(', '));
  const r = await hop({ tieu: 'Nạp giá từ HIS', nut: kq.doi.length ? 'Cập nhật' : 'Đóng',
    noiDung: `<p class="mut">${esc(tep.name)}</p><dl class="dl2"><dt>Đổi giá</dt><dd>${kq.doi.length}</dd><dt>Không đổi</dt><dd>${kq.giu}</dd></dl>
      ${kq.doi.length ? bang(kq.doi) : ''}
      ${kq.thieu.length ? `<p><b>Không có trong tệp (${kq.thieu.length}):</b> ${ten(kq.thieu)}</p>` : ''}
      ${kq.ngung.length ? `<p><b>HIS ngừng dùng (${kq.ngung.length}):</b> ${ten(kq.ngung)}</p>` : ''}` });
  if (!r || !kq.doi.length) return;
  try { const x = await NV.napGiaHis(kq.doi, tep.name); toast('Đã cập nhật ' + x.so_doi + ' giá'); A().moThe('quan_tri'); } catch (e) { toast(e.message); }
}

// ---- Nhân sự và vai cấp trong app ----
function veDsNhanSu() {
  const ds = NV.locNhanSu(_ns.ds, _tim, _loc, _ns.coNghe), toiDa = 50, chuaNghe = NV.soChuaCoNghe(_ns.ds);
  $('#loc-nghe').innerHTML = _loc !== 'bac_si' ? ''
    : _ns.coNghe ? `<p class="mut">Nghề: Bác sĩ${chuaNghe ? ` · ${chuaNghe} người chưa có nghề` : ''} <button class="sec nho" id="bo-loc-nghe">Bỏ lọc</button></p>`
    : '';
  if ($('#bo-loc-nghe')) $('#bo-loc-nghe').onclick = () => { _loc = 'tat_ca'; $$('[data-loc]').forEach(x => x.classList.toggle('uk-on', x.dataset.loc === 'tat_ca')); veDsNhanSu(); };
  $('#ds-ns').innerHTML = ds.length ? ds.slice(0, toiDa).map(n => {
    const cb = NV.canhBaoNhanSu(n);
    const vai = [...n.vai_qlhc.map(NV.tenVaiQlhc), ...n.vai_xn.map(v => nhan(VAI_TRO, v))];
    return `<div class="vr ${cb ? 'da_dong' : 'moi'}" data-ns="${esc(n.nguoi_dung_id)}"><i></i><div class="n"><h3>${esc(n.ho_ten)}</h3>
      <span class="mut">${[NV.tenNghe(n), n.ten_khoa_phong, n.so_dien_thoai].filter(Boolean).map(esc).join(' · ')}</span>
      <span class="mut">${vai.length ? esc(vai.join(', ')) : ''}${cb ? (vai.length ? ' · ' : '') + esc(cb) : ''}</span></div></div>`;
  }).join('') + (ds.length > toiDa ? `<div class="ds-trong">Còn ${ds.length - toiDa} người</div>` : '')
    : `<div class="ds-trong">${_loc === 'co_vai' && !_tim ? 'Không có' : 'Không tìm thấy'}</div>`;
  $$('[data-ns]').forEach(r => r.onclick = () => suaVai(_ns.ds.find(n => n.nguoi_dung_id === r.dataset.ns)));
}
async function suaVai(n) {
  if (!n) return;
  const cb = NV.canhBaoNhanSu(n);
  const r = await hop({ tieu: n.ho_ten, nut: 'Lưu',
    noiDung: `<p class="mut">${[NV.tenNghe(n), n.ten_khoa_phong, n.so_dien_thoai].filter(Boolean).map(esc).join(' · ')}</p>
      ${cb && cb !== 'Chưa có vai nào' ? `<div class="uk-alert">${esc(cb)}</div>` : ''}
      <p><b>Vai QLHC:</b> ${n.vai_qlhc.length ? esc(n.vai_qlhc.map(NV.tenVaiQlhc).join(', ')) : 'không có'}</p>
      <p><b>Vai:</b></p>
      ${NV.VAI_NOI_BO.map(v => `<label class="chon"><input type="checkbox" name="vai" value="${v}" ${n.vai_xn.includes(v) ? 'checked' : ''}>${esc(nhan(VAI_TRO, v))}${v === 'bac_si' && NV.nhacNgheBacSi(n) ? ` <span class="mut">(${esc(NV.nhacNgheBacSi(n))})</span>` : ''}</label>`).join('')}
      ${n.lich_su.length ? `<details class="nk"><summary>Lịch sử (${n.lich_su.length})</summary><ol>${n.lich_su.map(v => `<li>${esc(NV.dongLichSu(v))}</li>`).join('')}</ol></details>` : ''}
      ${n.da_vao_xn ? '' : '<p class="mut">Chưa đăng nhập</p>'}`,
    kiem: f => { try { NV.kiemVaiNoiBo(f.vai); return null; } catch (e) { return e.message; } } });
  if (!r) return;
  try { await NV.luuVaiNoiBo(n.nguoi_dung_id, r.vai); toast('Đã lưu'); A().moThe('quan_tri'); } catch (e) { toast(e.message); }
}
