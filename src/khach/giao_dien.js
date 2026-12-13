// Lớp giao diện màn Khách: hồ sơ (lần đầu và sửa), đặt lịch (câu hỏi sức khỏe + dịch vụ muốn làm), lịch của tôi.
import * as NV from './nghiep_vu.js';
import { $, $$, esc, toast, khung, baoLoi, dangTai, trong, choNut } from '../chung/khung.js';
import { ngayVN, tien } from '../chung/ngay.js';
import { NHOM_DV, GIOI_TINH, nhan } from '../chung/nhan.js';
import { dongLich } from '../chung/the_lich.js';
import { app as A } from '../chung/ung_dung.js';

const conMoi = l => l === A().luot();

// ---- lịch của tôi ----
export async function veLichCuaToi() {
  const l = A().luot(); khung().innerHTML = dangTai();
  const { dang, xong } = await NV.lichCuaToi();
  if (!conMoi(l)) return;
  const ten = (NV.hoSo() || {}).ho_ten || '';
  khung().innerHTML = `<div class="hero"><b>Chào ${esc(ten.split(' ').pop())}</b><div class="so">${dang.length ? `Đang có <b>${dang.length}</b> lịch xét nghiệm` : 'Chưa có lịch nào đang làm'}</div></div>
    <button class="full" id="dat">Đặt lịch lấy mẫu tại nhà</button>
    <div class="muc"><b>Đang làm</b></div>${dang.length ? '<div class="ds">' + dang.map(x => dongLich(x, { hienKhach: false })).join('') + '</div>' : trong('Chưa có lịch', 'Bấm Đặt lịch để bệnh viện đến lấy mẫu tại nhà.')}
    ${xong.length ? '<div class="muc"><b>Đã xong / đã hủy</b></div><div class="ds">' + xong.map(x => dongLich(x, { hienKhach: false })).join('') + '</div>' : ''}`;
  $('#dat').onclick = () => A().moThe('dat_lich');
  $$('[data-lich]').forEach(r => r.onclick = () => A().moLich(r.dataset.lich));
}

// ---- hồ sơ ----
export async function veHoSo() {
  const l = A().luot(); khung().innerHTML = dangTai();
  const dm = await NV.danhMuc();
  if (!conMoi(l)) return;
  const h = NV.hoSo() || {}, laMoi = !NV.hoSo();
  khung().innerHTML = `<div class="muc"><b>${laMoi ? 'Khai báo hồ sơ' : 'Hồ sơ của tôi'}</b><span>${esc(h.so_dien_thoai || '')}</span></div>
    ${laMoi ? '<p class="mut">Khai một lần, lần sau đặt lịch không phải nhập lại.</p>' : ''}
    <form id="fh" class="card form">
      <label>Họ và tên<input name="ho_ten" autocomplete="name" value="${esc(h.ho_ten || '')}" required></label>
      <label>Ngày sinh<input name="ngay_sinh" inputmode="numeric" placeholder="ngày/tháng/năm" value="${esc(ngayVN(h.ngay_sinh))}" required></label>
      <fieldset><legend>Giới tính</legend>${Object.entries(GIOI_TINH).map(([v, c]) => `<label class="chon"><input type="radio" name="gioi_tinh" value="${v}" ${h.gioi_tinh === v ? 'checked' : ''}>${c}</label>`).join('')}</fieldset>
      <label>Số CCCD<input name="so_cccd" inputmode="numeric" maxlength="12" value="${esc(h.so_cccd || '')}" required></label>
      <label>Địa chỉ<textarea name="dia_chi" rows="2" autocomplete="street-address" required>${esc(h.dia_chi || '')}</textarea></label>
      <details class="dieu-khoan"${laMoi ? ' open' : ''}><summary>Điều khoản xử lý dữ liệu (bản ${esc(dm.dieu_khoan.phien_ban)})</summary><p>${esc(dm.dieu_khoan.noi_dung)}</p></details>
      <label class="chon"><input type="checkbox" name="dong_y" value="1" ${laMoi ? '' : 'checked'}>Tôi đã đọc và đồng ý</label>
      <div id="loi"></div><button class="full">${laMoi ? 'Lưu và tiếp tục' : 'Lưu hồ sơ'}</button></form>`;
  $('#fh').onsubmit = ev => {
    ev.preventDefault();
    const f = docForm(ev.target);
    choNut($('#fh button'), async () => {
      try {
        await NV.luuHoSo(NV.kiemHoSo(f, dm.dieu_khoan.id));
        await A().napLaiToi(); toast('Đã lưu hồ sơ');
        A().moThe(laMoi ? 'dat_lich' : 'lich_cua_toi');
      } catch (e) { $('#loi').innerHTML = baoLoi(e); }
    });
  };
}

// ---- đặt lịch ----
export async function veDatLich() {
  if (!NV.hoSo()) return A().moThe('ho_so');
  const l = A().luot(); khung().innerHTML = dangTai();
  const dm = await NV.danhMuc();
  if (!conMoi(l)) return;
  const h = NV.hoSo(), { tu, den } = NV.khoangNgayHen();
  const cauHoi = c => {
    const ten = 'ch_' + c.id, bb = c.la_bat_buoc ? ' <span class="bb">*</span>' : '';
    let o = '';
    if (c.kieu === 'co_khong') o = ['co', 'khong'].map(v => `<label class="chon"><input type="radio" name="${ten}" value="${v}">${v === 'co' ? 'Có' : 'Không'}</label>`).join('');
    else if (c.kieu === 'chon_mot') o = c.lua_chon.map(v => `<label class="chon"><input type="radio" name="${ten}" value="${esc(v)}">${esc(v)}</label>`).join('');
    else if (c.kieu === 'chon_nhieu') o = c.lua_chon.map(v => `<label class="chon"><input type="checkbox" name="${ten}" value="${esc(v)}">${esc(v)}</label>`).join('');
    else o = `<textarea name="${ten}" rows="2"></textarea>`;
    return `<fieldset class="cau"><legend>${c.thu_tu}. ${esc(c.noi_dung)}${bb}</legend>${o}</fieldset>`;
  };
  khung().innerHTML = `<div class="muc"><b>Đặt lịch lấy mẫu tại nhà</b></div>
    <form id="fd" class="form">
      <div class="card"><h3>1. Thời gian và nơi lấy mẫu</h3>
        <label>Địa chỉ lấy mẫu<textarea name="dia_chi_lay_mau" rows="2" required>${esc(h.dia_chi || '')}</textarea></label>
        <div class="hai"><label>Ngày hẹn<input type="date" name="ngay_hen" min="${tu}" max="${den}" required></label>
        <fieldset><legend>Buổi</legend><label class="chon"><input type="radio" name="buoi_hen" value="sang" checked>Sáng</label><label class="chon"><input type="radio" name="buoi_hen" value="chieu">Chiều</label></fieldset></div></div>
      <div class="card"><h3>2. Câu hỏi sức khỏe</h3><p class="mut">Chỉ nhân viên được giao lịch này mới xem được, mỗi lần xem đều ghi lại.</p>${dm.cau_hoi.map(cauHoi).join('')}</div>
      <div class="card"><h3>3. Xét nghiệm muốn làm <span class="mut">(không bắt buộc)</span></h3>
        <p class="mut">Nhân viên sẽ gọi tư vấn. Danh sách chốt cuối cùng do người lấy mẫu cùng anh/chị xác nhận tại nhà.</p>
        ${NV.nhomDichVu(dm.dich_vu).map(g => `<details class="nhom"><summary>${nhan(NHOM_DV, g.nhom)} (${g.ds.length})</summary>${g.ds.map(d => `<label class="chon dv"><input type="checkbox" name="dich_vu" value="${d.id}"><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></label>`).join('')}</details>`).join('')}
        <div class="tam-tinh">Tạm tính tiền xét nghiệm: <b id="tt">0 đ</b><span class="mut"> (chưa gồm phí lấy mẫu tại nhà)</span></div></div>
      <div class="card"><label>Ghi chú cho bệnh viện<textarea name="ghi_chu" rows="2" placeholder="Ví dụ: gọi trước 30 phút, nhà hẻm 12"></textarea></label></div>
      <div id="loi"></div><button class="full">Gửi đăng ký</button></form>`;
  const capNhatTien = () => { $('#tt').textContent = tien(NV.tamTinh($$('[name=dich_vu]:checked').map(x => +x.value), dm.dich_vu)); };
  $$('[name=dich_vu]').forEach(o => o.onchange = capNhatTien);
  $('#fd').onsubmit = ev => {
    ev.preventDefault();
    choNut($('#fd button.full'), async () => {
      try {
        const r = await NV.dangKyLich(NV.kiemDatLich(docForm(ev.target), dm));
        toast('Đã gửi đăng ký ' + r.ma_lich);
        A().moThe('lich_cua_toi');
      } catch (e) { $('#loi').innerHTML = baoLoi(e); $('#loi').scrollIntoView({ block: 'center' }); }
    });
  };
}

// Đọc form thành đối tượng: ô chọn nhiều → mảng, ô một lựa chọn → giá trị
function docForm(f) {
  const d = {};
  [...f.elements].forEach(o => {
    if (!o.name) return;
    if (o.type === 'checkbox') { d[o.name] = d[o.name] || []; if (o.checked) d[o.name].push(o.value); }
    else if (o.type === 'radio') { if (o.checked) d[o.name] = o.value; }
    else d[o.name] = o.value;
  });
  return d;
}
