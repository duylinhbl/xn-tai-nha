// Lớp giao diện màn Kết quả (khách): chọn người, phiếu gần nhất, lần trước, các lần (lọc theo ngày), so sánh 2 lần, tải PDF.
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
  if (!ds.sdt) { khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b></div>${trong('Tài khoản không có số điện thoại')}`; return; }
  if (!ds.nguoi.length) { khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b></div>${trong('Chưa có kết quả')}`; return; }
  if (ds.nguoi.length === 1) return veNguoi(ds.nguoi[0].ma_bn_his);
  khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b><span>${esc(ds.sdt)}</span></div>
    <div class="ds">${ds.nguoi.map(n => `<div class="vr" data-n="${esc(n.ma_bn_his)}"><i></i>
      <div class="n"><h3>${esc(NV.nhanNguoi(n))}</h3><span class="mut">${n.so_phieu} lần · gần nhất ${ngayVN(n.ngay_gan_nhat)}</span></div><div class="p"></div></div>`).join('')}</div>`;
  $$('[data-n]').forEach(r => r.onclick = () => mo(() => veNguoi(r.dataset.n)));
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
    try { await taiPdf({ ...n, ma_bn_his: n.ma_bn_his || maBnHis }, p); } catch (e) { toast(e.message || 'Không tạo được PDF'); A().baoLoi('ket_qua_pdf', e); }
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

// ---- PDF: tải thư viện, phông chữ, logo khi bấm lần đầu (không tải sẵn khi mở app) ----
let _pdfSan = null;
function napThuVienPdf() {
  if (_pdfSan) return _pdfSan;
  const docTep = ten => fetch(`vendor/${ten}?v=${window.XN_CAU_HINH.BAN}`).then(x => { if (!x.ok) throw new Error('Không tải được tệp in'); return x.arrayBuffer(); })
    .then(b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); });
  const napJs = new Promise((xong, hong) => {
    if (window.jspdf) return xong();
    const t = document.createElement('script'); t.src = 'vendor/jspdf.umd.min.js?v=' + window.XN_CAU_HINH.BAN;
    t.onload = () => xong(); t.onerror = () => hong(new Error('Không tải được bộ tạo PDF')); document.head.append(t);
  });
  _pdfSan = Promise.all([napJs, docTep('liberation-serif-regular.ttf'), docTep('liberation-serif-bold.ttf'), docTep('liberation-serif-italic.ttf'), docTep('logo-phieu.jpg')])
    .catch(e => { _pdfSan = null; throw e; });
  return _pdfSan;
}
// Vẽ phiếu theo mẫu phiếu bệnh viện (A4, phông Times): logo và tên đơn vị bên trái, mã vạch số phiếu bên phải, bảng kẻ ô.
async function taiPdf(nguoi, phieu) {
  const [, thuong, dam, nghieng, logo] = await napThuVienPdf();
  const nd = NV.noiDungPdf(nguoi, phieu);
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  [['ls-r.ttf', thuong, 'normal'], ['ls-b.ttf', dam, 'bold'], ['ls-i.ttf', nghieng, 'italic']].forEach(([t, d, k]) => { doc.addFileToVFS(t, d); doc.addFont(t, 'LS', k); });
  const XANH = [31, 91, 40], NEN = [232, 243, 234], DO = [176, 32, 32], DEN = [20, 20, 20], XAM = [90, 90, 90], KE = [150, 150, 150];
  const L = 15, R = 195, DAY = 280;
  const COT = [L, 97, 127, 152], RONG = [82, 30, 25, 43];          // tên XN | kết quả | đơn vị | chỉ số bình thường
  const anh = 'data:image/jpeg;base64,' + logo;
  const chu = (s, x, yy, { co = 11, kieu = 'normal', mau = DEN, canh = 'left', rong = 0 } = {}) => {
    doc.setFont('LS', kieu); doc.setFontSize(co); doc.setTextColor(...mau);
    const dong = rong ? doc.splitTextToSize(String(s), rong) : [String(s)];
    doc.text(dong, x, yy, { align: canh }); return dong.length;
  };
  const nenMo = () => {                                              // logo mờ giữa trang
    doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.06 }));
    doc.addImage(anh, 'JPEG', 105 - 32, 118, 64, 152);
    doc.setFont('LS', 'bold'); doc.setFontSize(26); doc.setTextColor(...XANH);   // chữ mờ chạy xiên
    const goc = 30, w = doc.getTextWidth(nd.chuChim), rad = goc * Math.PI / 180, cx = 105, cy = 90;   // nằm trên logo, không đè
    doc.text(nd.chuChim, cx - w / 2 * Math.cos(rad), cy + w / 2 * Math.sin(rad), { angle: goc });
    doc.restoreGraphicsState();
  };
  let y;
  const dauBang = () => {
    doc.setFillColor(...NEN); doc.setDrawColor(...KE); doc.setLineWidth(0.2);
    doc.rect(L, y, R - L, 8, 'FD');
    nd.cot.forEach((c, i) => chu(c, COT[i] + (i ? RONG[i] / 2 : 2), y + 5.4, { co: 10, kieu: 'bold', mau: XANH, canh: i ? 'center' : 'left' }));
    [1, 2, 3].forEach(i => doc.line(COT[i], y, COT[i], y + 8));
    y += 8;
  };
  const trangMoi = () => { doc.addPage(); nenMo(); y = 15; dauBang(); };
  // đầu phiếu
  nenMo();
  doc.addImage(anh, 'JPEG', L, 10, 9.3, 22);
  chu(nd.dauTrai[0], L + 13, 15, { co: 11 });
  chu(nd.dauTrai[1], L + 13, 21, { co: 13, kieu: 'bold', mau: XANH });
  chu(nd.diaChi[0], L + 13, 26.5, { co: 9.5, kieu: 'italic', mau: XAM });
  chu(nd.diaChi[1], L + 13, 31, { co: 9.5, kieu: 'italic', mau: XAM });
  const vach = NV.maVach128(nd.maVach);
  if (vach.length) {
    const w = 0.27, rongVach = vach.reduce((t, v) => t + v, 0) * w; let x = R - rongVach;
    doc.setFillColor(...DEN);
    vach.forEach((v, i) => { if (i % 2 === 0) doc.rect(x, 11, v * w, 11, 'F'); x += v * w; });
    chu(nd.maVach, R - rongVach / 2, 26, { co: 10, canh: 'center' });
  }
  y = 44;
  chu(nd.tieuDe, 105, y, { co: 17, kieu: 'bold', mau: XANH, canh: 'center' }); y += 10;
  for (let i = 0; i < nd.thongTin.length; i += 2) {
    [nd.thongTin[i], nd.thongTin[i + 1]].forEach((tt, j) => {
      if (!tt) return;
      const x = j ? 125 : L;
      chu(tt[0] + ':', x, y, { co: 11 });
      chu(tt[1], x + (j ? 22 : 27), y, { co: 11, kieu: 'bold', rong: j ? 48 : 80 });
    });
    y += 6.5;
  }
  y += 3;
  dauBang();
  // bảng chỉ số
  doc.setDrawColor(...KE); doc.setLineWidth(0.2);
  for (const g of nd.nhom) {
    if (y + 15 > DAY) trangMoi();
    doc.rect(L, y, R - L, 7); chu(g.nhom.toUpperCase(), L + 2, y + 4.9, { co: 10.5, kieu: 'bold', mau: XANH }); y += 7;
    for (const d of g.dong) {
      doc.setFont('LS', 'normal'); doc.setFontSize(11);
      const so = Math.max(...d.o.map((v, i) => doc.splitTextToSize(String(v), RONG[i] - 4).length));
      const cao = so * 4.6 + 2.6;
      if (y + cao > DAY) trangMoi();
      doc.rect(L, y, R - L, cao); [1, 2, 3].forEach(i => doc.line(COT[i], y, COT[i], y + cao));
      d.o.forEach((v, i) => chu(v, i ? COT[i] + RONG[i] / 2 : COT[i] + 2, y + 4.8, {
        co: 11, kieu: i === 1 && d.la_bat_thuong ? 'bold' : 'normal', mau: i === 1 && d.la_bat_thuong ? DO : DEN, canh: i ? 'center' : 'left', rong: RONG[i] - 4 }));
      y += cao;
    }
  }
  // giờ và người duyệt
  if (y + 42 > DAY) { doc.addPage(); nenMo(); y = 15; }
  y += 8;
  nd.thoiGian.forEach((t, i) => { chu(t[0] + ':', L, y + i * 6.5, { co: 11 }); chu(t[1], L + 38, y + i * 6.5, { co: 11, kieu: 'italic' }); });
  const xk = 160;
  if (nd.ky.ngay) chu(nd.ky.ngay, xk, y, { co: 11, kieu: 'italic', canh: 'center' });
  chu(nd.ky.chucDanh, xk, y + 6.5, { co: 11, kieu: 'bold', canh: 'center' });
  if (nd.ky.ten) chu(nd.ky.ten, xk, y + 28, { co: 11, kieu: 'bold', canh: 'center' });
  // chân trang mỗi trang
  const tong = doc.getNumberOfPages();
  for (let t = 1; t <= tong; t++) {
    doc.setPage(t); doc.setDrawColor(...KE); doc.line(L, 287, R, 287);
    chu(nd.chanTrang, L, 291.5, { co: 8.5, kieu: 'italic', mau: XAM });
    chu(`${t}/${tong}`, R, 291.5, { co: 8.5, mau: XAM, canh: 'right' });
  }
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
