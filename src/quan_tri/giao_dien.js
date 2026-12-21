// Lớp giao diện màn Quản trị: cấu hình, nhân sự và vai cấp trong app, bảng giá dịch vụ (sửa giá, bật/tắt), lỗi app gần đây.
import * as NV from './nghiep_vu.js';
import { $, $$, esc, toast, khung, dangTai, hop } from '../chung/khung.js';
import { gioVN, tien } from '../chung/ngay.js';
import { NHOM_DV, VAI_TRO, nhan } from '../chung/nhan.js';
import { app as A } from '../chung/ung_dung.js';

let _ds = [], _ns = { ds: [], loi: null, nguon: '' }, _tim = '', _loc = 'co_vai';
export async function veQuanTri() {
  const l = A().luot(); khung().innerHTML = dangTai();
  const [ds, loi, ch, ns] = await Promise.all([NV.dsDichVu(), NV.dsLoi(), NV.cauHinh(), NV.moNhanSu().catch(e => ({ ds: [], loi: e }))]);
  if (l !== A().luot()) return;
  _ds = ds; _ns = ns;
  khung().innerHTML = `<div class="card"><h3>Cấu hình</h3><dl class="dl2"><dt>Chế độ</dt><dd>${ch.cheDoThu ? '<span class="tag amb">Bản thử</span> có nút vào nhanh theo vai' : '<span class="tag grn">Dùng thật</span>'}</dd><dt>Gửi OTP</dt><dd>${esc(ch.kenhOtp)}</dd></dl></div>
    <div class="card"><h3>Giờ bác sĩ nhận tư vấn</h3><dl class="dl2"><dt>Giờ hành chính</dt><dd>${esc(ch.gio.mo_ta)}</dd>
      <dt>Báo tổ trưởng</dt><dd>khách chờ quá ${ch.choToiDaPhut} phút trong giờ</dd><dt>Gọi không được</dt><dd>${ch.soLanGoi} lần thì đóng ca, báo khách</dd></dl>
      <label class="chon"><input type="checkbox" id="t7" ${ch.gio.lam_thu_7 ? 'checked' : ''}>Nhận tư vấn thứ 7</label>
      <label class="chon"><input type="checkbox" id="cn" ${ch.gio.lam_chu_nhat ? 'checked' : ''}>Nhận tư vấn chủ nhật</label>
      <p class="mut">Chỉ bật khi Ban lãnh đạo đã duyệt làm thứ 7, chủ nhật.</p></div>
    <div class="muc"><b>Nhân sự và vai trong app</b><span>${ns.loi ? '' : ns.ds.length + ' người'}</span></div>
    ${ns.loi ? `<div class="uk-alert loi" role="alert">${esc(ns.loi.message || ns.loi)}</div>` : `<div class="card">
      <p class="mut">Danh sách lấy từ phần mềm Quản lý hành chính${ns.nguon === 'thu' ? ' (bản thử: danh sách giả)' : ''}. Tổ trưởng, Tư vấn, Lấy mẫu, Kế toán đối chiếu cấp ở phần mềm Quản lý hành chính. Nhận mẫu, Bác sĩ, Quản trị cấp tại đây.</p>
      <label>Tìm theo tên hoặc số điện thoại<input id="tim-ns" value="${esc(_tim)}" placeholder="Nhập tên, ví dụ nguyen van" autocomplete="off"></label>
      <div class="uk-seg" role="tablist"><button data-loc="co_vai" class="${_loc === 'co_vai' ? 'uk-on' : ''}">Đang có vai</button><button data-loc="tat_ca" class="${_loc === 'tat_ca' ? 'uk-on' : ''}">Tất cả</button><button data-loc="bac_si" class="${_loc === 'bac_si' ? 'uk-on' : ''}">Cấp vai Bác sĩ</button></div>
      <div id="loc-nghe"></div><div id="ds-ns" class="ds"></div></div>`}
    <div class="muc"><b>Bảng giá dịch vụ</b><button class="sec nho" id="them">Thêm</button></div>
    <div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã HIS</th><th>Tên</th><th>Nhóm</th><th>Đơn giá</th><th></th></tr></thead><tbody>
    ${ds.map(d => `<tr class="${d.hoat_dong ? '' : 'tat'}" data-dv="${d.id}"><td>${esc(d.ma_his)}</td><td>${esc(d.ten)}</td><td>${nhan(NHOM_DV, d.nhom)}</td><td class="n">${tien(d.don_gia)}</td><td>${d.hoat_dong ? '' : '<span class="tag">Tắt</span>'}</td></tr>`).join('')}</tbody></table></div>
    <p class="mut">Bấm một dòng để sửa. Đổi giá chỉ áp dụng cho lịch chốt sau đó; lịch đã chốt giữ giá cũ.</p>
    <div class="muc"><b>Lỗi app gần đây</b><span>${loi.length}</span></div>
    ${loi.length ? '<div class="ds">' + loi.map(x => `<div class="vr"><i></i><div class="n"><h3>${esc(x.thong_diep)}</h3><span class="mut">${esc(x.trang || '')} · ${gioVN(x.luc)}</span></div></div>`).join('') + '</div>' : '<div class="ds"><div class="ds-trong">Chưa có lỗi nào.</div></div>'}`;
  $('#them').onclick = () => suaDv(null);
  const luuNgay = async () => {
    try { await NV.luuNgayTuVan($('#t7').checked, $('#cn').checked); toast('Đã lưu ngày nhận tư vấn'); }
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
      <label>Đơn giá (đồng)<input name="don_gia" inputmode="numeric" value="${d.don_gia ?? ''}"></label>
      <label class="chon"><input type="checkbox" name="hoat_dong" value="1" ${d.hoat_dong ? 'checked' : ''}>Đang dùng</label>`,
    kiem: f => { try { NV.kiemDichVu(f); return null; } catch (e) { return e.message; } } });
  if (!r) return;
  try { await NV.luuDichVu(id, r); toast('Đã lưu'); A().moThe('quan_tri'); } catch (e) { toast(e.message); }
}

// ---- Nhân sự và vai cấp trong app ----
function veDsNhanSu() {
  const ds = NV.locNhanSu(_ns.ds, _tim, _loc, _ns.coNghe), toiDa = 50, chuaNghe = NV.soChuaCoNghe(_ns.ds);
  $('#loc-nghe').innerHTML = _loc !== 'bac_si' ? ''
    : _ns.coNghe ? `<p class="mut">Đang lọc người có nghề Bác sĩ trên phần mềm Quản lý hành chính.${chuaNghe ? ` ${chuaNghe} người chưa được điền nghề.` : ''} <button class="sec nho" id="bo-loc-nghe">Bỏ lọc nghề</button></p>`
    : '<p class="mut">Phần mềm Quản lý hành chính chưa có cột nghề nghiệp nên đang hiện tất cả mọi người.</p>';
  if ($('#bo-loc-nghe')) $('#bo-loc-nghe').onclick = () => { _loc = 'tat_ca'; $$('[data-loc]').forEach(x => x.classList.toggle('uk-on', x.dataset.loc === 'tat_ca')); veDsNhanSu(); };
  $('#ds-ns').innerHTML = ds.length ? ds.slice(0, toiDa).map(n => {
    const cb = NV.canhBaoNhanSu(n);
    const vai = [...n.vai_qlhc.map(NV.tenVaiQlhc), ...n.vai_xn.map(v => nhan(VAI_TRO, v))];
    return `<div class="vr ${cb ? 'da_dong' : 'moi'}" data-ns="${esc(n.nguoi_dung_id)}"><i></i><div class="n"><h3>${esc(n.ho_ten)}</h3>
      <span class="mut">${[NV.tenNghe(n), n.ten_khoa_phong, n.so_dien_thoai].filter(Boolean).map(esc).join(' · ')}</span>
      <span class="mut">${vai.length ? esc(vai.join(', ')) : ''}${cb ? (vai.length ? ' · ' : '') + esc(cb) : ''}</span></div></div>`;
  }).join('') + (ds.length > toiDa ? `<div class="ds-trong">Còn ${ds.length - toiDa} người, gõ thêm để tìm.</div>` : '')
    : `<div class="ds-trong">${_loc === 'co_vai' && !_tim ? 'Chưa ai có vai. Chọn Tất cả để cấp vai.' : NV.locTheoNghe(_loc, _ns.coNghe) && !_tim ? 'Chưa có ai mang nghề Bác sĩ trong danh sách. Bấm Bỏ lọc nghề để xem tất cả.' : 'Không tìm thấy.'}</div>`;
  $$('[data-ns]').forEach(r => r.onclick = () => suaVai(_ns.ds.find(n => n.nguoi_dung_id === r.dataset.ns)));
}
async function suaVai(n) {
  if (!n) return;
  const cb = NV.canhBaoNhanSu(n);
  const r = await hop({ tieu: n.ho_ten, nut: 'Lưu',
    noiDung: `<p class="mut">${[NV.tenNghe(n), n.ten_khoa_phong, n.so_dien_thoai].filter(Boolean).map(esc).join(' · ')}</p>
      ${cb && cb !== 'Chưa có vai nào' ? `<div class="uk-alert">${esc(cb)}</div>` : ''}
      <p><b>Vai do Quản lý hành chính cấp:</b> ${n.vai_qlhc.length ? esc(n.vai_qlhc.map(NV.tenVaiQlhc).join(', ')) : 'không có'}</p>
      <p><b>Vai cấp trong app:</b></p>
      ${NV.VAI_NOI_BO.map(v => `<label class="chon"><input type="checkbox" name="vai" value="${v}" ${n.vai_xn.includes(v) ? 'checked' : ''}>${esc(nhan(VAI_TRO, v))}${v === 'bac_si' && NV.nhacNgheBacSi(n) ? ` <span class="mut">(${esc(NV.nhacNgheBacSi(n))})</span>` : ''}</label>`).join('')}
      ${n.lich_su.length ? `<details class="nk"><summary>Lịch sử cấp vai (${n.lich_su.length})</summary><ol>${n.lich_su.map(v => `<li>${esc(NV.dongLichSu(v))}</li>`).join('')}</ol></details>` : ''}
      ${n.da_vao_xn ? '' : '<p class="mut">Người này chưa đăng nhập app lần nào; vai có tác dụng từ lần đăng nhập đầu.</p>'}`,
    kiem: f => { try { NV.kiemVaiNoiBo(f.vai); return null; } catch (e) { return e.message; } } });
  if (!r) return;
  try { await NV.luuVaiNoiBo(n.nguoi_dung_id, r.vai); toast('Đã lưu vai'); A().moThe('quan_tri'); } catch (e) { toast(e.message); }
}
