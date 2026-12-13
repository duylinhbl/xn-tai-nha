// Lớp giao diện màn Quản trị: bảng giá dịch vụ (sửa giá, bật/tắt), lỗi app gần đây, tình trạng cấu hình.
import * as NV from './nghiep_vu.js';
import { $, $$, esc, toast, khung, dangTai, hop } from '../chung/khung.js';
import { gioVN, tien } from '../chung/ngay.js';
import { NHOM_DV, nhan } from '../chung/nhan.js';
import { app as A } from '../chung/ung_dung.js';

let _ds = [];
export async function veQuanTri() {
  const l = A().luot(); khung().innerHTML = dangTai();
  const [ds, loi, ch] = await Promise.all([NV.dsDichVu(), NV.dsLoi(), NV.cauHinh()]);
  if (l !== A().luot()) return;
  _ds = ds;
  khung().innerHTML = `<div class="card"><h3>Cấu hình</h3><dl class="dl2"><dt>Chế độ</dt><dd>${ch.cheDoThu ? '<span class="tag amb">Bản thử</span> có nút vào nhanh theo vai' : '<span class="tag grn">Dùng thật</span>'}</dd><dt>Gửi OTP</dt><dd>${esc(ch.kenhOtp)}</dd></dl></div>
    <div class="muc"><b>Bảng giá dịch vụ</b><button class="sec nho" id="them">Thêm</button></div>
    <div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã HIS</th><th>Tên</th><th>Nhóm</th><th>Đơn giá</th><th></th></tr></thead><tbody>
    ${ds.map(d => `<tr class="${d.hoat_dong ? '' : 'tat'}" data-dv="${d.id}"><td>${esc(d.ma_his)}</td><td>${esc(d.ten)}</td><td>${nhan(NHOM_DV, d.nhom)}</td><td class="n">${tien(d.don_gia)}</td><td>${d.hoat_dong ? '' : '<span class="tag">Tắt</span>'}</td></tr>`).join('')}</tbody></table></div>
    <p class="mut">Bấm một dòng để sửa. Đổi giá chỉ áp dụng cho lịch chốt sau đó; lịch đã chốt giữ giá cũ.</p>
    <div class="muc"><b>Lỗi app gần đây</b><span>${loi.length}</span></div>
    ${loi.length ? '<div class="ds">' + loi.map(x => `<div class="vr"><i></i><div class="n"><h3>${esc(x.thong_diep)}</h3><span class="mut">${esc(x.trang || '')} · ${gioVN(x.luc)}</span></div></div>`).join('') + '</div>' : '<div class="ds"><div class="ds-trong">Chưa có lỗi nào.</div></div>'}`;
  $('#them').onclick = () => suaDv(null);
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
