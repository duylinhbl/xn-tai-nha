// Lớp giao diện màn Báo cáo tháng: tổng hợp chia phí lấy mẫu tại nhà theo người, chi tiết từng lịch, khoá kỳ.
import * as NV from './nghiep_vu.js';
import { $, $$, esc, toast, khung, dangTai, trong, hop, choNut } from '../chung/khung.js';
import { thangVN, gioVN, tien } from '../chung/ngay.js';
import { VAI_BAO_CAO, nhan } from '../chung/nhan.js';
import { app as A } from '../chung/ung_dung.js';

let _thang = null;
export async function veBaoCao() {
  _thang = _thang || NV.thangMacDinh();
  const l = A().luot();
  khung().innerHTML = `<div class="thang"><button class="sec nho" id="tr" aria-label="Tháng trước">‹</button><b>Tháng ${thangVN(_thang)}</b><button class="sec nho" id="sa" aria-label="Tháng sau">›</button></div><div id="bc">${dangTai()}</div>`;
  $('#tr').onclick = () => { _thang = NV.doiThang(_thang, -1); veBaoCao(); };
  $('#sa').onclick = () => { _thang = NV.doiThang(_thang, 1); veBaoCao(); };
  const bc = await NV.moBaoCao(_thang);
  if (l !== A().luot()) return;
  const t = NV.tongTheoVai(bc.tong_hop);
  $('#bc').innerHTML = `${bc.da_khoa ? `<div class="uk-alert">Kỳ đã khoá lúc ${gioVN(bc.khoa_luc)}. Số liệu không đổi nữa.</div>` : '<p class="mut">Tính theo lịch giao mẫu về lab trong tháng. Chưa khoá thì số liệu còn đổi.</p>'}
    ${NV.xemTatCa() ? `<div class="kpi"><div><b>${tien(t.thuc_hien)}</b><span>NGƯỜI LẤY MẪU</span></div><div><b>${tien(t.bac_si)}</b><span>BÁC SĨ</span></div><div><b>${tien(t.benh_vien)}</b><span>BỆNH VIỆN</span></div></div>` : ''}
    <div class="muc"><b>Tổng hợp theo người</b></div>
    ${bc.tong_hop.length ? `<div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Người</th><th>Vai</th><th>Số lịch</th><th>Số tiền</th></tr></thead><tbody>
      ${bc.tong_hop.map(x => `<tr><td>${esc(x.ho_ten || 'Bệnh viện')}</td><td>${nhan(VAI_BAO_CAO, x.vai)}</td><td class="n">${x.so_lich}</td><td class="n">${tien(x.so_tien)}</td></tr>`).join('')}</tbody></table></div>` : trong('Chưa có số liệu tháng này')}
    ${bc.chi_tiet.length ? `<details class="card"><summary>Chi tiết từng lịch (${bc.chi_tiet.length} dòng)</summary><div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã lịch</th><th>Tiền XN</th><th>Phí tại nhà</th><th>Người</th><th>Vai</th><th>Được hưởng</th></tr></thead><tbody>
      ${bc.chi_tiet.map(x => `<tr><td>${esc(x.ma_lich)}</td><td class="n">${tien(x.tien_xet_nghiem)}</td><td class="n">${tien(x.tien_phu_thu)}</td><td>${esc(x.ho_ten || 'Bệnh viện')}</td><td>${nhan(VAI_BAO_CAO, x.vai)}</td><td class="n">${tien(x.so_tien)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
    ${NV.khoaDuoc(bc, _thang) ? '<button class="full" id="khoa">Khoá kỳ báo cáo tháng này</button>' : ''}`;
  if ($('#khoa')) $('#khoa').onclick = async () => {
    if (!(await hop({ tieu: 'Khoá kỳ tháng ' + thangVN(_thang) + '?', noiDung: '<p>Khoá rồi thì số liệu chia tiền tháng này giữ nguyên, không tính lại nữa.</p>', nut: 'Khoá kỳ' }))) return;
    try { await choNut($('#khoa'), () => NV.khoa(_thang)); toast('Đã khoá kỳ'); veBaoCao(); } catch (e) { toast(e.message); }
  };
}
