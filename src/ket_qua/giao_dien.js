// Lớp giao diện màn Kết quả (khách): xác nhận SĐT, chọn người, phiếu gần nhất, lần trước, các lần (lọc theo ngày), so sánh 2 lần, tải PDF.
import * as NV from './nghiep_vu.js';
import { $, $$, esc, toast, khung, baoLoi, dangTai, trong, choNut } from '../chung/khung.js';
import { ngayVN } from '../chung/ngay.js';
import { app as A } from '../chung/ung_dung.js';

const conMoi = l => l === A().luot();
// Mở màn con; lỗi máy chủ thì báo ngay trên màn, không để khung chờ quay mãi.
const mo = f => A().moMan(() => Promise.resolve(f()).catch(e => { A().baoLoi('ket_qua', e); if (khung()) khung().innerHTML = baoLoi(e); }));
const LOP_MUC = { cao: 'kq-cao', thap: 'kq-thap', bat_thuong: 'kq-cao' };

// ---- mở thẻ ----
export async function veKetQua() {
  const l = A().luot(); khung().innerHTML = dangTai();
  const ds = await NV.moDanhSach();
  if (!conMoi(l)) return;
  if (ds.canOtp) return veXacNhan(ds.sdt);
  if (!ds.nguoi.length) { khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b></div>${trong('Chưa có kết quả')}`; return; }
  if (ds.nguoi.length === 1) return veNguoi(ds.nguoi[0].ma_bn_his);
  khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b><span>${esc(ds.sdt)}</span></div>
    <div class="ds">${ds.nguoi.map(n => `<div class="vr" data-n="${esc(n.ma_bn_his)}"><i></i>
      <div class="n"><h3>${esc(NV.nhanNguoi(n))}</h3><span class="mut">${n.so_phieu} lần · gần nhất ${ngayVN(n.ngay_gan_nhat)}</span></div><div class="p"></div></div>`).join('')}</div>`;
  $$('[data-n]').forEach(r => r.onclick = () => mo(() => veNguoi(r.dataset.n)));
}

// ---- xác nhận SĐT bằng mã (phiên đăng nhập bằng ngày sinh) ----
function veXacNhan(sdt) {
  if (!sdt) { khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b></div>${trong('Tài khoản không có số điện thoại')}`; return; }
  khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b></div>
    <form id="fx" class="card form"><h3>Xác nhận số điện thoại</h3><p>Số <b>${esc(sdt)}</b></p>
      <div id="o-ma"></div><div id="loi"></div><button class="full" id="gui">Gửi mã</button></form>`;
  let daGui = false;
  $('#fx').onsubmit = ev => {
    ev.preventDefault();
    const ma = daGui ? $('#fx [name=ma]').value : '';
    choNut($('#gui'), async () => {
      try {
        if (!daGui) {
          const r = await NV.guiMa(sdt);
          daGui = true;
          $('#o-ma').innerHTML = `${r.maThu ? `<div class="uk-alert">Mã thử: <b>${esc(r.maThu)}</b></div>` : ''}
            <label>Mã xác nhận${r.kenh === 'zalo' ? ' (Zalo)' : ''}<input name="ma" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 số" required></label>`;
          $('#loi').innerHTML = '';
          setTimeout(() => { $('#gui').textContent = 'Xác nhận'; const o = $('#fx [name=ma]'); if (o) o.focus(); }, 0);
          return;
        }
        await NV.xacNhanMa(sdt, ma);
        await A().napLaiToi();
        veKetQua();
      } catch (e) { $('#loi').innerHTML = baoLoi(e); }
    });
  };
}

// ---- một phiếu ----
const oKetQua = c => `<b class="${LOP_MUC[c.muc] || ''}">${esc(c.ket_qua ?? '')}${c.muc ? ' ' + NV.KY_HIEU_MUC[c.muc] : ''}</b>`;
function bangPhieu(phieu) {
  return NV.nhomChiSo(phieu.chi_so).map(g => `<h4 class="kq-nhom">${esc(g.nhom)}</h4>
    <table class="kq-bang"><thead><tr><th>Xét nghiệm</th><th>Kết quả</th><th>Bình thường</th></tr></thead><tbody>
    ${g.ds.map(c => `<tr><td>${esc(c.ten_xn)}</td><td>${oKetQua(c)}${c.don_vi ? `<small>${esc(c.don_vi)}</small>` : ''}</td><td class="mut">${esc(c.chi_so_binh_thuong || '')}</td></tr>`).join('')}
    </tbody></table>`).join('');
}
async function veNguoi(maBnHis, phieuId = null) {
  const l = A().luot(); khung().innerHTML = dangTai();
  const r = await NV.moNguoi(maBnHis, phieuId ? [phieuId] : null);
  if (!conMoi(l)) return;
  const p = r.phieu[0], n = r.nguoi;
  if (!p) { khung().innerHTML = `<div class="muc"><b>${esc(NV.nhanNguoi(n))}</b></div>${trong('Chưa có kết quả')}`; return; }
  const truoc = NV.lanTruoc(r.phieuDs, p.id);
  khung().innerHTML = `<div class="muc"><b>${esc(n.ho_ten || '')}</b><span>${esc(String(n.nam_sinh || ''))}</span></div>
    <div class="card kq">
      <div class="kq-dau"><h3>Ngày ${ngayVN(p.ngay_ket_qua)}</h3><span class="tag">${r.phieuDs[0] && r.phieuDs[0].id === p.id ? 'Gần nhất' : 'Lần trước'}</span></div>
      ${p.noi_chi_dinh ? `<div class="dong"><span class="mut">Nơi chỉ định</span><span>${esc(p.noi_chi_dinh)}</span></div>` : ''}
      ${p.lay_mau_luc ? `<div class="dong"><span class="mut">Lấy mẫu</span><span>${esc(NV.gioDu(p.lay_mau_luc))}</span></div>` : ''}
      ${bangPhieu(p)}
    </div>
    <div class="kq-nut">
      <button class="sec" id="truoc" ${truoc ? '' : 'disabled'}>Lần trước</button>
      <button class="sec" id="ss" ${truoc ? '' : 'disabled'}>So sánh lần trước</button>
      <button class="sec" id="cac" ${r.phieuDs.length > 1 ? '' : 'disabled'}>Các lần (${r.phieuDs.length})</button>
    </div>
    <button class="full" id="pdf">Tải PDF</button>`;
  if (truoc) {
    $('#truoc').onclick = () => mo(() => veNguoi(maBnHis, truoc.id));
    $('#ss').onclick = () => mo(() => veSoSanh(maBnHis, [truoc.id, p.id]));
  }
  if (r.phieuDs.length > 1) $('#cac').onclick = () => mo(() => veCacLan(maBnHis, n, r.phieuDs));
  $('#pdf').onclick = () => choNut($('#pdf'), async () => {
    try { await taiPdf(n, p); } catch (e) { toast(e.message || 'Không tạo được PDF'); A().baoLoi('ket_qua_pdf', e); }
  });
}

// ---- các lần: lọc từ ngày đến ngày, chọn 2 lần để so sánh ----
function veCacLan(maBnHis, nguoi, phieuDs) {
  khung().innerHTML = `<div class="muc"><b>Các lần xét nghiệm</b><span>${esc(nguoi.ho_ten || '')}</span></div>
    <div class="hai kq-loc"><label>Từ ngày<input type="date" id="tu"></label><label>Đến ngày<input type="date" id="den"></label></div>
    <div id="loi"></div><div id="ds-lan"></div>
    <button class="full" id="ss" disabled>So sánh 2 lần đã chọn</button>`;
  const chon = new Set();
  const veDs = () => {
    let ds;
    try { ds = NV.locTheoNgay(phieuDs, $('#tu').value, $('#den').value); $('#loi').innerHTML = ''; }
    catch (e) { $('#loi').innerHTML = baoLoi(e); return; }
    $('#ds-lan').innerHTML = ds.length ? `<div class="ds">${ds.map(p => `<div class="vr" data-p="${p.id}"><i></i>
      <div class="n"><h3>${ngayVN(p.ngay_ket_qua)}</h3><span class="mut">${esc(p.noi_chi_dinh || '')}</span></div>
      <div class="p"><input type="checkbox" data-c="${p.id}" aria-label="Chọn ngày ${ngayVN(p.ngay_ket_qua)}" ${chon.has(p.id) ? 'checked' : ''}></div></div>`).join('')}</div>` : trong('Không có');
    $$('[data-p]').forEach(r => r.onclick = ev => { if (!ev.target.matches('input')) mo(() => veNguoi(maBnHis, r.dataset.p)); });
    $$('[data-c]').forEach(o => o.onchange = () => {
      if (o.checked) { if (chon.size >= 2) { o.checked = false; toast('Chọn tối đa 2 lần'); return; } chon.add(o.dataset.c); } else chon.delete(o.dataset.c);
      $('#ss').disabled = chon.size !== 2;
    });
  };
  $('#tu').onchange = veDs; $('#den').onchange = veDs;
  $('#ss').onclick = () => mo(() => veSoSanh(maBnHis, [...chon]));
  veDs();
}

// ---- so sánh 2 lần ----
async function veSoSanh(maBnHis, ids) {
  const l = A().luot(); khung().innerHTML = dangTai();
  const r = await NV.moNguoi(maBnHis, ids);
  if (!conMoi(l)) return;
  const s = NV.soSanh(r.phieu);
  const o = (v, xu = null) => (v ? `<b class="${LOP_MUC[v.muc] || ''}">${esc(v.ketQua ?? '')}${v.muc ? ' ' + NV.KY_HIEU_MUC[v.muc] : ''}</b>${xu ? `<small class="kq-xu">${NV.KY_HIEU_XU[xu]}</small>` : ''}` : '<span class="mut">-</span>');
  khung().innerHTML = `<div class="muc"><b>So sánh 2 lần</b><span>${esc(r.nguoi.ho_ten || '')}</span></div>
    <div class="card kq">${s.nhom.map(g => `<h4 class="kq-nhom">${esc(g.nhom)}</h4>
      <table class="kq-bang kq-ss"><thead><tr><th>Xét nghiệm</th><th>${ngayVN(s.cu.ngay_ket_qua)}</th><th>${ngayVN(s.moi.ngay_ket_qua)}</th></tr></thead><tbody>
      ${g.ds.map(d => `<tr><td>${esc(d.ten)}<small>${esc([d.donVi, d.chiSoBinhThuong].filter(Boolean).join(' · '))}</small></td><td>${o(d.cu)}</td><td>${o(d.moi, d.xu)}</td></tr>`).join('')}
      </tbody></table>`).join('')}</div>`;
}

// ---- PDF: tải thư viện và phông chữ khi bấm lần đầu (không tải sẵn khi mở app) ----
let _pdfSan = null;
function napThuVienPdf() {
  if (_pdfSan) return _pdfSan;
  const docPhong = ten => fetch(`vendor/${ten}`).then(x => { if (!x.ok) throw new Error('Không tải được phông chữ'); return x.arrayBuffer(); })
    .then(b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); });
  const napJs = new Promise((xong, hong) => {
    if (window.jspdf) return xong();
    const t = document.createElement('script'); t.src = 'vendor/jspdf.umd.min.js?v=' + window.XN_CAU_HINH.BAN;
    t.onload = () => xong(); t.onerror = () => hong(new Error('Không tải được bộ tạo PDF')); document.head.append(t);
  });
  _pdfSan = Promise.all([napJs, docPhong('be-vietnam-pro-400.ttf'), docPhong('be-vietnam-pro-700.ttf')]).catch(e => { _pdfSan = null; throw e; });
  return _pdfSan;
}
async function taiPdf(nguoi, phieu) {
  const [, thuong, dam] = await napThuVienPdf();
  const nd = NV.noiDungPdf(nguoi, phieu);
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  doc.addFileToVFS('bvp-400.ttf', thuong); doc.addFont('bvp-400.ttf', 'BVP', 'normal');
  doc.addFileToVFS('bvp-700.ttf', dam); doc.addFont('bvp-700.ttf', 'BVP', 'bold');
  const XANH = [31, 91, 40], DO = [154, 51, 36], DEN = [33, 33, 33], XAM = [100, 110, 105];
  const L = 15, R = 195, COT = [L, 92, 126, 150], RONG = [75, 32, 22, 45];
  let y = 16;
  const chu = (s, x, yy, { co = 10, dam: d = false, mau = DEN, canh = 'left', rong = 0 } = {}) => {
    doc.setFont('BVP', d ? 'bold' : 'normal'); doc.setFontSize(co); doc.setTextColor(...mau);
    const dong = rong ? doc.splitTextToSize(String(s), rong) : [String(s)];
    doc.text(dong, x, yy, { align: canh }); return dong.length;
  };
  const sangTrang = can => { if (y + can > 282) { doc.addPage(); y = 16; } };
  chu(nd.donVi, L, y, { co: 11, dam: true, mau: XANH }); y += 5;
  chu(nd.diaChi, L, y, { co: 8.5, mau: XAM }); y += 9;
  chu(nd.tieuDe, 105, y, { co: 15, dam: true, mau: XANH, canh: 'center' }); y += 9;
  for (let i = 0; i < nd.thongTin.length; i += 2) {
    [nd.thongTin[i], nd.thongTin[i + 1]].forEach((tt, j) => {
      if (!tt) return;
      const x = j ? 108 : L;
      chu(tt[0] + ':', x, y, { co: 9.5, mau: XAM }); chu(tt[1], x + 27, y, { co: 9.5, dam: tt[0] === 'Họ tên', rong: 58 });
    });
    y += 5.5;
  }
  y += 2;
  doc.setDrawColor(...XANH); doc.setLineWidth(0.4); doc.line(L, y, R, y); y += 5;
  nd.cot.forEach((c, i) => chu(c, COT[i], y, { co: 9, dam: true, mau: XANH })); y += 2;
  doc.setLineWidth(0.2); doc.line(L, y, R, y); y += 5;
  for (const g of nd.nhom) {
    sangTrang(12);
    chu(g.nhom, L, y, { co: 9.5, dam: true, mau: XANH }); y += 5;
    for (const d of g.dong) {
      const so = Math.max(...d.o.map((v, i) => doc.setFontSize(9.5).splitTextToSize(String(v), RONG[i] - 2).length));
      sangTrang(so * 4.4 + 1.5);
      d.o.forEach((v, i) => chu(v, COT[i], y, { co: 9.5, dam: i === 1, mau: i === 1 && d.la_bat_thuong ? DO : DEN, rong: RONG[i] - 2 }));
      y += so * 4.4 + 1.6;
    }
    y += 1.5;
  }
  sangTrang(14);
  doc.setDrawColor(...XANH); doc.line(L, y, R, y); y += 5;
  chu(nd.chanTrang, L, y, { co: 8.5, mau: XAM, rong: R - L });
  const ten = NV.tenTepPdf(nguoi, phieu);
  const tep = new File([doc.output('blob')], ten, { type: 'application/pdf' });
  const laIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (laIos && navigator.canShare && navigator.canShare({ files: [tep] })) {
    try { await navigator.share({ files: [tep], title: ten }); } catch (e) { if (e && e.name !== 'AbortError') throw e; }
    return;
  }
  const url = URL.createObjectURL(tep), a = document.createElement('a');
  a.href = url; a.download = ten; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast('Đã tải ' + ten);
}
