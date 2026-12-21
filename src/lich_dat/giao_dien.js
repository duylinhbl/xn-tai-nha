// Lớp giao diện màn Lịch đặt: danh sách việc theo vai, chi tiết một lịch với các nút bước, hộp thoại từng bước, khung ký.
import * as NV from './nghiep_vu.js';
import { $, $$, esc, toast, khung, baoLoi, dangTai, trong, hop, choNut } from '../chung/khung.js';
import { ngayVN, gioVN, tien, tuoi } from '../chung/ngay.js';
import { TRANG_THAI, BUOI, GIOI_TINH, NHOM_DV, HINH_THUC, TRANG_THAI_TIEN, HANH_DONG, PHAN_HOI, HINH_THUC_TU_VAN, nhan } from '../chung/nhan.js';
import { dongLich } from '../chung/the_lich.js';
import { hinh } from '../chung/hinh.js';
import { app as A } from '../chung/ung_dung.js';

const conMoi = l => l === A().luot();
let _loai = null;

// ---- danh sách việc ----
export async function veViec() {
  const ds = NV.dsLoai();
  if (!ds.length) { khung().innerHTML = trong('Không có danh sách việc', 'Tài khoản này chưa được giao vai trò xử lý lịch.'); return; }
  if (!ds.some(x => x.loai === _loai)) _loai = ds[0].loai;
  const l = A().luot();
  khung().innerHTML = (ds.length > 1 ? `<div class="uk-seg" role="tablist">${ds.map(x => `<button data-loai="${x.loai}" class="${x.loai === _loai ? 'uk-on' : ''}">${esc(x.chu)}</button>`).join('')}</div>` : '')
    + '<div id="dsv">' + dangTai() + '</div>';
  $$('[data-loai]').forEach(b => b.onclick = () => { _loai = b.dataset.loai; A().moThe('viec'); });
  const lich = await NV.moDs(_loai);
  if (!conMoi(l)) return;
  const chu = ds.find(x => x.loai === _loai).chu;
  $('#dsv').innerHTML = `<div class="muc"><b>${esc(chu)}</b><span>${lich.length} lịch</span></div>`
    + (lich.length ? '<div class="ds">' + lich.map(x => dongLich(x)).join('') + '</div>' : '<div class="ds"><div class="ds-trong">Không còn lịch nào ở mục này.</div></div>');
  $$('[data-lich]').forEach(r => r.onclick = () => A().moLich(r.dataset.lich));
}

// ---- chi tiết ----
export async function veChiTiet(id) {
  const l = A().luot(); khung().innerHTML = dangTai();
  let ct;
  try { ct = await NV.moChiTiet(id); } catch (e) { ct = { loi: e }; }
  if (!conMoi(l)) return;
  if (!ct || ct.loi) {
    khung().innerHTML = `<button class="sec lui" id="lui">${hinh('lui')} Quay lại</button>${baoLoi(ct ? ct.loi : 'Không tìm thấy lịch này hoặc anh/chị không được xem')}`;
    $('#lui').onclick = () => A().quayLai(); return;
  }
  const buoc = NV.buocDuocLam(ct), nv = NV.laNhanVien(), td = NV.tienDo(ct), dv = NV.dichVuTheoGiaiDoan(ct), k = ct.khach || {}, kc = ct.khach_ct || {};
  const NUT = {
    xac_nhan: ['Xác nhận lịch', 'chinh'], phan_viec: [ct.trang_thai === 'da_phan_viec' ? 'Đổi người lấy mẫu' : 'Phân việc', 'chinh'],
    nhan_viec: ['Nhận việc', 'chinh'], chot_dv: [NV.coDvChot(ct) ? 'Sửa dịch vụ chốt' : 'Chốt dịch vụ', NV.coDvChot(ct) ? 'phu' : 'chinh'],
    ky_tren_may_nv: ['Khách ký trên máy tôi', 'chinh'], khach_xac_nhan: ['Xác nhận dịch vụ và số tiền', 'chinh'],
    thu_tien: ['Thu tiền', 'chinh'], mo_khoa_dv: ['Mở khoá danh sách dịch vụ', 'phu'], lay_mau: ['Đã lấy mẫu', 'chinh'],
    giao_mau: ['Đã giao mẫu về lab', 'chinh'], nhan_mau: ['Nhận mẫu, nhập mã BN', 'chinh'], tu_van: ['Nhờ bác sĩ tư vấn', 'phu'],
    phan_hoi: ['Đánh giá cuộc tư vấn', 'chinh'], huy_goi_them: ['Hủy gọi thêm bác sĩ', 'phu'], huy: ['Hủy lịch', 'nguy']
  };
  const dongDv = ds => ds.length ? '<ul class="dv-ds">' + ds.map(d => `<li><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></li>`).join('') + '</ul>' : '<p class="mut">Chưa có.</p>';
  const tenGd = { khach_chon: 'Khách chọn khi đăng ký', du_kien: 'Dự kiến (chăm sóc ghi khi gọi)', chot: 'Đã chốt tại nhà' + (ct.la_khoa_dich_vu ? ' · đã khoá' : '') };
  khung().innerHTML = `<button class="sec lui" id="lui">${hinh('lui')} Quay lại</button>
    <div class="card ct-dau"><div class="ct-ma"><h2>${esc(ct.ma_lich)}</h2><span class="tag ${td.huy ? 'red' : ct.trang_thai === 'da_nhan_mau' ? 'grn' : ''}">${esc(nhan(TRANG_THAI, ct.trang_thai))}</span></div>
      <div class="uk-steps" aria-label="Tiến độ ${td.xong}/${td.tong}">${Array.from({ length: td.tong }, (_, i) => `<i class="${i < td.xong ? 'uk-on' : ''}"></i>`).join('')}</div>
      <dl class="dl2"><dt>Hẹn</dt><dd>${ngayVN(ct.ngay_hen)} · buổi ${nhan(BUOI, ct.buoi_hen).toLowerCase()}</dd>
      <dt>Địa chỉ</dt><dd>${esc(ct.dia_chi_lay_mau)}</dd>
      ${ct.nguoi_lay_mau ? `<dt>Người lấy mẫu</dt><dd>${esc(ct.nguoi_lay_mau)}</dd>` : ''}
      ${ct.ma_bn_his ? `<dt>Mã BN HIS</dt><dd><b>${esc(ct.ma_bn_his)}</b></dd>` : ''}</dl></div>
    ${buoc.length ? `<div class="nut-buoc">${buoc.map(b => `<button data-b="${b}" class="${NUT[b][1] === 'phu' ? 'sec' : NUT[b][1] === 'nguy' ? 'dng' : ''}">${esc(NUT[b][0])}</button>`).join('')}</div>` : ''}
    ${nv ? `<div class="card"><h3>Khách hàng</h3><dl class="dl2"><dt>Họ tên</dt><dd>${esc(k.ho_ten)}</dd>
      <dt>Điện thoại</dt><dd><a href="tel:${esc(k.so_dien_thoai)}">${esc(k.so_dien_thoai)}</a></dd>
      <dt>Ngày sinh</dt><dd>${ngayVN(k.ngay_sinh)} (${tuoi(k.ngay_sinh)} tuổi) · ${nhan(GIOI_TINH, k.gioi_tinh)}</dd>
      ${kc.so_cccd ? `<dt>CCCD</dt><dd>${esc(kc.so_cccd)}</dd>` : ''}${kc.dia_chi ? `<dt>Địa chỉ hồ sơ</dt><dd>${esc(kc.dia_chi)}</dd>` : ''}</dl>
      ${NV.xemSucKhoeDuoc(ct) ? `<button class="sec nho" id="sk">${hinh('khoa')} Xem câu trả lời sức khỏe</button><div id="skd"></div>` : ''}</div>`
      : `<div class="card"><button class="sec nho" id="sk">Xem lại câu trả lời sức khỏe của tôi</button><div id="skd"></div></div>`}
    ${ct.ghi_chu_khach || ct.ghi_chu_cham_soc ? `<div class="card"><h3>Ghi chú</h3>${ct.ghi_chu_khach ? `<p><span class="mut">Khách:</span> ${esc(ct.ghi_chu_khach)}</p>` : ''}${ct.ghi_chu_cham_soc ? `<p><span class="mut">Chăm sóc:</span> ${esc(ct.ghi_chu_cham_soc)}</p>` : ''}</div>` : ''}
    <div class="card"><h3>Dịch vụ xét nghiệm</h3>
      ${['chot', 'du_kien', 'khach_chon'].filter(g => dv[g].length || g === dv.hienTai).map(g => `<div class="gd ${g === dv.hienTai ? '' : 'cu'}"><div class="gd-ten">${tenGd[g]}</div>${dongDv(dv[g])}</div>`).join('')}
      ${Number(ct.tien_xet_nghiem) ? `<dl class="tien"><dt>Tiền xét nghiệm</dt><dd>${tien(ct.tien_xet_nghiem)}</dd><dt>Phí lấy mẫu tại nhà</dt><dd>${tien(ct.tien_phu_thu)}</dd><dt>Tổng cộng</dt><dd><b>${tien(ct.tong_tien)}</b></dd></dl>` : ''}</div>
    ${ct.thanh_toan.length ? `<div class="card"><h3>Thanh toán</h3>${ct.thanh_toan.map(t => `<div class="dong"><span>${nhan(HINH_THUC, t.hinh_thuc)} · ${gioVN(t.thu_luc)}</span><b>${tien(t.so_tien)}</b><span class="tag ${t.trang_thai === 'da_xac_nhan' ? 'grn' : 'amb'}">${nhan(TRANG_THAI_TIEN, t.trang_thai)}</span></div>`).join('')}</div>` : ''}
    ${ct.trang_thai === 'da_chot_dv' && ct.la_cua_toi ? veKhungQr(ct) : ''}
    ${ct.la_cua_toi && NV.khoanGoiThemCho(ct) ? veKhungQrGoiThem(ct, NV.khoanGoiThemCho(ct)) : ''}
    ${ct.tu_van.length ? `<div class="card"><h3>Tư vấn</h3>${ct.tu_van.map(v => veDongTuVan(v)).join('')}</div>` : ''}
    <div class="card"><h3>Kết quả</h3>${ct.ket_qua.length ? ct.ket_qua.map(p => `<div class="dong"><span>Phiếu ngày ${ngayVN(p.ngay_ket_qua)}</span></div>`).join('') : '<p class="mut">Có kết quả, app sẽ báo và hiện ở đây. Phần đọc kết quả từ LIS đang làm riêng.</p>'}</div>
    ${nv ? `<details class="card nk"><summary>Nhật ký (${ct.nhat_ky.length})</summary><ol>${ct.nhat_ky.map(g => `<li><b>${esc(nhan(HANH_DONG, g.hanh_dong))}</b> · ${esc(g.nguoi)} · ${gioVN(g.luc)}${g.ghi_chu ? `<div class="mut">${esc(g.ghi_chu)}</div>` : ''}</li>`).join('')}</ol></details>` : ''}`;
  $('#lui').onclick = () => A().quayLai();
  $$('[data-chuyen]').forEach(n => n.onclick = async () => {
    const bacSi = await chonBacSi('Chuyển ca tư vấn ' + ct.ma_lich, 'Bác sĩ được chọn nhận thông báo và gọi lại cho khách.', false);
    if (bacSi === null) return;
    try { await choNut(n, () => NV.chuyenTuVan(n.dataset.chuyen, bacSi)); toast('Đã chuyển ca'); veChiTiet(id); } catch (e) { toast(e.message); }
  });
  if ($('#sk')) $('#sk').onclick = () => choNut($('#sk'), async () => {
    try {
      const ds = await NV.xemSucKhoe(id);
      $('#skd').innerHTML = `<dl class="sk">${ds.map(c => `<dt>${c.thu_tu}. ${esc(c.noi_dung)}</dt><dd>${esc(NV.docTraLoi(c.tra_loi)) || '<span class="mut">Không trả lời</span>'}</dd>`).join('')}</dl>`
        + (nv ? '<p class="mut">Lần xem này đã được ghi lại.</p>' : '');
      $('#sk').remove();
    } catch (e) { $('#skd').innerHTML = baoLoi(e); }
  });
  $$('[data-b]').forEach(n => n.onclick = () => lamBuoc(n.dataset.b, ct, n));
}

// Khung thanh toán cho khách: QR động sẽ nối khi có tài khoản ngân hàng bệnh viện; bản thử hiện số tiền + nội dung chuyển khoản.
function veKhungQr(ct) {
  return `<div class="card qr"><h3>Thanh toán ${tien(ct.tong_tien)}</h3>
    <div class="qr-o" aria-label="Chỗ hiện mã QR">QR</div>
    <dl class="dl2"><dt>Số tiền</dt><dd><b>${tien(ct.tong_tien)}</b></dd><dt>Nội dung</dt><dd><b>${esc(NV.noiDungChuyenKhoan(ct))}</b></dd></dl>
    <p class="mut">Bản thử chưa có tài khoản ngân hàng của bệnh viện nên chưa hiện mã QR thật. Anh/chị cũng có thể trả tiền mặt cho nhân viên lấy mẫu.</p></div>`;
}

// Khung chuyển khoản tiền gọi thêm bác sĩ (Kế toán xác nhận xong app mới chuyển cho bác sĩ)
function veKhungQrGoiThem(ct, kt) {
  return `<div class="card qr"><h3>Chuyển khoản gọi thêm bác sĩ ${tien(kt.so_tien)}</h3>
    <div class="qr-o" aria-label="Chỗ hiện mã QR">QR</div>
    <dl class="dl2"><dt>Số tiền</dt><dd><b>${tien(kt.so_tien)}</b></dd><dt>Nội dung</dt><dd><b>${esc(NV.noiDungChuyenKhoan(ct))} BS</b></dd></dl>
    <p class="mut">Kế toán bệnh viện xác nhận tiền về xong, app chuyển yêu cầu cho bác sĩ và bác sĩ gọi lại cho anh/chị. Bản thử chưa có mã QR thật.</p></div>`;
}
// Một dòng tư vấn: lần đầu hay gọi thêm, bác sĩ, cách liên hệ, trạng thái; gọi không được thì hiện giờ các lần bác sĩ gọi
function veDongTuVan(v) {
  const kln = v.lan_khong_lien_lac || [];
  return `<div class="dong"><span>${v.la_goi_them ? 'Gọi thêm' : 'Lần đầu'} · ${esc(v.bac_si || 'Bác sĩ nào cũng được')} · ${esc(nhan(HINH_THUC_TU_VAN, v.hinh_thuc))}</span>
    <span>${esc(NV.trangThaiTuVan(v))}${v.goi_luc ? ' ' + gioVN(v.goi_luc) : ''}</span>${v.phan_hoi ? `<span class="tag">${nhan(PHAN_HOI, v.phan_hoi)}</span>` : ''}${Number(v.tien_goi_them) ? `<b>${tien(v.tien_goi_them)}</b>` : ''}${NV.chuyenTuVanDuoc(v) ? `<button class="sec nho" data-chuyen="${v.id}">Chuyển bác sĩ</button>` : ''}</div>
    ${v.trang_thai === 'khong_lien_lac' ? `<p class="mut">Bác sĩ đã gọi ${kln.length} lần lúc ${kln.map(gioVN).join(', ')} nhưng không liên lạc được.</p>` : ''}
    ${v.cau_hoi ? `<p class="mut">Câu hỏi của anh/chị: ${esc(v.cau_hoi)}</p>` : ''}`;
}

const chonDichVu = (dm, chon) => {
  const g = {}; dm.forEach(d => (g[d.nhom] = g[d.nhom] || []).push(d));
  return ['thuong_quy', 'tam_soat', 'cao_cap'].filter(n => g[n]).map(n => `<details class="nhom" open><summary>${nhan(NHOM_DV, n)}</summary>
    ${g[n].map(d => `<label class="chon dv"><input type="checkbox" name="dv" value="${d.id}" ${chon.includes(d.id) ? 'checked' : ''}><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></label>`).join('')}</details>`).join('')
    + '<div class="tam-tinh">Tiền xét nghiệm: <b class="tt">0 đ</b></div>';
};
const ganTamTinh = (h, dm) => {
  const cap = () => { const ids = [...h.querySelectorAll('[name=dv]:checked')].map(x => +x.value); h.querySelector('.tt').textContent = tien(NV.tongDonGia(dm.filter(d => ids.includes(d.id)))); };
  h.querySelectorAll('[name=dv]').forEach(o => o.onchange = cap); cap();
};

// ---- từng bước ----
async function lamBuoc(b, ct, nut) {
  const id = ct.id, xong = m => { toast(m); A().moLich(id); };
  try {
    if (b === 'xac_nhan' || b === 'chot_dv') {
      const dm = await NV.danhMucDichVu(), dv = NV.dichVuTheoGiaiDoan(ct);
      const nguon = b === 'chot_dv' ? (dv.chot.length ? dv.chot : dv.du_kien.length ? dv.du_kien : dv.khach_chon) : dv.khach_chon;
      const r = await hop({
        tieu: b === 'xac_nhan' ? 'Xác nhận lịch sau khi gọi khách' : 'Chốt dịch vụ tại nhà khách',
        noiDung: (b === 'xac_nhan' ? '<p class="mut">Đánh dấu các xét nghiệm dự kiến sau khi tư vấn qua điện thoại.</p>' : '<p class="mut">Chọn đúng các xét nghiệm khách đồng ý làm. Sau đó mời khách xác nhận.</p>')
          + chonDichVu(dm, nguon.map(d => d.dich_vu_id)) + (b === 'xac_nhan' ? '<label>Ghi chú<textarea name="ghi_chu" rows="2"></textarea></label>' : ''),
        nut: b === 'xac_nhan' ? 'Xác nhận' : 'Chốt danh sách', kiem: d => !d.dv.length && 'Chọn ít nhất một dịch vụ', sauKhiVe: h => ganTamTinh(h, dm)
      });
      if (!r) return;
      if (b === 'xac_nhan') { await choNut(nut, () => NV.xacNhan(id, r.dv, r.ghi_chu)); xong('Đã xác nhận, đã báo tổ trưởng'); }
      else { const t = await choNut(nut, () => NV.chotDichVu(id, r.dv)); xong('Tổng ' + tien(t.tong_tien) + '. Mời khách xác nhận.'); }
    } else if (b === 'phan_viec') {
      const ds = await NV.dsNguoiLayMau();
      const r = await hop({ tieu: 'Giao lịch ' + ct.ma_lich, nut: 'Giao việc',
        noiDung: ds.map(n => `<label class="chon"><input type="radio" name="nguoi" value="${n.id}">${esc(n.ho_ten)} <span class="mut">· ${n.so_viec_mo} việc đang mở</span></label>`).join(''),
        kiem: d => !d.nguoi && 'Chọn người lấy mẫu' });
      if (!r) return;
      await choNut(nut, () => NV.phanViec(id, r.nguoi)); xong('Đã giao việc');
    } else if (b === 'ky_tren_may_nv') {
      const dv = NV.dichVuTheoGiaiDoan(ct);
      let ky = null;
      const r = await hop({ tieu: 'Khách xác nhận dịch vụ', nut: 'Khách đã ký',
        noiDung: `<ul class="dv-ds">${dv.chot.map(d => `<li><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></li>`).join('')}</ul>
          <dl class="tien"><dt>Tiền xét nghiệm</dt><dd>${tien(ct.tien_xet_nghiem)}</dd><dt>Phí lấy mẫu tại nhà</dt><dd>${tien(ct.tien_phu_thu)}</dd><dt>Tổng cộng</dt><dd><b>${tien(ct.tong_tien)}</b></dd></dl>
          <p>Tôi đồng ý làm các xét nghiệm trên với số tiền trên.</p><canvas class="ky" width="600" height="220" aria-label="Khung ký tên"></canvas><button type="button" class="sec nho" id="kyxoa">Ký lại</button>`,
        sauKhiVe: h => { ky = khungKy(h.querySelector('canvas')); h.querySelector('#kyxoa').onclick = () => ky.xoa(); },
        kiem: () => ky.trong() && 'Mời khách ký vào khung' });
      if (!r) return;
      const anh = await ky.anh();
      await choNut(nut, () => NV.khachKyTrenMayNv(id, anh)); xong('Đã khoá danh sách dịch vụ');
    } else if (b === 'khach_xac_nhan') {
      const dv = NV.dichVuTheoGiaiDoan(ct);
      const r = await hop({ tieu: 'Xác nhận dịch vụ', nut: 'Tôi đồng ý',
        noiDung: `<ul class="dv-ds">${dv.chot.map(d => `<li><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></li>`).join('')}</ul>
          <dl class="tien"><dt>Tiền xét nghiệm</dt><dd>${tien(ct.tien_xet_nghiem)}</dd><dt>Phí lấy mẫu tại nhà</dt><dd>${tien(ct.tien_phu_thu)}</dd><dt>Tổng cộng</dt><dd><b>${tien(ct.tong_tien)}</b></dd></dl>` });
      if (!r) return;
      await choNut(nut, () => NV.khachXacNhanTrenMay(id)); xong('Đã xác nhận');
    } else if (b === 'thu_tien') {
      const r = await hop({ tieu: 'Thu ' + tien(ct.tong_tien), nut: 'Đã nhận tiền',
        noiDung: `<fieldset><legend>Hình thức</legend><label class="chon"><input type="radio" name="ht" value="qr" checked>Chuyển khoản QR</label><label class="chon"><input type="radio" name="ht" value="tien_mat">Tiền mặt</label></fieldset>
          ${veKhungQr(ct)}<p class="mut">Kế toán sẽ đối chiếu và xác nhận khoản này.</p>`,
        kiem: d => !d.ht && 'Chọn hình thức' });
      if (!r) return;
      await choNut(nut, () => NV.thuTien(id, r.ht)); xong('Đã ghi thu tiền, đã báo kế toán');
    } else if (b === 'mo_khoa_dv' || b === 'huy') {
      const r = await hop({ tieu: b === 'huy' ? 'Hủy lịch ' + ct.ma_lich : 'Mở khoá danh sách dịch vụ', nut: b === 'huy' ? 'Hủy lịch' : 'Mở khoá', nguy: b === 'huy',
        noiDung: '<label>Lý do<textarea name="ly_do" rows="2" required></textarea></label>', kiem: d => d.ly_do.trim().length < 3 && 'Ghi lý do' });
      if (!r) return;
      await choNut(nut, () => (b === 'huy' ? NV.huy(id, r.ly_do) : NV.moKhoaDichVu(id, r.ly_do))); xong(b === 'huy' ? 'Đã hủy lịch' : 'Đã mở khoá');
    } else if (b === 'nhan_mau') {
      const r = await hop({ tieu: 'Nhận mẫu ' + ct.ma_lich, nut: 'Lưu',
        noiDung: '<p class="mut">Đối chiếu mẫu, nhập vào HIS, rồi gõ mã bệnh nhân HIS vào đây.</p><label>Mã BN trên HIS<input name="ma" autocapitalize="characters" required></label>' });
      if (!r) return;
      await choNut(nut, () => NV.nhanMau(id, r.ma)); xong('Đã nhận mẫu');
    } else if (b === 'tu_van') {
      const f = await hopNhoTuVan();
      if (!f) return;
      let kq = await choNut(nut, () => NV.nhoTuVan(id, f));
      if (kq.can_dong_y) {
        const r = await hop({ tieu: 'Gọi thêm bác sĩ khác', nut: 'Đồng ý trả thêm',
          noiDung: `<p>Lần tư vấn đầu đã gồm trong phí. Gọi thêm một bác sĩ khác, anh/chị trả thêm <b>${tien(kq.tien_goi_them)}</b>. Anh/chị chuyển khoản xong, bệnh viện xác nhận rồi bác sĩ mới gọi lại.</p>` });
        if (!r) return;
        kq = await choNut(nut, () => NV.nhoTuVan(id, f, true));
      }
      xong(kq.cho_thanh_toan ? 'Đã ghi. Anh/chị chuyển khoản theo khung bên dưới, bệnh viện xác nhận xong bác sĩ sẽ gọi lại'
        : kq.trong_gio ? 'Đã gửi. Bác sĩ sẽ gọi lại cho anh/chị' : 'Đã gửi. Bác sĩ sẽ gọi lại trong giờ hành chính (' + kq.gio_hanh_chinh + ')');
    } else if (b === 'huy_goi_them') {
      if (!(await hop({ tieu: 'Hủy gọi thêm bác sĩ?', nut: 'Hủy yêu cầu', nguy: true, noiDung: '<p class="mut">Chỉ hủy được khi anh/chị chưa chuyển khoản.</p>' }))) return;
      await choNut(nut, () => NV.huyGoiThem(ct)); xong('Đã hủy yêu cầu gọi thêm');
    } else if (b === 'phan_hoi') {
      const v = ct.tu_van.find(x => NV.duocDanhGia(x));
      const r = await hop({ tieu: 'Anh/chị thấy cuộc tư vấn thế nào?', nut: 'Gửi',
        noiDung: '<label class="chon"><input type="radio" name="kq" value="hai_long">Hài lòng</label><label class="chon"><input type="radio" name="kq" value="chua_hai_long">Chưa hài lòng</label>',
        kiem: d => !d.kq && 'Chọn một ý' });
      if (!r) return;
      await choNut(nut, () => NV.phanHoi(v.id, r.kq)); xong('Cảm ơn anh/chị');
    } else {
      const chu = { nhan_viec: 'Nhận lịch này?', lay_mau: 'Đã lấy mẫu xong?', giao_mau: 'Đã giao mẫu cho lab?' }[b];
      if (!(await hop({ tieu: chu, nut: 'Đúng vậy' }))) return;
      await choNut(nut, () => ({ nhan_viec: NV.nhanViec, lay_mau: NV.layMau, giao_mau: NV.giaoMau })[b](id));
      xong({ nhan_viec: 'Đã nhận việc, đã báo khách', lay_mau: 'Đã ghi lấy mẫu', giao_mau: 'Đã báo lab nhận mẫu' }[b]);
    }
  } catch (e) { toast(e.message || String(e)); }
}

// Khách nhờ tư vấn: chọn bác sĩ (hoặc bác sĩ nào cũng được), cách liên hệ, câu hỏi. Trả dữ liệu form hoặc null nếu bấm Hủy.
async function hopNhoTuVan() {
  const [ds, gio] = await Promise.all([NV.dsBacSi(), NV.gioHanhChinh()]);
  return hop({ tieu: 'Nhờ bác sĩ tư vấn', nut: 'Gửi',
    kiem: f => { try { NV.kiemNhoTuVan(f); return null; } catch (e) { return e.message; } },
    noiDung: `<p class="mut">Bác sĩ gọi lại cho anh/chị theo số điện thoại đã đăng ký, trong giờ hành chính (${esc(gio.mo_ta)}).${gio.trong_gio ? '' : ' Bây giờ đã ngoài giờ, bác sĩ sẽ gọi trong giờ làm việc kế tiếp.'}</p>
      <fieldset><legend>Bác sĩ</legend><label class="chon"><input type="radio" name="bs" value="${NV.BAC_SI_NAO_CUNG_DUOC}" checked>Bác sĩ nào cũng được</label>
      ${ds.map(x => `<label class="chon"><input type="radio" name="bs" value="${esc(x.id)}">${esc(x.ho_ten)}</label>`).join('')}</fieldset>
      <fieldset><legend>Bác sĩ liên hệ bằng</legend>${Object.entries(HINH_THUC_TU_VAN).map(([v, c], i) => `<label class="chon"><input type="radio" name="hinh_thuc" value="${v}" ${i ? '' : 'checked'}>${esc(c)}</label>`).join('')}</fieldset>
      <label>Câu hỏi cho bác sĩ (không bắt buộc)<textarea name="cau_hoi" rows="3" maxlength="${NV.CAU_HOI_TOI_DA}" placeholder="Ví dụ: chỉ số đường huyết của tôi có cần khám thêm không?"></textarea></label>` });
}

// Tổ trưởng chọn bác sĩ để chuyển ca: trả id, '' (trả về ca chung), hoặc null nếu bấm Hủy
async function chonBacSi(tieu, ghiChu, laKhach) {
  const ds = await NV.dsBacSi();
  const r = await hop({ tieu, nut: laKhach ? 'Gửi' : 'Chuyển', kiem: d => d.bs === null && 'Chọn một ý',
    noiDung: `<p class="mut">${esc(ghiChu)}</p>
      <label class="chon"><input type="radio" name="bs" value="${NV.BAC_SI_NAO_CUNG_DUOC}" ${laKhach ? 'checked' : ''}>${laKhach ? 'Bác sĩ nào cũng được' : 'Trả về ca chung (bác sĩ nào cũng nhận được)'}</label>
      ${ds.map(b => `<label class="chon"><input type="radio" name="bs" value="${esc(b.id)}">${esc(b.ho_ten)}</label>`).join('')}
      ${ds.length ? '' : '<p class="mut">Hiện chưa có bác sĩ nào nhận tư vấn trên app.</p>'}` });
  return r ? r.bs : null;
}

// Khung ký tay trên canvas (chuột, bút, ngón tay)
function khungKy(cv) {
  const c = cv.getContext('2d'); let ve = false, coNet = false;
  c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = '#12261F';
  const diem = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.onpointerdown = e => { ve = true; cv.setPointerCapture(e.pointerId); c.beginPath(); c.moveTo(...diem(e)); };
  cv.onpointermove = e => { if (!ve) return; c.lineTo(...diem(e)); c.stroke(); coNet = true; };
  cv.onpointerup = cv.onpointercancel = () => { ve = false; };
  return {
    xoa: () => { c.clearRect(0, 0, cv.width, cv.height); coNet = false; },
    trong: () => !coNet,
    anh: () => new Promise(x => cv.toBlob(x, 'image/png'))
  };
}
