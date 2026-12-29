// Lớp giao diện của khung app: màn đăng nhập, đầu trang, thanh thẻ dưới đáy, điều hướng, thông báo.
// Đây là tệp vào của bản đóng gói app.js; chỉ tệp này được import giao diện các màn khác.
import * as NV from './nghiep_vu.js';
import { $, $$, esc, toast, khung, baoLoi, dangTai, trong, choNut, oNgaySinh, ganONgay } from '../chung/khung.js';
import { hinh } from '../chung/hinh.js';
import { gioVN } from '../chung/ngay.js';
import * as KHACH from '../khach/giao_dien.js';
import * as LICH from '../lich_dat/giao_dien.js';
import * as KE_TOAN from '../ke_toan/giao_dien.js';
import * as TU_VAN from '../tu_van/giao_dien.js';
import * as BAO_CAO from '../bao_cao/giao_dien.js';
import * as QUAN_TRI from '../quan_tri/giao_dien.js';
import * as KET_QUA from '../ket_qua/giao_dien.js';

const BAN = window.XN_CAU_HINH.BAN;
let _luot = 0, _the = null, _dem = 0, _ngan = [];   // _ngan: các màn con đang mở trong thẻ, theo bước lịch sử

// Mỗi thẻ → hàm vẽ màn của nó
const MAN = {
  lich_cua_toi: () => KHACH.veLichCuaToi(), dat_lich: () => KHACH.veDatLich(), ho_so: () => KHACH.veHoSo(), ket_qua: () => KET_QUA.veKetQua(),
  viec: () => LICH.veViec(), thu_tien: () => KE_TOAN.veThuTien(), tu_van: () => TU_VAN.veTuVan(),
  bao_cao: () => BAO_CAO.veBaoCao(), quan_tri: () => QUAN_TRI.veQuanTri(), thong_bao: () => veThongBao()
};

// ---- dịch vụ cho các màn (qua window.XNAPP, xem chung/ung_dung.js) ----
window.XNAPP = {
  luot: () => _luot,
  // Vẽ màn con và ghi một bước lịch sử, để phím Back quay về đúng màn trước (0.6.0: về màn con trước đó, không về thẳng đầu thẻ).
  moMan(f) { _luot++; _ngan.push(f); history.pushState({ the: _the, con: true, buoc: _ngan.length }, ''); window.scrollTo(0, 0); return f(); },
  quayLai() { history.back(); },
  moThe: ma => moThe(ma),
  moLich: id => window.XNAPP.moMan(() => LICH.veChiTiet(id)),
  moHoSoTuVan: id => window.XNAPP.moMan(() => TU_VAN.veHoSo(id)),
  datDem: n => { _dem = n; veNav(); },
  async napLaiToi() { await NV.napToi(); veDau(); veNav(); },
  baoLoi: (trang, e) => NV.ghiLoi(trang, e)
};
window.addEventListener('popstate', e => {
  _luot++; if (!_the) return;
  const buoc = e.state && e.state.the === _the && e.state.buoc;
  if (buoc && _ngan[buoc - 1]) { _ngan.length = buoc; veLai(_ngan[buoc - 1]); } else { _ngan = []; veMan(); }
});

// ---- dựng khung ----
function dungKhung() {
  $('#app').innerHTML = `<header><div class="hdr-top"><img class="lg" src="logo.png" alt=""><div class="ten" id="tieu"></div><small>v${esc(BAN)}</small></div></header>
    <main id="nd" tabindex="-1"></main><nav id="nav" aria-label="Các mục chính"></nav>`;
}
function veDau() {
  const ten = NV.tenHienThi();
  $('#tieu').innerHTML = `Xét nghiệm tại nhà<small>BVĐK Cao su Dầu Tiếng${ten ? ' · ' + esc(ten) : ''}</small>`;
}
function veNav() {
  const nav = $('#nav'); if (!nav) return;
  const ds = NV.dsThe();
  nav.className = ds.length > 4 ? 'gon' : '';
  nav.innerHTML = ds.map(t => `<button data-t="${t.ma}" class="${t.ma === _the ? 'on' : ''}" aria-current="${t.ma === _the ? 'page' : 'false'}">
    ${hinh(t.hinh)}<span>${esc(t.chu)}</span>${t.ma === 'thong_bao' && _dem ? `<b class="dem">${_dem}</b>` : ''}</button>`).join('');
  $$('#nav button').forEach(b => b.onclick = () => moThe(b.dataset.t));
}
function moThe(ma) {
  _the = ma; _luot++; _ngan = [];
  history.replaceState({ the: ma }, '');
  veNav(); window.scrollTo(0, 0); veMan();
}
function veMan() { const f = MAN[_the]; if (f) veLai(f); }
function veLai(f) { Promise.resolve(f()).catch(e => { NV.ghiLoi(_the, e); if (khung()) khung().innerHTML = baoLoi(e); }); }

// ---- màn đăng nhập ----
// kieu: 'moi' (khách đăng ký), 'lai' (khách đã đăng ký), 'nv' (nhân viên bệnh viện, tài khoản Quản lý hành chính)
const KHOA_KIEU = 'xn_kieu_dang_nhap';   // nhớ lần trước là nhân viên hay khách, để mở đúng ô
function veDangNhap(kieu = 'moi', thongDiep = '') {
  const laNv = kieu === 'nv';
  try { localStorage.setItem(KHOA_KIEU, laNv ? 'nv' : 'khach'); } catch (_) { /* trình duyệt chặn lưu thì thôi */ }
  $('#app').innerHTML = `<div class="dn">
    <div class="dn-dau"><img src="logo.png" alt="" width="64" height="64"><h1>Xét nghiệm tại nhà</h1><p>Bệnh viện Đa khoa Cao su Dầu Tiếng</p></div>
    ${thongDiep ? `<div class="uk-alert loi" role="alert">${esc(thongDiep)}</div>` : ''}
    <div class="dn-the card">
      ${laNv ? '<h2 class="dn-tieu">Đăng nhập nhân viên</h2>'
        : `<div class="uk-seg" role="tablist"><button class="${kieu === 'moi' ? 'uk-on' : ''}" data-k="moi">Mã xác nhận</button><button class="${kieu === 'lai' ? 'uk-on' : ''}" data-k="lai">Ngày sinh</button></div>`}
      <div id="dn-than"></div>
    </div>
    <p class="dn-doi">${laNv ? '<button class="lk" data-k="moi">Khách hàng đặt lịch xét nghiệm</button>' : '<button class="lk" data-k="nv">Nhân viên bệnh viện đăng nhập</button>'}</p>
    ${NV.cheDoThu() ? `<div class="dn-thu card"><b>Bản thử</b>
      <div class="chips">${NV.VAI_THU.map(([v, c]) => `<button class="chip" data-v="${v}">${esc(c)}</button>`).join('')}</div></div>` : ''}
    <p class="dn-chan mut">Phiên bản ${esc(BAN)}</p></div><div id="toast" role="status"></div>`;
  $$('[data-k]').forEach(b => b.onclick = () => veDangNhap(b.dataset.k));
  $$('[data-v]').forEach(b => b.onclick = () => choNut(b, async () => {
    try { await NV.vaoThu(b.dataset.v); vaoApp(); } catch (e) { toast(e.message); }
  }));
  if (laNv) veDangNhapNhanVien(); else if (kieu === 'moi') veBuocSdt(); else veDangNhapLai();
}
function veDangNhapNhanVien() {
  $('#dn-than').innerHTML = `<form id="f4"><label>Số điện thoại<input name="sdt" type="tel" inputmode="tel" autocomplete="username" placeholder="09xx xxx xxx" required></label>
    <label>Mật khẩu<input name="mk" type="password" autocomplete="current-password" required></label>
    <p class="mut">Tài khoản Quản lý hành chính</p>
    <div id="loi"></div><button class="full">Đăng nhập</button></form>`;
  $('#f4').onsubmit = ev => { ev.preventDefault();
    const sdt = ev.target.sdt.value, mk = ev.target.mk.value;
    choNut($('#f4 button'), async () => {
      try { await NV.dangNhapNhanVien(sdt, mk); vaoApp(true); }
      catch (e) { if ($('#f4')) { $('#f4').mk.value = ''; $('#loi').innerHTML = baoLoi(e); } }
    }); };
}
function veBuocSdt() {
  $('#dn-than').innerHTML = `<form id="f1"><label>Số điện thoại<input name="sdt" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xx xxx xxx" required></label>
    <p class="mut">Mã xác nhận gửi qua Zalo</p><div id="loi"></div><button class="full">Gửi mã</button></form>`;
  $('#f1').onsubmit = ev => { ev.preventDefault(); const nut = $('#f1 button');
    choNut(nut, async () => {
      try { const r = await NV.guiMa(ev.target.sdt.value); veBuocMa(r); } catch (e) { $('#loi').innerHTML = baoLoi(e); }
    }); };
}
function veBuocMa({ sdt, kenh, maThu }) {
  $('#dn-than').innerHTML = `<form id="f2"><p>Mã đã gửi ${kenh === 'zalo' ? 'qua Zalo' : ''} tới <b>${esc(sdt)}</b>.</p>
    ${maThu ? `<div class="uk-alert">Mã thử: <b>${esc(maThu)}</b></div>` : ''}
    <label>Mã xác nhận<input name="ma" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 số" required></label>
    <div id="loi"></div><button class="full">Xác nhận</button><button type="button" class="full sec" id="doiso">Đổi số điện thoại</button></form>`;
  $('#doiso').onclick = veBuocSdt;
  $('#f2').onsubmit = ev => { ev.preventDefault();
    choNut($('#f2 button'), async () => {
      try { await NV.xacNhanMa(sdt, ev.target.ma.value); vaoApp(); } catch (e) { $('#loi').innerHTML = baoLoi(e); }
    }); };
}
function veDangNhapLai() {
  $('#dn-than').innerHTML = `<form id="f3"><label>Số điện thoại hoặc mã lịch<input name="dd" autocomplete="username" required></label>
    ${oNgaySinh('ns')}
    <div id="loi"></div><button class="full">Đăng nhập</button></form>`;
  ganONgay($('#f3 [name=ns]'));
  $('#f3').onsubmit = ev => { ev.preventDefault();
    choNut($('#f3 button'), async () => {
      try { await NV.dangNhapLai(ev.target.dd.value, ev.target.ns.value); vaoApp(); } catch (e) { $('#loi').innerHTML = baoLoi(e); }
    }); };
}

// ---- thông báo ----
async function veThongBao() {
  const l = _luot; khung().innerHTML = dangTai();
  const { ds, chuaDoc } = await NV.moThongBao();
  if (l !== _luot) return;
  window.XNAPP.datDem(chuaDoc);
  khung().innerHTML = `<div class="muc"><b>Thông báo</b><span>${chuaDoc ? chuaDoc + ' chưa đọc' : ''}</span></div>`
    + (ds.length ? '<div class="ds">' + ds.map(t => `<div class="vr ${t.da_doc ? 'da_dong' : 'moi'}" data-tb="${t.id}" data-l="${t.lich_dat_id || ''}" data-tv="${t.tu_van_id || ''}">
      <i></i><div class="n"><h3>${esc(t.tieu_de)}</h3><span class="mut">${esc(t.noi_dung)}</span></div><div class="p"><span>${gioVN(t.tao_luc)}</span></div></div>`).join('') + '</div>'
      : trong('Chưa có thông báo'));
  $$('[data-tb]').forEach(r => r.onclick = async () => {
    if (r.classList.contains('moi')) { try { await NV.daDoc(r.dataset.tb); window.XNAPP.datDem(Math.max(0, _dem - 1)); } catch (_) { /* lần sau đọc lại */ } }
    if (r.dataset.tv) window.XNAPP.moHoSoTuVan(r.dataset.tv);
    else if (r.dataset.l) window.XNAPP.moLich(r.dataset.l); else r.className = 'vr da_dong';
  });
}

// ---- vào app sau đăng nhập ----
// vuaKiemVai: vừa đăng nhập nhân viên, máy chủ đã đối chiếu vai, không kiểm lại lần nữa.
function vaoApp(vuaKiemVai = false) {
  dungKhung(); veDau();
  const dauTrang = document.createElement('div'); dauTrang.id = 'toast'; dauTrang.setAttribute('role', 'status');
  if (!$('#toast')) document.body.append(dauTrang);
  _the = NV.theDau(); _ngan = []; veNav(); veMan();
  // Nút đăng xuất trên đầu trang
  $('.hdr-top').insertAdjacentHTML('beforeend', `<button class="thoat" id="thoat" aria-label="Đăng xuất">${hinh('thoat')}</button>`);
  $('#thoat').onclick = async () => {
    if (!confirm('Đăng xuất khỏi app?')) return;
    const laNv = NV.laNhanVien(); await NV.thoat(); _the = null; veDangNhap(laNv ? 'nv' : 'lai');
  };
  NV.moThongBao().then(r => window.XNAPP.datDem(r.chuaDoc)).catch(() => {});
  // Nhân viên lấy từ Quản lý hành chính: kiểm lại vai mỗi lần mở app (chạy nền, không chặn màn hình).
  if (!vuaKiemVai) NV.kiemLaiNhanVien().then(r => {
    if (!r.conQuyen) { _the = null; veDangNhap('nv', r.thongDiep); }
    else if (r.doiVai) { veDau(); _the = NV.theDau(); veNav(); veMan(); }
  }).catch(() => {});
}

// ---- mở app ----
window.addEventListener('error', e => NV.ghiLoi('window', e.error || e.message));
window.addEventListener('unhandledrejection', e => NV.ghiLoi('promise', e.reason));
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const { daDangNhap } = await NV.khoiDong(window.XN_CAU_HINH);
    let kieuCu = null; try { kieuCu = localStorage.getItem(KHOA_KIEU); } catch (_) { /* không đọc được thì mở ô khách */ }
    if (daDangNhap) vaoApp(); else veDangNhap(kieuCu === 'nv' ? 'nv' : 'moi');
  } catch (e) { $('#app').innerHTML = baoLoi(e); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
});
