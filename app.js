// TỰ SINH từ src/ bằng tools/thu_gon.sh — ĐỪNG SỬA TỆP NÀY, sửa trong src/
(() => {
  // src/chung/may_chu.js
  var _sb = null;
  var ketNoi = (cfg) => {
    _sb = globalThis.supabase.createClient(cfg.URL, cfg.KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "xn_phien" } });
    return _sb;
  };
  var mayChu = () => _sb;
  var lay = (r) => {
    if (r && r.error) {
      const e = new Error(r.error.message || String(r.error));
      e.ma = r.error.code;
      throw e;
    }
    return r ? r.data : null;
  };
  var goiHam = async (ten, thamSo = {}) => lay(await mayChu().rpc(ten, thamSo));
  async function goiDichVu(ten, than) {
    const r = await mayChu().functions.invoke(ten, { body: than });
    if (r.error) {
      let tb = r.error.message;
      try {
        const j = await r.error.context.json();
        if (j && j.loi) tb = j.loi;
      } catch (_) {
      }
      throw new Error(tb);
    }
    return r.data;
  }

  // src/khung/du_lieu.js
  var moKetNoi = (cfg) => {
    ketNoi(cfg);
  };
  var layPhien = async () => lay(await mayChu().auth.getSession()).session;
  var datPhien = async (p) => lay(await mayChu().auth.setSession(p));
  var dangXuat = async () => {
    await mayChu().auth.signOut();
  };
  var moToi = () => goiHam("toi_mo");
  async function docCauHinh() {
    const ds4 = lay(await mayChu().from("cau_hinh_he_thong").select("khoa, gia_tri"));
    return Object.fromEntries((ds4 || []).map((x) => [x.khoa, x.gia_tri]));
  }
  var guiOtp = (soDienThoai) => goiDichVu("otp-gui", { so_dien_thoai: soDienThoai });
  var xacNhanOtp = (soDienThoai, ma) => goiDichVu("otp-xac-nhan", { so_dien_thoai: soDienThoai, ma });
  var dangNhapKhach = (dinhDanh, ngaySinh) => goiDichVu("dang-nhap-khach", { dinh_danh: dinhDanh, ngay_sinh: ngaySinh });
  var dangNhapThu = (vaiTro) => goiDichVu("dang-nhap-thu", { vai_tro: vaiTro });
  var dsThongBao = () => goiHam("thong_bao_ds");
  var docThongBao = (id) => goiHam("thong_bao_doc", { p_id: id });
  async function ghiLoi(loi) {
    try {
      await mayChu().from("loi_app").insert(loi);
    } catch (_) {
    }
  }

  // src/chung/phien.js
  var _toi = null;
  var datToi = (t) => {
    _toi = t;
  };
  var toi = () => _toi || { id: null, vai_tro: [], nhan_vien: null, khach_hang: null };
  var coVaiTro = (...vt) => toi().vai_tro.some((v) => vt.includes(v));

  // src/chung/ngay.js
  var VN = "Asia/Ho_Chi_Minh";
  var hai = (n) => String(n).padStart(2, "0");
  var homNay = (luc = /* @__PURE__ */ new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: VN }).format(luc);
  function dauThang(iso = homNay(), lech = 0) {
    const [y, m] = iso.split("-").map(Number), t = new Date(Date.UTC(y, m - 1 + lech, 1));
    return `${t.getUTCFullYear()}-${hai(t.getUTCMonth() + 1)}-01`;
  }
  var congNgay = (iso, n) => {
    const t = /* @__PURE__ */ new Date(iso + "T00:00:00Z");
    t.setUTCDate(t.getUTCDate() + n);
    return t.toISOString().slice(0, 10);
  };
  var ngayVN = (iso) => {
    if (!iso) return "";
    const [y, m, d] = String(iso).slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  };
  var ngayNgan = (iso) => ngayVN(iso).slice(0, 5);
  var thangVN = (iso) => {
    const [y, m] = String(iso).split("-");
    return `${m}/${y}`;
  };
  function gioVN(ts) {
    if (!ts) return "";
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: VN, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
    return `${p.hour}:${p.minute} ${p.day}/${p.month}`;
  }
  function docNgayVN(s) {
    const m = String(s || "").trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (!m) return null;
    const d = +m[1], mo3 = +m[2], y = +m[3], t = new Date(Date.UTC(y, mo3 - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo3 - 1 || t.getUTCDate() !== d) return null;
    return `${y}-${hai(mo3)}-${hai(d)}`;
  }
  var tuoi = (ngaySinh, nay = homNay()) => {
    if (!ngaySinh) return null;
    const [y, m, d] = ngaySinh.split("-").map(Number), [Y, M, D] = nay.split("-").map(Number);
    return Y - y - (M < m || M === m && D < d ? 1 : 0);
  };
  var tien = (n) => Math.round(Number(n) || 0).toLocaleString("vi-VN") + " đ";

  // src/chung/nhan.js
  var TRANG_THAI = {
    cho_goi: "Chờ gọi xác nhận",
    da_xac_nhan: "Đã xác nhận, chờ phân việc",
    da_phan_viec: "Đã phân việc, chờ nhận",
    da_nhan_viec: "Đã nhận việc",
    da_chot_dv: "Đã chốt dịch vụ, chờ thu tiền",
    da_thu_tien: "Đã thu tiền, chờ lấy mẫu",
    da_lay_mau: "Đã lấy mẫu",
    da_giao_mau: "Mẫu đang về lab",
    da_nhan_mau: "Lab đã nhận mẫu",
    huy: "Đã hủy"
  };
  var THU_TU_BUOC = ["cho_goi", "da_xac_nhan", "da_phan_viec", "da_nhan_viec", "da_chot_dv", "da_thu_tien", "da_lay_mau", "da_giao_mau", "da_nhan_mau"];
  var BUOI = { sang: "Sáng", chieu: "Chiều" };
  var GIOI_TINH = { nam: "Nam", nu: "Nữ" };
  var NHOM_DV = { thuong_quy: "Thường quy", tam_soat: "Tầm soát", cao_cap: "Chuyên sâu" };
  var HINH_THUC = { qr: "Chuyển khoản QR", tien_mat: "Tiền mặt" };
  var TRANG_THAI_TIEN = { cho_xac_nhan: "Chờ kế toán xác nhận", da_xac_nhan: "Kế toán đã xác nhận", huy: "Đã hủy" };
  var VAI_XEM_BAO_CAO = ["to_truong", "ke_toan", "quan_tri", "lay_mau", "bac_si"];
  var VAI_BAO_CAO = { thuc_hien: "Người lấy mẫu", bac_si: "Bác sĩ tư vấn", benh_vien: "Bệnh viện giữ lại" };
  var HANH_DONG = {
    dang_ky: "Khách đăng ký",
    xac_nhan: "Chăm sóc xác nhận",
    phan_viec: "Phân việc",
    nhan_viec: "Nhận việc",
    chot_dv: "Khách xác nhận dịch vụ",
    mo_khoa_dv: "Mở khoá dịch vụ",
    thu_tien: "Thu tiền",
    xac_nhan_tien: "Kế toán xác nhận tiền",
    lay_mau: "Lấy mẫu",
    giao_mau: "Giao mẫu về lab",
    nhan_mau: "Lab nhận mẫu",
    huy: "Hủy lịch",
    sua: "Sửa"
  };
  var PHAN_HOI = { hai_long: "Hài lòng", chua_hai_long: "Chưa hài lòng" };
  var nhan = (bang, ma) => bang && bang[ma] || ma || "";

  // src/khung/nghiep_vu.js
  function chuanSdt(s) {
    let d = String(s || "").replace(/[\s.()-]/g, "");
    if (d.startsWith("+84")) d = "0" + d.slice(3);
    else if (d.startsWith("84") && d.length === 11) d = "0" + d.slice(2);
    return /^0[35789]\d{8}$/.test(d) ? d : null;
  }
  var _cauHinh = {};
  var cheDoThu = () => _cauHinh.che_do_thu === "1";
  async function khoiDong(cfg) {
    moKetNoi(cfg);
    try {
      _cauHinh = await docCauHinh();
    } catch (_) {
      _cauHinh = {};
    }
    const p = await layPhien();
    if (!p) return { daDangNhap: false };
    await napToi();
    return { daDangNhap: true };
  }
  async function napToi() {
    const t = await moToi();
    datToi(t);
    return t;
  }
  async function guiMa(sdtNhap) {
    const sdt = chuanSdt(sdtNhap);
    if (!sdt) throw new Error("Số điện thoại chưa đúng (10 số, bắt đầu bằng 03, 05, 07, 08, 09)");
    const r = await guiOtp(sdt);
    return { sdt, kenh: r.kenh, maThu: r.ma_thu || null };
  }
  async function xacNhanMa(sdt, ma) {
    if (!/^\d{6}$/.test(String(ma || "").trim())) throw new Error("Mã gồm 6 chữ số");
    const r = await xacNhanOtp(sdt, String(ma).trim());
    await datPhien(r.phien);
    return napToi();
  }
  async function dangNhapLai(dinhDanh, ngaySinhVN) {
    const d = String(dinhDanh || "").trim();
    if (!d) throw new Error("Nhập số điện thoại hoặc mã lịch");
    const ns = docNgayVN(ngaySinhVN);
    if (!ns) throw new Error("Ngày sinh ghi dạng ngày/tháng/năm, ví dụ 15/03/1985");
    const r = await dangNhapKhach(chuanSdt(d) || d.toUpperCase(), ns);
    await datPhien(r.phien);
    return napToi();
  }
  var VAI_THU = [
    ["khach", "Khách hàng"],
    ["cham_soc", "Chăm sóc KH"],
    ["to_truong", "Tổ trưởng"],
    ["lay_mau", "Người lấy mẫu"],
    ["lay_mau_2", "Người lấy mẫu 2"],
    ["nhan_mau", "Nhận mẫu"],
    ["ke_toan", "Kế toán"],
    ["bac_si", "Bác sĩ"],
    ["quan_tri", "Quản trị"]
  ];
  async function vaoThu(vai) {
    const r = await dangNhapThu(vai);
    await datPhien(r.phien);
    return napToi();
  }
  async function thoat() {
    await dangXuat();
    datToi(null);
  }
  function dsThe(t = toi()) {
    if (!t.nhan_vien) {
      if (!t.khach_hang) return [{ ma: "ho_so", chu: "Hồ sơ", hinh: "nguoi" }];
      return [
        { ma: "lich_cua_toi", chu: "Lịch của tôi", hinh: "lich" },
        { ma: "dat_lich", chu: "Đặt lịch", hinh: "cong" },
        { ma: "thong_bao", chu: "Thông báo", hinh: "chuong" },
        { ma: "ho_so", chu: "Hồ sơ", hinh: "nguoi" }
      ];
    }
    const v = t.vai_tro || [], the = [];
    if (v.some((x) => ["cham_soc", "to_truong", "lay_mau", "nhan_mau", "quan_tri"].includes(x))) the.push({ ma: "viec", chu: "Việc", hinh: "viec" });
    if (v.includes("bac_si")) the.push({ ma: "tu_van", chu: "Tư vấn", hinh: "dt" });
    if (v.includes("ke_toan")) the.push({ ma: "thu_tien", chu: "Thu tiền", hinh: "tien" });
    if (v.some((x) => VAI_XEM_BAO_CAO.includes(x))) the.push({ ma: "bao_cao", chu: "Báo cáo", hinh: "bieu" });
    the.push({ ma: "thong_bao", chu: "Thông báo", hinh: "chuong" });
    if (v.includes("quan_tri")) the.push({ ma: "quan_tri", chu: "Quản trị", hinh: "banh" });
    return the;
  }
  var theDau = (t = toi()) => dsThe(t)[0].ma;
  var tenHienThi = (t = toi()) => t.nhan_vien && t.nhan_vien.ho_ten || t.khach_hang && t.khach_hang.ho_ten || "Khách mới";
  async function moThongBao() {
    const ds4 = await dsThongBao();
    return { ds: ds4, chuaDoc: ds4.filter((x) => !x.da_doc).length };
  }
  var daDoc = (id) => docThongBao(id);
  var ghiLoi2 = (trang, e) => ghiLoi({ nguoi: toi().id, trang, thong_diep: String(e && e.message || e).slice(0, 500), chi_tiet: String(e && e.stack || "").slice(0, 2e3) });

  // src/chung/khung.js
  var $ = (s, goc = document) => goc.querySelector(s);
  var $$ = (s, goc = document) => [...goc.querySelectorAll(s)];
  var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var khung = () => document.querySelector("#nd");
  var baoLoi = (e) => `<div class="uk-alert loi" role="alert">${esc(e && e.message || e)}</div>`;
  var dangTai = () => '<div class="ds"><div class="uk-skel"></div><div class="uk-skel"></div><div class="uk-skel"></div></div>';
  var trong = (tieu, chu = "") => `<div class="uk-empty"><b>${esc(tieu)}</b>${esc(chu)}</div>`;
  var _hen = null;
  function toast(m) {
    const t = document.querySelector("#toast");
    if (!t) return;
    t.textContent = m;
    t.classList.add("on");
    clearTimeout(_hen);
    _hen = setTimeout(() => t.classList.remove("on"), 2600);
  }
  function hop({ tieu, noiDung = "", nut = "Đồng ý", nguy = false, kiem = null, sauKhiVe = null }) {
    return new Promise((xong) => {
      const nen = document.createElement("div");
      nen.className = "uk-sheet-bg uk-open";
      const h = document.createElement("div");
      h.className = "uk-sheet";
      h.setAttribute("role", "dialog");
      h.setAttribute("aria-modal", "true");
      h.innerHTML = `<h3 class="hop-tieu">${esc(tieu)}</h3><form class="hop-than">${noiDung}<div class="hop-loi"></div>
      <div class="hop-nut"><button type="button" class="sec" data-huy>Hủy</button><button type="submit" class="${nguy ? "dng" : ""}">${esc(nut)}</button></div></form>`;
      document.body.append(nen, h);
      const dong2 = (v) => {
        nen.remove();
        h.remove();
        xong(v);
      };
      nen.onclick = () => dong2(null);
      h.querySelector("[data-huy]").onclick = () => dong2(null);
      h.querySelector("form").onsubmit = (ev) => {
        ev.preventDefault();
        const d = {};
        h.querySelectorAll("[name]").forEach((o2) => {
          if (o2.type === "checkbox") {
            d[o2.name] = d[o2.name] || [];
            if (o2.checked) d[o2.name].push(o2.value);
          } else if (o2.type === "radio") {
            if (o2.checked) d[o2.name] = o2.value;
            else if (!(o2.name in d)) d[o2.name] = null;
          } else d[o2.name] = o2.value;
        });
        const loi = kiem && kiem(d);
        if (loi) {
          h.querySelector(".hop-loi").innerHTML = baoLoi(loi);
          return;
        }
        dong2(d);
      };
      if (sauKhiVe) sauKhiVe(h);
      const o = h.querySelector("input,select,textarea");
      if (o) setTimeout(() => o.focus(), 50);
    });
  }
  async function choNut(nut, viec) {
    const cu = nut.innerHTML;
    nut.disabled = true;
    nut.innerHTML = "Đang gửi…";
    try {
      return await viec();
    } finally {
      nut.disabled = false;
      nut.innerHTML = cu;
    }
  }

  // src/chung/hinh.js
  var P = {
    lich: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    cong: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    chuong: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    nguoi: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    viec: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 4v-1h6v1M8 11l2 2 4-4M8 17h8"/>',
    dt: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    tien: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 10v4M18 10v4"/>',
    bieu: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    banh: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    thoat: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
    lui: '<path d="M15 18l-6-6 6-6"/>',
    xong: '<path d="M5 12l5 5 9-10"/>',
    ong: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7 15h10"/>',
    khoa: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
  };
  var hinh = (ten, lop = "") => `<svg class="hinh ${lop}" viewBox="0 0 24 24" aria-hidden="true">${P[ten] || ""}</svg>`;

  // src/khach/du_lieu.js
  var moDanhMuc = () => goiHam("danh_muc_mo");
  var luuHoSo = (h) => goiHam("khach_hang_luu", {
    p_ho_ten: h.ho_ten,
    p_ngay_sinh: h.ngay_sinh,
    p_gioi_tinh: h.gioi_tinh,
    p_so_cccd: h.so_cccd,
    p_dia_chi: h.dia_chi,
    p_dieu_khoan_id: h.dieu_khoan_id
  });
  var dangKyLich = (l) => goiHam("lich_dat_dang_ky", {
    p_dia_chi_lay_mau: l.dia_chi_lay_mau,
    p_ngay_hen: l.ngay_hen,
    p_buoi_hen: l.buoi_hen,
    p_ghi_chu: l.ghi_chu,
    p_tra_loi: l.tra_loi,
    p_dich_vu_ids: l.dich_vu_ids
  });
  var dsLichCuaToi = () => goiHam("lich_dat_ds", { p_loai: "cua_toi" });

  // src/khach/nghiep_vu.js
  var _danhMuc = null;
  async function danhMuc() {
    if (!_danhMuc) _danhMuc = await moDanhMuc();
    return _danhMuc;
  }
  var hoSo = () => toi().khach_hang;
  function kiemHoSo(f, dieuKhoanId) {
    const ho_ten = String(f.ho_ten || "").trim().replace(/\s+/g, " ");
    if (ho_ten.length < 2) throw new Error("Nhập họ và tên");
    const ngay_sinh = docNgayVN(f.ngay_sinh);
    if (!ngay_sinh) throw new Error("Ngày sinh ghi dạng ngày/tháng/năm, ví dụ 15/03/1985");
    const t = tuoi(ngay_sinh);
    if (t < 0 || t > 120) throw new Error("Ngày sinh chưa đúng");
    if (!["nam", "nu"].includes(f.gioi_tinh)) throw new Error("Chọn giới tính");
    const so_cccd = String(f.so_cccd || "").replace(/\s/g, "");
    if (!/^\d{12}$/.test(so_cccd)) throw new Error("Số CCCD gồm 12 chữ số");
    const dia_chi = String(f.dia_chi || "").trim();
    if (dia_chi.length < 5) throw new Error("Nhập địa chỉ");
    if (!f.dong_y || !f.dong_y.length) throw new Error("Cần đồng ý điều khoản để bệnh viện xử lý thông tin");
    return { ho_ten, ngay_sinh, gioi_tinh: f.gioi_tinh, so_cccd, dia_chi, dieu_khoan_id: dieuKhoanId };
  }
  var luuHoSo2 = (h) => luuHoSo(h);
  var khoangNgayHen = () => ({ tu: homNay(), den: congNgay(homNay(), 30) });
  function gomTraLoi(f, cauHoi) {
    return cauHoi.map((c) => {
      const v = f["ch_" + c.id];
      let tra_loi = null;
      if (c.kieu === "chon_nhieu") tra_loi = Array.isArray(v) ? v : [];
      else if (c.kieu === "co_khong") tra_loi = ["co", "khong"].includes(v) ? v : null;
      else tra_loi = v == null ? null : String(v).trim();
      return { cau_hoi_id: c.id, tra_loi };
    });
  }
  var conTrong = (x) => x == null || x === "" || Array.isArray(x) && !x.length;
  function kiemDatLich(f, dm) {
    const dia_chi_lay_mau = String(f.dia_chi_lay_mau || "").trim();
    if (dia_chi_lay_mau.length < 5) throw new Error("Nhập địa chỉ lấy mẫu");
    const { tu, den } = khoangNgayHen();
    if (!f.ngay_hen || f.ngay_hen < tu || f.ngay_hen > den) throw new Error("Chọn ngày hẹn từ hôm nay đến 30 ngày tới");
    if (!["sang", "chieu"].includes(f.buoi_hen)) throw new Error("Chọn buổi sáng hoặc chiều");
    const tra_loi = gomTraLoi(f, dm.cau_hoi);
    const thieu = dm.cau_hoi.find((c) => c.la_bat_buoc && conTrong(tra_loi.find((t) => t.cau_hoi_id === c.id).tra_loi));
    if (thieu) throw new Error("Chưa trả lời câu " + thieu.thu_tu);
    const mau = tra_loi.find((t) => Array.isArray(t.tra_loi) && t.tra_loi.includes("Không có") && t.tra_loi.length > 1);
    if (mau) throw new Error("Câu " + dm.cau_hoi.find((c) => c.id === mau.cau_hoi_id).thu_tu + ': đã chọn "Không có" thì bỏ các lựa chọn khác');
    return {
      dia_chi_lay_mau,
      ngay_hen: f.ngay_hen,
      buoi_hen: f.buoi_hen,
      ghi_chu: String(f.ghi_chu || "").trim(),
      tra_loi: tra_loi.filter((t) => !conTrong(t.tra_loi)),
      dich_vu_ids: (f.dich_vu || []).map(Number)
    };
  }
  var dangKyLich2 = (l) => dangKyLich(l);
  function nhomDichVu(ds4) {
    const thuTu = ["thuong_quy", "tam_soat", "cao_cap"], g = {};
    ds4.forEach((d) => (g[d.nhom] = g[d.nhom] || []).push(d));
    return thuTu.filter((n) => g[n]).map((n) => ({ nhom: n, ds: g[n] }));
  }
  var tamTinh = (ids, ds4) => ds4.filter((d) => ids.includes(d.id)).reduce((s, d) => s + Number(d.don_gia), 0);
  async function lichCuaToi() {
    const ds4 = await dsLichCuaToi();
    const daXong = (l) => ["da_nhan_mau", "huy"].includes(l.trang_thai);
    return { dang: ds4.filter((l) => !daXong(l)), xong: ds4.filter(daXong).reverse() };
  }

  // src/chung/the_lich.js
  var MAU = {
    cho_goi: "moi",
    da_xac_nhan: "moi",
    da_phan_viec: "moi",
    da_nhan_viec: "dang_lam",
    da_chot_dv: "dang_lam",
    da_thu_tien: "dang_lam",
    da_lay_mau: "dang_lam",
    da_giao_mau: "cho_xac_nhan",
    da_nhan_mau: "da_dong",
    huy: "huy"
  };
  function dongLich(l, { hienKhach = true } = {}) {
    const k = l.khach || {};
    const tieu = hienKhach ? `${esc(k.ho_ten || "")} · ${esc(l.ma_lich)}` : esc(l.ma_lich);
    const phu = [nhan(TRANG_THAI, l.trang_thai), l.nguoi_lay_mau ? "NV: " + l.nguoi_lay_mau : "", hienKhach ? l.dia_chi_lay_mau : ""].filter(Boolean).map(esc).join(" · ");
    return `<div class="vr ${MAU[l.trang_thai] || ""}" data-lich="${l.id}" role="button" tabindex="0"><i></i>
    <div class="n"><h3>${tieu}</h3><span class="mut">${phu}</span></div>
    <div class="p"><b>${ngayNgan(l.ngay_hen)}</b><span>${nhan(BUOI, l.buoi_hen)}${Number(l.tong_tien) ? " · " + tien(l.tong_tien) : ""}</span></div></div>`;
  }

  // src/chung/ung_dung.js
  var app = () => window.XNAPP;

  // src/khach/giao_dien.js
  var conMoi = (l) => l === app().luot();
  async function veLichCuaToi() {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const { dang, xong } = await lichCuaToi();
    if (!conMoi(l)) return;
    const ten = (hoSo() || {}).ho_ten || "";
    khung().innerHTML = `<div class="hero"><b>Chào ${esc(ten.split(" ").pop())}</b><div class="so">${dang.length ? `Đang có <b>${dang.length}</b> lịch xét nghiệm` : "Chưa có lịch nào đang làm"}</div></div>
    <button class="full" id="dat">Đặt lịch lấy mẫu tại nhà</button>
    <div class="muc"><b>Đang làm</b></div>${dang.length ? '<div class="ds">' + dang.map((x) => dongLich(x, { hienKhach: false })).join("") + "</div>" : trong("Chưa có lịch", "Bấm Đặt lịch để bệnh viện đến lấy mẫu tại nhà.")}
    ${xong.length ? '<div class="muc"><b>Đã xong / đã hủy</b></div><div class="ds">' + xong.map((x) => dongLich(x, { hienKhach: false })).join("") + "</div>" : ""}`;
    $("#dat").onclick = () => app().moThe("dat_lich");
    $$("[data-lich]").forEach((r) => r.onclick = () => app().moLich(r.dataset.lich));
  }
  async function veHoSo() {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const dm = await danhMuc();
    if (!conMoi(l)) return;
    const h = hoSo() || {}, laMoi = !hoSo();
    khung().innerHTML = `<div class="muc"><b>${laMoi ? "Khai báo hồ sơ" : "Hồ sơ của tôi"}</b><span>${esc(h.so_dien_thoai || "")}</span></div>
    ${laMoi ? '<p class="mut">Khai một lần, lần sau đặt lịch không phải nhập lại.</p>' : ""}
    <form id="fh" class="card form">
      <label>Họ và tên<input name="ho_ten" autocomplete="name" value="${esc(h.ho_ten || "")}" required></label>
      <label>Ngày sinh<input name="ngay_sinh" inputmode="numeric" placeholder="ngày/tháng/năm" value="${esc(ngayVN(h.ngay_sinh))}" required></label>
      <fieldset><legend>Giới tính</legend>${Object.entries(GIOI_TINH).map(([v, c]) => `<label class="chon"><input type="radio" name="gioi_tinh" value="${v}" ${h.gioi_tinh === v ? "checked" : ""}>${c}</label>`).join("")}</fieldset>
      <label>Số CCCD<input name="so_cccd" inputmode="numeric" maxlength="12" value="${esc(h.so_cccd || "")}" required></label>
      <label>Địa chỉ<textarea name="dia_chi" rows="2" autocomplete="street-address" required>${esc(h.dia_chi || "")}</textarea></label>
      <details class="dieu-khoan"${laMoi ? " open" : ""}><summary>Điều khoản xử lý dữ liệu (bản ${esc(dm.dieu_khoan.phien_ban)})</summary><p>${esc(dm.dieu_khoan.noi_dung)}</p></details>
      <label class="chon"><input type="checkbox" name="dong_y" value="1" ${laMoi ? "" : "checked"}>Tôi đã đọc và đồng ý</label>
      <div id="loi"></div><button class="full">${laMoi ? "Lưu và tiếp tục" : "Lưu hồ sơ"}</button></form>`;
    $("#fh").onsubmit = (ev) => {
      ev.preventDefault();
      const f = docForm(ev.target);
      choNut($("#fh button"), async () => {
        try {
          await luuHoSo2(kiemHoSo(f, dm.dieu_khoan.id));
          await app().napLaiToi();
          toast("Đã lưu hồ sơ");
          app().moThe(laMoi ? "dat_lich" : "lich_cua_toi");
        } catch (e) {
          $("#loi").innerHTML = baoLoi(e);
        }
      });
    };
  }
  async function veDatLich() {
    if (!hoSo()) return app().moThe("ho_so");
    const l = app().luot();
    khung().innerHTML = dangTai();
    const dm = await danhMuc();
    if (!conMoi(l)) return;
    const h = hoSo(), { tu, den } = khoangNgayHen();
    const cauHoi = (c) => {
      const ten = "ch_" + c.id, bb = c.la_bat_buoc ? ' <span class="bb">*</span>' : "";
      let o = "";
      if (c.kieu === "co_khong") o = ["co", "khong"].map((v) => `<label class="chon"><input type="radio" name="${ten}" value="${v}">${v === "co" ? "Có" : "Không"}</label>`).join("");
      else if (c.kieu === "chon_mot") o = c.lua_chon.map((v) => `<label class="chon"><input type="radio" name="${ten}" value="${esc(v)}">${esc(v)}</label>`).join("");
      else if (c.kieu === "chon_nhieu") o = c.lua_chon.map((v) => `<label class="chon"><input type="checkbox" name="${ten}" value="${esc(v)}">${esc(v)}</label>`).join("");
      else o = `<textarea name="${ten}" rows="2"></textarea>`;
      return `<fieldset class="cau"><legend>${c.thu_tu}. ${esc(c.noi_dung)}${bb}</legend>${o}</fieldset>`;
    };
    khung().innerHTML = `<div class="muc"><b>Đặt lịch lấy mẫu tại nhà</b></div>
    <form id="fd" class="form">
      <div class="card"><h3>1. Thời gian và nơi lấy mẫu</h3>
        <label>Địa chỉ lấy mẫu<textarea name="dia_chi_lay_mau" rows="2" required>${esc(h.dia_chi || "")}</textarea></label>
        <div class="hai"><label>Ngày hẹn<input type="date" name="ngay_hen" min="${tu}" max="${den}" required></label>
        <fieldset><legend>Buổi</legend><label class="chon"><input type="radio" name="buoi_hen" value="sang" checked>Sáng</label><label class="chon"><input type="radio" name="buoi_hen" value="chieu">Chiều</label></fieldset></div></div>
      <div class="card"><h3>2. Câu hỏi sức khỏe</h3><p class="mut">Chỉ nhân viên được giao lịch này mới xem được, mỗi lần xem đều ghi lại.</p>${dm.cau_hoi.map(cauHoi).join("")}</div>
      <div class="card"><h3>3. Xét nghiệm muốn làm <span class="mut">(không bắt buộc)</span></h3>
        <p class="mut">Nhân viên sẽ gọi tư vấn. Danh sách chốt cuối cùng do người lấy mẫu cùng anh/chị xác nhận tại nhà.</p>
        ${nhomDichVu(dm.dich_vu).map((g) => `<details class="nhom"><summary>${nhan(NHOM_DV, g.nhom)} (${g.ds.length})</summary>${g.ds.map((d) => `<label class="chon dv"><input type="checkbox" name="dich_vu" value="${d.id}"><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></label>`).join("")}</details>`).join("")}
        <div class="tam-tinh">Tạm tính tiền xét nghiệm: <b id="tt">0 đ</b><span class="mut"> (chưa gồm phí lấy mẫu tại nhà)</span></div></div>
      <div class="card"><label>Ghi chú cho bệnh viện<textarea name="ghi_chu" rows="2" placeholder="Ví dụ: gọi trước 30 phút, nhà hẻm 12"></textarea></label></div>
      <div id="loi"></div><button class="full">Gửi đăng ký</button></form>`;
    const capNhatTien = () => {
      $("#tt").textContent = tien(tamTinh($$("[name=dich_vu]:checked").map((x) => +x.value), dm.dich_vu));
    };
    $$("[name=dich_vu]").forEach((o) => o.onchange = capNhatTien);
    $("#fd").onsubmit = (ev) => {
      ev.preventDefault();
      choNut($("#fd button.full"), async () => {
        try {
          const r = await dangKyLich2(kiemDatLich(docForm(ev.target), dm));
          toast("Đã gửi đăng ký " + r.ma_lich);
          app().moThe("lich_cua_toi");
        } catch (e) {
          $("#loi").innerHTML = baoLoi(e);
          $("#loi").scrollIntoView({ block: "center" });
        }
      });
    };
  }
  function docForm(f) {
    const d = {};
    [...f.elements].forEach((o) => {
      if (!o.name) return;
      if (o.type === "checkbox") {
        d[o.name] = d[o.name] || [];
        if (o.checked) d[o.name].push(o.value);
      } else if (o.type === "radio") {
        if (o.checked) d[o.name] = o.value;
      } else d[o.name] = o.value;
    });
    return d;
  }

  // src/lich_dat/du_lieu.js
  var ds = (loai) => goiHam("lich_dat_ds", { p_loai: loai });
  var mo = (id) => goiHam("lich_dat_mo", { p_lich_dat_id: id });
  var danhMuc2 = () => goiHam("danh_muc_mo");
  var dsNguoiLayMau = () => goiHam("nguoi_lay_mau_ds");
  var sucKhoe = (id) => goiHam("suc_khoe_xem", { p_lich_dat_id: id });
  var xacNhan = (id, dichVuIds, ghiChu) => goiHam("lich_dat_xac_nhan", { p_lich_dat_id: id, p_dich_vu_ids: dichVuIds, p_ghi_chu: ghiChu });
  var phanViec = (id, nguoiLayMau) => goiHam("lich_dat_phan_viec", { p_lich_dat_id: id, p_nguoi_lay_mau: nguoiLayMau });
  var moKhoaDichVu = (id, lyDo) => goiHam("lich_dat_mo_khoa_dv", { p_lich_dat_id: id, p_ly_do: lyDo });
  var nhanViec = (id) => goiHam("lich_dat_nhan_viec", { p_lich_dat_id: id });
  var chotDichVu = (id, dichVuIds) => goiHam("lich_dat_chot_dv", { p_lich_dat_id: id, p_dich_vu_ids: dichVuIds });
  var khachXacNhan = (id, kieu, duongDanChuKy = null) => goiHam("lich_dat_khach_xac_nhan", { p_lich_dat_id: id, p_kieu: kieu, p_chu_ky_file_path: duongDanChuKy });
  var thuTien = (id, hinhThuc) => goiHam("lich_dat_thu_tien", { p_lich_dat_id: id, p_hinh_thuc: hinhThuc });
  var layMau = (id) => goiHam("lich_dat_lay_mau", { p_lich_dat_id: id });
  var giaoMau = (id) => goiHam("lich_dat_giao_mau", { p_lich_dat_id: id });
  var nhanMau = (id, maBn) => goiHam("lich_dat_nhan_mau", { p_lich_dat_id: id, p_ma_bn_his: maBn });
  var huy = (id, lyDo) => goiHam("lich_dat_huy", { p_lich_dat_id: id, p_ly_do: lyDo });
  var tuVanYeuCau = (id, dongYTraThem = false) => goiHam("tu_van_yeu_cau", { p_lich_dat_id: id, p_dong_y_tra_them: dongYTraThem });
  var tuVanPhanHoi = (tuVanId, phanHoi2) => goiHam("tu_van_phan_hoi", { p_tu_van_id: tuVanId, p_phan_hoi: phanHoi2 });
  async function taiChuKy(id, anh) {
    const duongDan = `${id}/${Date.now()}.png`;
    lay(await mayChu().storage.from("chu_ky").upload(duongDan, anh, { contentType: "image/png", upsert: false }));
    return duongDan;
  }

  // src/lich_dat/nghiep_vu.js
  var LOAI = [
    { loai: "cho_goi", chu: "Chờ gọi", vai: ["cham_soc"] },
    { loai: "phan_viec", chu: "Phân việc", vai: ["to_truong"] },
    { loai: "viec_toi", chu: "Việc của tôi", vai: ["lay_mau"] },
    { loai: "nhan_mau", chu: "Nhận mẫu", vai: ["nhan_mau"] },
    { loai: "tat_ca", chu: "60 ngày qua", vai: ["cham_soc", "to_truong", "nhan_mau", "quan_tri"] }
  ];
  var dsLoai = (t = toi()) => LOAI.filter((x) => x.vai.some((v) => (t.vai_tro || []).includes(v)));
  var moDs = (loai) => ds(loai);
  var moChiTiet = (id) => mo(id);
  var co = (t, ...v) => (t.vai_tro || []).some((x) => v.includes(x));
  var HUY_DUOC = ["cho_goi", "da_xac_nhan", "da_phan_viec", "da_nhan_viec", "da_chot_dv"];
  var SAU_LAY_MAU = ["da_lay_mau", "da_giao_mau", "da_nhan_mau"];
  var coDvChot = (ct) => ct.dich_vu.some((d) => d.giai_doan === "chot");
  function buocDuocLam(ct, t = toi()) {
    const tt = ct.trang_thai, b = [];
    if (tt === "cho_goi" && co(t, "cham_soc")) b.push("xac_nhan");
    if (["da_xac_nhan", "da_phan_viec"].includes(tt) && co(t, "to_truong")) b.push("phan_viec");
    if (tt === "da_phan_viec" && ct.la_viec_toi) b.push("nhan_viec");
    if (tt === "da_nhan_viec" && ct.la_viec_toi) b.push("chot_dv");
    if (tt === "da_nhan_viec" && ct.la_viec_toi && coDvChot(ct)) b.push("ky_tren_may_nv");
    if (tt === "da_nhan_viec" && ct.la_cua_toi && coDvChot(ct)) b.push("khach_xac_nhan");
    if (tt === "da_chot_dv" && ct.la_viec_toi) b.push("thu_tien");
    if (tt === "da_chot_dv" && co(t, "to_truong")) b.push("mo_khoa_dv");
    if (tt === "da_thu_tien" && ct.la_viec_toi) b.push("lay_mau");
    if (tt === "da_lay_mau" && ct.la_viec_toi) b.push("giao_mau");
    if (tt === "da_giao_mau" && co(t, "nhan_mau")) b.push("nhan_mau");
    if (ct.la_cua_toi && SAU_LAY_MAU.includes(tt) && !ct.tu_van.some((v) => !v.goi_luc)) b.push("tu_van");
    if (ct.la_cua_toi && ct.tu_van.some((v) => v.goi_luc && !v.phan_hoi)) b.push("phan_hoi");
    if (HUY_DUOC.includes(tt) && (ct.la_cua_toi || co(t, "cham_soc", "to_truong"))) b.push("huy");
    return b;
  }
  var xemSucKhoeDuoc = (ct, t = toi()) => ct.la_cua_toi || ct.la_viec_toi || co(t, "cham_soc");
  var laNhanVien = (t = toi()) => !!t.nhan_vien;
  function dichVuTheoGiaiDoan(ct) {
    const g = { khach_chon: [], du_kien: [], chot: [] };
    ct.dich_vu.forEach((d) => g[d.giai_doan].push(d));
    return { ...g, hienTai: g.chot.length ? "chot" : g.du_kien.length ? "du_kien" : "khach_chon" };
  }
  var tongDonGia = (ds4) => ds4.reduce((s, d) => s + Number(d.don_gia || 0), 0);
  var tienDo = (ct) => ct.trang_thai === "huy" ? { xong: 0, tong: THU_TU_BUOC.length, huy: true } : { xong: THU_TU_BUOC.indexOf(ct.trang_thai) + 1, tong: THU_TU_BUOC.length };
  var noiDungChuyenKhoan = (ct) => ct.ma_lich.replace("-", " ");
  var _dm = null;
  async function danhMucDichVu() {
    if (!_dm) _dm = (await danhMuc2()).dich_vu;
    return _dm;
  }
  var dsNguoiLayMau2 = () => dsNguoiLayMau();
  var docTraLoi = (v) => Array.isArray(v) ? v.join(", ") : v === "co" || v === true ? "Có" : v === "khong" || v === false ? "Không" : String(v ?? "");
  var xemSucKhoe = (id) => sucKhoe(id);
  var canDv = (ids) => {
    if (!ids || !ids.length) throw new Error("Chọn ít nhất một dịch vụ");
    return ids.map(Number);
  };
  var canLyDo = (s) => {
    s = String(s || "").trim();
    if (s.length < 3) throw new Error("Ghi lý do");
    return s;
  };
  var xacNhan2 = (id, ids, ghiChu) => xacNhan(id, canDv(ids), String(ghiChu || "").trim());
  var phanViec2 = (id, nguoi) => {
    if (!nguoi) throw new Error("Chọn người lấy mẫu");
    return phanViec(id, nguoi);
  };
  var moKhoaDichVu2 = (id, lyDo) => moKhoaDichVu(id, canLyDo(lyDo));
  var nhanViec2 = (id) => nhanViec(id);
  var chotDichVu2 = (id, ids) => chotDichVu(id, canDv(ids));
  var khachXacNhanTrenMay = (id) => khachXacNhan(id, "tren_may_khach");
  async function khachKyTrenMayNv(id, anh) {
    if (!anh) throw new Error("Mời khách ký vào khung");
    const p = await taiChuKy(id, anh);
    return khachXacNhan(id, "ky_tren_may_nv", p);
  }
  var thuTien2 = (id, hinhThuc) => thuTien(id, hinhThuc);
  var layMau2 = (id) => layMau(id);
  var giaoMau2 = (id) => giaoMau(id);
  function nhanMau2(id, maBn) {
    const m = String(maBn || "").trim().toUpperCase();
    if (m.length < 3) throw new Error("Nhập mã bệnh nhân trên HIS");
    return nhanMau(id, m);
  }
  var huy2 = (id, lyDo) => huy(id, canLyDo(lyDo));
  var nhoTuVan = (id, dongY = false) => tuVanYeuCau(id, dongY);
  var phanHoi = (tuVanId, kq) => tuVanPhanHoi(tuVanId, kq);

  // src/lich_dat/giao_dien.js
  var conMoi2 = (l) => l === app().luot();
  var _loai = null;
  async function veViec() {
    const ds4 = dsLoai();
    if (!ds4.length) {
      khung().innerHTML = trong("Không có danh sách việc", "Tài khoản này chưa được giao vai trò xử lý lịch.");
      return;
    }
    if (!ds4.some((x) => x.loai === _loai)) _loai = ds4[0].loai;
    const l = app().luot();
    khung().innerHTML = (ds4.length > 1 ? `<div class="uk-seg" role="tablist">${ds4.map((x) => `<button data-loai="${x.loai}" class="${x.loai === _loai ? "uk-on" : ""}">${esc(x.chu)}</button>`).join("")}</div>` : "") + '<div id="dsv">' + dangTai() + "</div>";
    $$("[data-loai]").forEach((b) => b.onclick = () => {
      _loai = b.dataset.loai;
      app().moThe("viec");
    });
    const lich = await moDs(_loai);
    if (!conMoi2(l)) return;
    const chu = ds4.find((x) => x.loai === _loai).chu;
    $("#dsv").innerHTML = `<div class="muc"><b>${esc(chu)}</b><span>${lich.length} lịch</span></div>` + (lich.length ? '<div class="ds">' + lich.map((x) => dongLich(x)).join("") + "</div>" : '<div class="ds"><div class="ds-trong">Không còn lịch nào ở mục này.</div></div>');
    $$("[data-lich]").forEach((r) => r.onclick = () => app().moLich(r.dataset.lich));
  }
  async function veChiTiet(id) {
    const l = app().luot();
    khung().innerHTML = dangTai();
    let ct;
    try {
      ct = await moChiTiet(id);
    } catch (e) {
      ct = { loi: e };
    }
    if (!conMoi2(l)) return;
    if (!ct || ct.loi) {
      khung().innerHTML = `<button class="sec lui" id="lui">${hinh("lui")} Quay lại</button>${baoLoi(ct ? ct.loi : "Không tìm thấy lịch này hoặc anh/chị không được xem")}`;
      $("#lui").onclick = () => app().quayLai();
      return;
    }
    const buoc = buocDuocLam(ct), nv = laNhanVien(), td = tienDo(ct), dv = dichVuTheoGiaiDoan(ct), k = ct.khach || {}, kc = ct.khach_ct || {};
    const NUT = {
      xac_nhan: ["Xác nhận lịch", "chinh"],
      phan_viec: [ct.trang_thai === "da_phan_viec" ? "Đổi người lấy mẫu" : "Phân việc", "chinh"],
      nhan_viec: ["Nhận việc", "chinh"],
      chot_dv: [coDvChot(ct) ? "Sửa dịch vụ chốt" : "Chốt dịch vụ", coDvChot(ct) ? "phu" : "chinh"],
      ky_tren_may_nv: ["Khách ký trên máy tôi", "chinh"],
      khach_xac_nhan: ["Xác nhận dịch vụ và số tiền", "chinh"],
      thu_tien: ["Thu tiền", "chinh"],
      mo_khoa_dv: ["Mở khoá danh sách dịch vụ", "phu"],
      lay_mau: ["Đã lấy mẫu", "chinh"],
      giao_mau: ["Đã giao mẫu về lab", "chinh"],
      nhan_mau: ["Nhận mẫu, nhập mã BN", "chinh"],
      tu_van: ["Nhờ bác sĩ gọi tư vấn", "phu"],
      phan_hoi: ["Đánh giá cuộc gọi tư vấn", "chinh"],
      huy: ["Hủy lịch", "nguy"]
    };
    const dongDv = (ds4) => ds4.length ? '<ul class="dv-ds">' + ds4.map((d) => `<li><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></li>`).join("") + "</ul>" : '<p class="mut">Chưa có.</p>';
    const tenGd = { khach_chon: "Khách chọn khi đăng ký", du_kien: "Dự kiến (chăm sóc ghi khi gọi)", chot: "Đã chốt tại nhà" + (ct.la_khoa_dich_vu ? " · đã khoá" : "") };
    khung().innerHTML = `<button class="sec lui" id="lui">${hinh("lui")} Quay lại</button>
    <div class="card ct-dau"><div class="ct-ma"><h2>${esc(ct.ma_lich)}</h2><span class="tag ${td.huy ? "red" : ct.trang_thai === "da_nhan_mau" ? "grn" : ""}">${esc(nhan(TRANG_THAI, ct.trang_thai))}</span></div>
      <div class="uk-steps" aria-label="Tiến độ ${td.xong}/${td.tong}">${Array.from({ length: td.tong }, (_, i) => `<i class="${i < td.xong ? "uk-on" : ""}"></i>`).join("")}</div>
      <dl class="dl2"><dt>Hẹn</dt><dd>${ngayVN(ct.ngay_hen)} · buổi ${nhan(BUOI, ct.buoi_hen).toLowerCase()}</dd>
      <dt>Địa chỉ</dt><dd>${esc(ct.dia_chi_lay_mau)}</dd>
      ${ct.nguoi_lay_mau ? `<dt>Người lấy mẫu</dt><dd>${esc(ct.nguoi_lay_mau)}</dd>` : ""}
      ${ct.ma_bn_his ? `<dt>Mã BN HIS</dt><dd><b>${esc(ct.ma_bn_his)}</b></dd>` : ""}</dl></div>
    ${buoc.length ? `<div class="nut-buoc">${buoc.map((b) => `<button data-b="${b}" class="${NUT[b][1] === "phu" ? "sec" : NUT[b][1] === "nguy" ? "dng" : ""}">${esc(NUT[b][0])}</button>`).join("")}</div>` : ""}
    ${nv ? `<div class="card"><h3>Khách hàng</h3><dl class="dl2"><dt>Họ tên</dt><dd>${esc(k.ho_ten)}</dd>
      <dt>Điện thoại</dt><dd><a href="tel:${esc(k.so_dien_thoai)}">${esc(k.so_dien_thoai)}</a></dd>
      <dt>Ngày sinh</dt><dd>${ngayVN(k.ngay_sinh)} (${tuoi(k.ngay_sinh)} tuổi) · ${nhan(GIOI_TINH, k.gioi_tinh)}</dd>
      ${kc.so_cccd ? `<dt>CCCD</dt><dd>${esc(kc.so_cccd)}</dd>` : ""}${kc.dia_chi ? `<dt>Địa chỉ hồ sơ</dt><dd>${esc(kc.dia_chi)}</dd>` : ""}</dl>
      ${xemSucKhoeDuoc(ct) ? `<button class="sec nho" id="sk">${hinh("khoa")} Xem câu trả lời sức khỏe</button><div id="skd"></div>` : ""}</div>` : `<div class="card"><button class="sec nho" id="sk">Xem lại câu trả lời sức khỏe của tôi</button><div id="skd"></div></div>`}
    ${ct.ghi_chu_khach || ct.ghi_chu_cham_soc ? `<div class="card"><h3>Ghi chú</h3>${ct.ghi_chu_khach ? `<p><span class="mut">Khách:</span> ${esc(ct.ghi_chu_khach)}</p>` : ""}${ct.ghi_chu_cham_soc ? `<p><span class="mut">Chăm sóc:</span> ${esc(ct.ghi_chu_cham_soc)}</p>` : ""}</div>` : ""}
    <div class="card"><h3>Dịch vụ xét nghiệm</h3>
      ${["chot", "du_kien", "khach_chon"].filter((g) => dv[g].length || g === dv.hienTai).map((g) => `<div class="gd ${g === dv.hienTai ? "" : "cu"}"><div class="gd-ten">${tenGd[g]}</div>${dongDv(dv[g])}</div>`).join("")}
      ${Number(ct.tien_xet_nghiem) ? `<dl class="tien"><dt>Tiền xét nghiệm</dt><dd>${tien(ct.tien_xet_nghiem)}</dd><dt>Phí lấy mẫu tại nhà</dt><dd>${tien(ct.tien_phu_thu)}</dd><dt>Tổng cộng</dt><dd><b>${tien(ct.tong_tien)}</b></dd></dl>` : ""}</div>
    ${ct.thanh_toan.length ? `<div class="card"><h3>Thanh toán</h3>${ct.thanh_toan.map((t) => `<div class="dong"><span>${nhan(HINH_THUC, t.hinh_thuc)} · ${gioVN(t.thu_luc)}</span><b>${tien(t.so_tien)}</b><span class="tag ${t.trang_thai === "da_xac_nhan" ? "grn" : "amb"}">${nhan(TRANG_THAI_TIEN, t.trang_thai)}</span></div>`).join("")}</div>` : ""}
    ${ct.trang_thai === "da_chot_dv" && ct.la_cua_toi ? veKhungQr(ct) : ""}
    ${ct.tu_van.length ? `<div class="card"><h3>Tư vấn</h3>${ct.tu_van.map((v) => `<div class="dong"><span>${v.la_goi_them ? "Gọi thêm" : "Lần đầu"}${v.bac_si ? " · " + esc(v.bac_si) : ""}</span><span>${v.goi_luc ? "Đã gọi " + gioVN(v.goi_luc) : "Chờ bác sĩ gọi"}</span>${v.phan_hoi ? `<span class="tag">${nhan(PHAN_HOI, v.phan_hoi)}</span>` : ""}${Number(v.tien_goi_them) ? `<b>${tien(v.tien_goi_them)}</b>` : ""}</div>`).join("")}</div>` : ""}
    <div class="card"><h3>Kết quả</h3>${ct.ket_qua.length ? ct.ket_qua.map((p) => `<div class="dong"><span>Phiếu ngày ${ngayVN(p.ngay_ket_qua)}</span></div>`).join("") : '<p class="mut">Có kết quả, app sẽ báo và hiện ở đây. Phần đọc kết quả từ LIS đang làm riêng.</p>'}</div>
    ${nv ? `<details class="card nk"><summary>Nhật ký (${ct.nhat_ky.length})</summary><ol>${ct.nhat_ky.map((g) => `<li><b>${esc(nhan(HANH_DONG, g.hanh_dong))}</b> · ${esc(g.nguoi)} · ${gioVN(g.luc)}${g.ghi_chu ? `<div class="mut">${esc(g.ghi_chu)}</div>` : ""}</li>`).join("")}</ol></details>` : ""}`;
    $("#lui").onclick = () => app().quayLai();
    if ($("#sk")) $("#sk").onclick = () => choNut($("#sk"), async () => {
      try {
        const ds4 = await xemSucKhoe(id);
        $("#skd").innerHTML = `<dl class="sk">${ds4.map((c) => `<dt>${c.thu_tu}. ${esc(c.noi_dung)}</dt><dd>${esc(docTraLoi(c.tra_loi)) || '<span class="mut">Không trả lời</span>'}</dd>`).join("")}</dl>` + (nv ? '<p class="mut">Lần xem này đã được ghi lại.</p>' : "");
        $("#sk").remove();
      } catch (e) {
        $("#skd").innerHTML = baoLoi(e);
      }
    });
    $$("[data-b]").forEach((n) => n.onclick = () => lamBuoc(n.dataset.b, ct, n));
  }
  function veKhungQr(ct) {
    return `<div class="card qr"><h3>Thanh toán ${tien(ct.tong_tien)}</h3>
    <div class="qr-o" aria-label="Chỗ hiện mã QR">QR</div>
    <dl class="dl2"><dt>Số tiền</dt><dd><b>${tien(ct.tong_tien)}</b></dd><dt>Nội dung</dt><dd><b>${esc(noiDungChuyenKhoan(ct))}</b></dd></dl>
    <p class="mut">Bản thử chưa có tài khoản ngân hàng của bệnh viện nên chưa hiện mã QR thật. Anh/chị cũng có thể trả tiền mặt cho nhân viên lấy mẫu.</p></div>`;
  }
  var chonDichVu = (dm, chon) => {
    const g = {};
    dm.forEach((d) => (g[d.nhom] = g[d.nhom] || []).push(d));
    return ["thuong_quy", "tam_soat", "cao_cap"].filter((n) => g[n]).map((n) => `<details class="nhom" open><summary>${nhan(NHOM_DV, n)}</summary>
    ${g[n].map((d) => `<label class="chon dv"><input type="checkbox" name="dv" value="${d.id}" ${chon.includes(d.id) ? "checked" : ""}><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></label>`).join("")}</details>`).join("") + '<div class="tam-tinh">Tiền xét nghiệm: <b class="tt">0 đ</b></div>';
  };
  var ganTamTinh = (h, dm) => {
    const cap = () => {
      const ids = [...h.querySelectorAll("[name=dv]:checked")].map((x) => +x.value);
      h.querySelector(".tt").textContent = tien(tongDonGia(dm.filter((d) => ids.includes(d.id))));
    };
    h.querySelectorAll("[name=dv]").forEach((o) => o.onchange = cap);
    cap();
  };
  async function lamBuoc(b, ct, nut) {
    const id = ct.id, xong = (m) => {
      toast(m);
      app().moLich(id);
    };
    try {
      if (b === "xac_nhan" || b === "chot_dv") {
        const dm = await danhMucDichVu(), dv = dichVuTheoGiaiDoan(ct);
        const nguon = b === "chot_dv" ? dv.chot.length ? dv.chot : dv.du_kien.length ? dv.du_kien : dv.khach_chon : dv.khach_chon;
        const r = await hop({
          tieu: b === "xac_nhan" ? "Xác nhận lịch sau khi gọi khách" : "Chốt dịch vụ tại nhà khách",
          noiDung: (b === "xac_nhan" ? '<p class="mut">Đánh dấu các xét nghiệm dự kiến sau khi tư vấn qua điện thoại.</p>' : '<p class="mut">Chọn đúng các xét nghiệm khách đồng ý làm. Sau đó mời khách xác nhận.</p>') + chonDichVu(dm, nguon.map((d) => d.dich_vu_id)) + (b === "xac_nhan" ? '<label>Ghi chú<textarea name="ghi_chu" rows="2"></textarea></label>' : ""),
          nut: b === "xac_nhan" ? "Xác nhận" : "Chốt danh sách",
          kiem: (d) => !d.dv.length && "Chọn ít nhất một dịch vụ",
          sauKhiVe: (h) => ganTamTinh(h, dm)
        });
        if (!r) return;
        if (b === "xac_nhan") {
          await choNut(nut, () => xacNhan2(id, r.dv, r.ghi_chu));
          xong("Đã xác nhận, đã báo tổ trưởng");
        } else {
          const t = await choNut(nut, () => chotDichVu2(id, r.dv));
          xong("Tổng " + tien(t.tong_tien) + ". Mời khách xác nhận.");
        }
      } else if (b === "phan_viec") {
        const ds4 = await dsNguoiLayMau2();
        const r = await hop({
          tieu: "Giao lịch " + ct.ma_lich,
          nut: "Giao việc",
          noiDung: ds4.map((n) => `<label class="chon"><input type="radio" name="nguoi" value="${n.id}">${esc(n.ho_ten)} <span class="mut">· ${n.so_viec_mo} việc đang mở</span></label>`).join(""),
          kiem: (d) => !d.nguoi && "Chọn người lấy mẫu"
        });
        if (!r) return;
        await choNut(nut, () => phanViec2(id, r.nguoi));
        xong("Đã giao việc");
      } else if (b === "ky_tren_may_nv") {
        const dv = dichVuTheoGiaiDoan(ct);
        let ky = null;
        const r = await hop({
          tieu: "Khách xác nhận dịch vụ",
          nut: "Khách đã ký",
          noiDung: `<ul class="dv-ds">${dv.chot.map((d) => `<li><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></li>`).join("")}</ul>
          <dl class="tien"><dt>Tiền xét nghiệm</dt><dd>${tien(ct.tien_xet_nghiem)}</dd><dt>Phí lấy mẫu tại nhà</dt><dd>${tien(ct.tien_phu_thu)}</dd><dt>Tổng cộng</dt><dd><b>${tien(ct.tong_tien)}</b></dd></dl>
          <p>Tôi đồng ý làm các xét nghiệm trên với số tiền trên.</p><canvas class="ky" width="600" height="220" aria-label="Khung ký tên"></canvas><button type="button" class="sec nho" id="kyxoa">Ký lại</button>`,
          sauKhiVe: (h) => {
            ky = khungKy(h.querySelector("canvas"));
            h.querySelector("#kyxoa").onclick = () => ky.xoa();
          },
          kiem: () => ky.trong() && "Mời khách ký vào khung"
        });
        if (!r) return;
        const anh = await ky.anh();
        await choNut(nut, () => khachKyTrenMayNv(id, anh));
        xong("Đã khoá danh sách dịch vụ");
      } else if (b === "khach_xac_nhan") {
        const dv = dichVuTheoGiaiDoan(ct);
        const r = await hop({
          tieu: "Xác nhận dịch vụ",
          nut: "Tôi đồng ý",
          noiDung: `<ul class="dv-ds">${dv.chot.map((d) => `<li><span>${esc(d.ten)}</span><b>${tien(d.don_gia)}</b></li>`).join("")}</ul>
          <dl class="tien"><dt>Tiền xét nghiệm</dt><dd>${tien(ct.tien_xet_nghiem)}</dd><dt>Phí lấy mẫu tại nhà</dt><dd>${tien(ct.tien_phu_thu)}</dd><dt>Tổng cộng</dt><dd><b>${tien(ct.tong_tien)}</b></dd></dl>`
        });
        if (!r) return;
        await choNut(nut, () => khachXacNhanTrenMay(id));
        xong("Đã xác nhận");
      } else if (b === "thu_tien") {
        const r = await hop({
          tieu: "Thu " + tien(ct.tong_tien),
          nut: "Đã nhận tiền",
          noiDung: `<fieldset><legend>Hình thức</legend><label class="chon"><input type="radio" name="ht" value="qr" checked>Chuyển khoản QR</label><label class="chon"><input type="radio" name="ht" value="tien_mat">Tiền mặt</label></fieldset>
          ${veKhungQr(ct)}<p class="mut">Kế toán sẽ đối chiếu và xác nhận khoản này.</p>`,
          kiem: (d) => !d.ht && "Chọn hình thức"
        });
        if (!r) return;
        await choNut(nut, () => thuTien2(id, r.ht));
        xong("Đã ghi thu tiền, đã báo kế toán");
      } else if (b === "mo_khoa_dv" || b === "huy") {
        const r = await hop({
          tieu: b === "huy" ? "Hủy lịch " + ct.ma_lich : "Mở khoá danh sách dịch vụ",
          nut: b === "huy" ? "Hủy lịch" : "Mở khoá",
          nguy: b === "huy",
          noiDung: '<label>Lý do<textarea name="ly_do" rows="2" required></textarea></label>',
          kiem: (d) => d.ly_do.trim().length < 3 && "Ghi lý do"
        });
        if (!r) return;
        await choNut(nut, () => b === "huy" ? huy2(id, r.ly_do) : moKhoaDichVu2(id, r.ly_do));
        xong(b === "huy" ? "Đã hủy lịch" : "Đã mở khoá");
      } else if (b === "nhan_mau") {
        const r = await hop({
          tieu: "Nhận mẫu " + ct.ma_lich,
          nut: "Lưu",
          noiDung: '<p class="mut">Đối chiếu mẫu, nhập vào HIS, rồi gõ mã bệnh nhân HIS vào đây.</p><label>Mã BN trên HIS<input name="ma" autocapitalize="characters" required></label>'
        });
        if (!r) return;
        await choNut(nut, () => nhanMau2(id, r.ma));
        xong("Đã nhận mẫu");
      } else if (b === "tu_van") {
        let kq = await choNut(nut, () => nhoTuVan(id));
        if (kq.can_dong_y) {
          const r = await hop({
            tieu: "Gọi bác sĩ thêm lần nữa",
            nut: "Đồng ý trả thêm",
            noiDung: `<p>Lần tư vấn đầu đã gồm trong phí. Gọi thêm một lần nữa, anh/chị trả thêm <b>${tien(kq.tien_goi_them)}</b>.</p>`
          });
          if (!r) return;
          kq = await choNut(nut, () => nhoTuVan(id, true));
        }
        xong("Đã gửi, bác sĩ sẽ gọi anh/chị");
      } else if (b === "phan_hoi") {
        const v = ct.tu_van.find((x) => x.goi_luc && !x.phan_hoi);
        const r = await hop({
          tieu: "Cuộc gọi tư vấn thế nào?",
          nut: "Gửi",
          noiDung: '<label class="chon"><input type="radio" name="kq" value="hai_long">Hài lòng</label><label class="chon"><input type="radio" name="kq" value="chua_hai_long">Chưa hài lòng</label>',
          kiem: (d) => !d.kq && "Chọn một ý"
        });
        if (!r) return;
        await choNut(nut, () => phanHoi(v.id, r.kq));
        xong("Cảm ơn anh/chị");
      } else {
        const chu = { nhan_viec: "Nhận lịch này?", lay_mau: "Đã lấy mẫu xong?", giao_mau: "Đã giao mẫu cho lab?" }[b];
        if (!await hop({ tieu: chu, nut: "Đúng vậy" })) return;
        await choNut(nut, () => ({ nhan_viec: nhanViec2, lay_mau: layMau2, giao_mau: giaoMau2 })[b](id));
        xong({ nhan_viec: "Đã nhận việc, đã báo khách", lay_mau: "Đã ghi lấy mẫu", giao_mau: "Đã báo lab nhận mẫu" }[b]);
      }
    } catch (e) {
      toast(e.message || String(e));
    }
  }
  function khungKy(cv) {
    const c = cv.getContext("2d");
    let ve = false, coNet = false;
    c.lineWidth = 3;
    c.lineCap = "round";
    c.strokeStyle = "#12261F";
    const diem = (e) => {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height];
    };
    cv.onpointerdown = (e) => {
      ve = true;
      cv.setPointerCapture(e.pointerId);
      c.beginPath();
      c.moveTo(...diem(e));
    };
    cv.onpointermove = (e) => {
      if (!ve) return;
      c.lineTo(...diem(e));
      c.stroke();
      coNet = true;
    };
    cv.onpointerup = cv.onpointercancel = () => {
      ve = false;
    };
    return {
      xoa: () => {
        c.clearRect(0, 0, cv.width, cv.height);
        coNet = false;
      },
      trong: () => !coNet,
      anh: () => new Promise((x) => cv.toBlob(x, "image/png"))
    };
  }

  // src/ke_toan/du_lieu.js
  var ds2 = () => goiHam("thanh_toan_ds");
  var xacNhan3 = (id) => goiHam("thanh_toan_xac_nhan", { p_thanh_toan_id: id });

  // src/ke_toan/nghiep_vu.js
  async function moDs2() {
    const ds4 = await ds2();
    const cho = ds4.filter((t) => t.trang_thai === "cho_xac_nhan"), xong = ds4.filter((t) => t.trang_thai !== "cho_xac_nhan");
    return { cho, xong, tongCho: cho.reduce((s, t) => s + Number(t.so_tien), 0) };
  }
  var xacNhan4 = (id) => xacNhan3(id);

  // src/ke_toan/giao_dien.js
  var dong = (t, nut) => `<div class="vr ${t.trang_thai === "cho_xac_nhan" ? "cho_xac_nhan" : "da_dong"}"><i></i>
  <div class="n"><h3>${esc(t.ma_lich)} · ${nhan(HINH_THUC, t.hinh_thuc)}</h3><span class="mut">${esc(t.nguoi_thu || "")} thu lúc ${gioVN(t.thu_luc)} · ${nhan(TRANG_THAI_TIEN, t.trang_thai)}</span></div>
  <div class="p"><b>${tien(t.so_tien)}</b>${nut ? `<button class="nho" data-xn="${t.id}" data-ma="${esc(t.ma_lich)}" data-tien="${t.so_tien}">Xác nhận</button>` : ""}</div></div>`;
  async function veThuTien() {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const { cho, xong, tongCho } = await moDs2();
    if (l !== app().luot()) return;
    khung().innerHTML = `<div class="hero"><b>Thu tiền</b><div class="so"><b>${cho.length}</b> khoản chờ xác nhận · ${tien(tongCho)}</div></div>
    <div class="muc"><b>Chờ xác nhận</b></div>${cho.length ? '<div class="ds">' + cho.map((t) => dong(t, true)).join("") + "</div>" : '<div class="ds"><div class="ds-trong">Không còn khoản nào chờ.</div></div>'}
    <div class="muc"><b>7 ngày qua</b></div>${xong.length ? '<div class="ds">' + xong.map((t) => dong(t, false)).join("") + "</div>" : '<p class="mut">Chưa có.</p>'}`;
    $$("[data-xn]").forEach((n) => n.onclick = async () => {
      const ok = await hop({ tieu: "Xác nhận đã nhận " + tien(n.dataset.tien), noiDung: `<p>Lịch <b>${esc(n.dataset.ma)}</b>. Chỉ bấm khi đã thấy tiền trên sao kê hoặc đã nhận tiền mặt.</p>`, nut: "Đã nhận tiền" });
      if (!ok) return;
      try {
        await choNut(n, () => xacNhan4(n.dataset.xn));
        toast("Đã xác nhận");
        app().moThe("thu_tien");
      } catch (e) {
        toast(e.message);
      }
    });
  }

  // src/tu_van/du_lieu.js
  var ds3 = () => goiHam("tu_van_ds");
  var daGoi = (id) => goiHam("tu_van_da_goi", { p_tu_van_id: id });

  // src/tu_van/nghiep_vu.js
  async function moDs3() {
    const ds4 = await ds3();
    return { cho: ds4.filter((v) => !v.goi_luc), daGoi: ds4.filter((v) => v.goi_luc) };
  }
  var daGoi2 = (id) => daGoi(id);

  // src/tu_van/giao_dien.js
  async function veTuVan() {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const { cho, daGoi: daGoi3 } = await moDs3();
    if (l !== app().luot()) return;
    const dong2 = (v, nut) => `<div class="vr ${nut ? "moi" : "da_dong"}"><i></i><div class="n"><h3>${esc(v.khach.ho_ten)} · ${esc(v.ma_lich)}</h3>
    <span class="mut">${v.la_goi_them ? "Gọi thêm (khách trả thêm)" : "Lần đầu"} · ${nut ? "yêu cầu " + gioVN(v.yeu_cau_luc) : "đã gọi " + gioVN(v.goi_luc)}${v.phan_hoi ? " · " + nhan(PHAN_HOI, v.phan_hoi) : ""}</span></div>
    <div class="p">${nut ? `<a class="btn nho sec" href="tel:${esc(v.khach.so_dien_thoai)}">Gọi</a> <button class="nho" data-g="${v.id}">Đã gọi</button>` : ""}</div></div>`;
    khung().innerHTML = `<div class="hero"><b>Tư vấn kết quả</b><div class="so"><b>${cho.length}</b> khách chờ gọi</div></div>
    <div class="muc"><b>Chờ gọi</b></div>${cho.length ? '<div class="ds">' + cho.map((v) => dong2(v, true)).join("") + "</div>" : '<div class="ds"><div class="ds-trong">Không có khách nào chờ.</div></div>'}
    <div class="muc"><b>Tôi đã gọi</b></div>${daGoi3.length ? '<div class="ds">' + daGoi3.map((v) => dong2(v, false)).join("") + "</div>" : '<p class="mut">Chưa có.</p>'}
    <p class="mut">Khách đánh giá Hài lòng, hoặc không đánh giá trong 24 giờ, thì bác sĩ được tính phần tư vấn.</p>`;
    $$("[data-g]").forEach((n) => n.onclick = async () => {
      if (!await hop({ tieu: "Đã gọi tư vấn cho khách?", nut: "Đã gọi" })) return;
      try {
        await choNut(n, () => daGoi2(n.dataset.g));
        toast("Đã ghi");
        app().moThe("tu_van");
      } catch (e) {
        toast(e.message);
      }
    });
  }

  // src/bao_cao/du_lieu.js
  var mo2 = (thang) => goiHam("bao_cao_mo", { p_thang: thang });
  var khoa = (thang) => goiHam("bao_cao_khoa", { p_thang: thang });

  // src/bao_cao/nghiep_vu.js
  var thangMacDinh = () => dauThang(homNay());
  var doiThang = (thang, lech) => dauThang(thang, lech);
  var moBaoCao = (thang) => mo2(thang);
  var khoaDuoc = (bc, thang) => !bc.da_khoa && thang < thangMacDinh() && coVaiTro("ke_toan", "quan_tri");
  var xemTatCa = () => coVaiTro("to_truong", "ke_toan", "quan_tri");
  var khoa2 = (thang) => khoa(thang);
  function tongTheoVai(tongHop) {
    const t = { thuc_hien: 0, bac_si: 0, benh_vien: 0 };
    tongHop.forEach((x) => {
      t[x.vai] = (t[x.vai] || 0) + Number(x.so_tien);
    });
    return t;
  }

  // src/bao_cao/giao_dien.js
  var _thang = null;
  async function veBaoCao() {
    _thang = _thang || thangMacDinh();
    const l = app().luot();
    khung().innerHTML = `<div class="thang"><button class="sec nho" id="tr" aria-label="Tháng trước">‹</button><b>Tháng ${thangVN(_thang)}</b><button class="sec nho" id="sa" aria-label="Tháng sau">›</button></div><div id="bc">${dangTai()}</div>`;
    $("#tr").onclick = () => {
      _thang = doiThang(_thang, -1);
      veBaoCao();
    };
    $("#sa").onclick = () => {
      _thang = doiThang(_thang, 1);
      veBaoCao();
    };
    const bc = await moBaoCao(_thang);
    if (l !== app().luot()) return;
    const t = tongTheoVai(bc.tong_hop);
    $("#bc").innerHTML = `${bc.da_khoa ? `<div class="uk-alert">Kỳ đã khoá lúc ${gioVN(bc.khoa_luc)}. Số liệu không đổi nữa.</div>` : '<p class="mut">Tính theo lịch giao mẫu về lab trong tháng. Chưa khoá thì số liệu còn đổi.</p>'}
    ${xemTatCa() ? `<div class="kpi"><div><b>${tien(t.thuc_hien)}</b><span>NGƯỜI LẤY MẪU</span></div><div><b>${tien(t.bac_si)}</b><span>BÁC SĨ</span></div><div><b>${tien(t.benh_vien)}</b><span>BỆNH VIỆN</span></div></div>` : ""}
    <div class="muc"><b>Tổng hợp theo người</b></div>
    ${bc.tong_hop.length ? `<div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Người</th><th>Vai</th><th>Số lịch</th><th>Số tiền</th></tr></thead><tbody>
      ${bc.tong_hop.map((x) => `<tr><td>${esc(x.ho_ten || "Bệnh viện")}</td><td>${nhan(VAI_BAO_CAO, x.vai)}</td><td class="n">${x.so_lich}</td><td class="n">${tien(x.so_tien)}</td></tr>`).join("")}</tbody></table></div>` : trong("Chưa có số liệu tháng này")}
    ${bc.chi_tiet.length ? `<details class="card"><summary>Chi tiết từng lịch (${bc.chi_tiet.length} dòng)</summary><div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã lịch</th><th>Tiền XN</th><th>Phí tại nhà</th><th>Người</th><th>Vai</th><th>Được hưởng</th></tr></thead><tbody>
      ${bc.chi_tiet.map((x) => `<tr><td>${esc(x.ma_lich)}</td><td class="n">${tien(x.tien_xet_nghiem)}</td><td class="n">${tien(x.tien_phu_thu)}</td><td>${esc(x.ho_ten || "Bệnh viện")}</td><td>${nhan(VAI_BAO_CAO, x.vai)}</td><td class="n">${tien(x.so_tien)}</td></tr>`).join("")}</tbody></table></div></details>` : ""}
    ${khoaDuoc(bc, _thang) ? '<button class="full" id="khoa">Khoá kỳ báo cáo tháng này</button>' : ""}`;
    if ($("#khoa")) $("#khoa").onclick = async () => {
      if (!await hop({ tieu: "Khoá kỳ tháng " + thangVN(_thang) + "?", noiDung: "<p>Khoá rồi thì số liệu chia tiền tháng này giữ nguyên, không tính lại nữa.</p>", nut: "Khoá kỳ" })) return;
      try {
        await choNut($("#khoa"), () => khoa2(_thang));
        toast("Đã khoá kỳ");
        veBaoCao();
      } catch (e) {
        toast(e.message);
      }
    };
  }

  // src/quan_tri/du_lieu.js
  var dsDichVu = async () => lay(await mayChu().from("dm_dich_vu").select("id, ma_his, ten, nhom, don_gia, can_tu_van, hoat_dong").order("nhom").order("ten"));
  var suaDichVu = async (id, giaTri) => lay(await mayChu().from("dm_dich_vu").update(giaTri).eq("id", id));
  var themDichVu = async (giaTri) => lay(await mayChu().from("dm_dich_vu").insert(giaTri));
  var dsLoi = async () => lay(await mayChu().from("loi_app").select("id, luc, trang, thong_diep").order("luc", { ascending: false }).limit(50));
  var docCauHinh2 = async () => lay(await mayChu().from("cau_hinh_he_thong").select("khoa, gia_tri"));

  // src/quan_tri/nghiep_vu.js
  var dsDichVu2 = () => dsDichVu();
  function kiemDichVu(f) {
    const ten = String(f.ten || "").trim(), ma_his = String(f.ma_his || "").trim().toUpperCase();
    const don_gia = Number(String(f.don_gia || "").replace(/[.,\s]/g, ""));
    if (ten.length < 2) throw new Error("Nhập tên dịch vụ");
    if (!ma_his) throw new Error("Nhập mã dịch vụ trên HIS");
    if (!Number.isInteger(don_gia) || don_gia < 0) throw new Error("Đơn giá là số đồng, không âm");
    if (!["thuong_quy", "tam_soat", "cao_cap"].includes(f.nhom)) throw new Error("Chọn nhóm");
    return { ten, ma_his, don_gia, nhom: f.nhom, hoat_dong: !!(f.hoat_dong && f.hoat_dong.length) };
  }
  var luuDichVu = (id, f) => {
    const g = kiemDichVu(f);
    return id ? suaDichVu(id, g) : themDichVu(g);
  };
  var dsLoi2 = () => dsLoi();
  async function cauHinh() {
    const ds4 = await docCauHinh2();
    const g = Object.fromEntries(ds4.map((x) => [x.khoa, x.gia_tri]));
    return { cheDoThu: g.che_do_thu === "1", kenhOtp: g.otp_kenh === "zalo" ? "Zalo ZNS" : "Mã giả (chưa gửi thật)" };
  }

  // src/quan_tri/giao_dien.js
  var _ds = [];
  async function veQuanTri() {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const [ds4, loi, ch] = await Promise.all([dsDichVu2(), dsLoi2(), cauHinh()]);
    if (l !== app().luot()) return;
    _ds = ds4;
    khung().innerHTML = `<div class="card"><h3>Cấu hình</h3><dl class="dl2"><dt>Chế độ</dt><dd>${ch.cheDoThu ? '<span class="tag amb">Bản thử</span> có nút vào nhanh theo vai' : '<span class="tag grn">Dùng thật</span>'}</dd><dt>Gửi OTP</dt><dd>${esc(ch.kenhOtp)}</dd></dl></div>
    <div class="muc"><b>Bảng giá dịch vụ</b><button class="sec nho" id="them">Thêm</button></div>
    <div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã HIS</th><th>Tên</th><th>Nhóm</th><th>Đơn giá</th><th></th></tr></thead><tbody>
    ${ds4.map((d) => `<tr class="${d.hoat_dong ? "" : "tat"}" data-dv="${d.id}"><td>${esc(d.ma_his)}</td><td>${esc(d.ten)}</td><td>${nhan(NHOM_DV, d.nhom)}</td><td class="n">${tien(d.don_gia)}</td><td>${d.hoat_dong ? "" : '<span class="tag">Tắt</span>'}</td></tr>`).join("")}</tbody></table></div>
    <p class="mut">Bấm một dòng để sửa. Đổi giá chỉ áp dụng cho lịch chốt sau đó; lịch đã chốt giữ giá cũ.</p>
    <div class="muc"><b>Lỗi app gần đây</b><span>${loi.length}</span></div>
    ${loi.length ? '<div class="ds">' + loi.map((x) => `<div class="vr"><i></i><div class="n"><h3>${esc(x.thong_diep)}</h3><span class="mut">${esc(x.trang || "")} · ${gioVN(x.luc)}</span></div></div>`).join("") + "</div>" : '<div class="ds"><div class="ds-trong">Chưa có lỗi nào.</div></div>'}`;
    $("#them").onclick = () => suaDv(null);
    $$("[data-dv]").forEach((r) => r.onclick = () => suaDv(+r.dataset.dv));
  }
  async function suaDv(id) {
    const d = _ds.find((x) => x.id === id) || { hoat_dong: true, nhom: "thuong_quy" };
    const r = await hop({
      tieu: id ? "Sửa dịch vụ" : "Thêm dịch vụ",
      nut: "Lưu",
      noiDung: `<label>Mã HIS<input name="ma_his" value="${esc(d.ma_his || "")}"></label><label>Tên<input name="ten" value="${esc(d.ten || "")}"></label>
      <label>Nhóm<select name="nhom">${Object.entries(NHOM_DV).map(([v, c]) => `<option value="${v}" ${d.nhom === v ? "selected" : ""}>${c}</option>`).join("")}</select></label>
      <label>Đơn giá (đồng)<input name="don_gia" inputmode="numeric" value="${d.don_gia ?? ""}"></label>
      <label class="chon"><input type="checkbox" name="hoat_dong" value="1" ${d.hoat_dong ? "checked" : ""}>Đang dùng</label>`,
      kiem: (f) => {
        try {
          kiemDichVu(f);
          return null;
        } catch (e) {
          return e.message;
        }
      }
    });
    if (!r) return;
    try {
      await luuDichVu(id, r);
      toast("Đã lưu");
      app().moThe("quan_tri");
    } catch (e) {
      toast(e.message);
    }
  }

  // src/khung/giao_dien.js
  var BAN = window.XN_CAU_HINH.BAN;
  var _luot = 0;
  var _the = null;
  var _dem = 0;
  var MAN = {
    lich_cua_toi: () => veLichCuaToi(),
    dat_lich: () => veDatLich(),
    ho_so: () => veHoSo(),
    viec: () => veViec(),
    thu_tien: () => veThuTien(),
    tu_van: () => veTuVan(),
    bao_cao: () => veBaoCao(),
    quan_tri: () => veQuanTri(),
    thong_bao: () => veThongBao()
  };
  window.XNAPP = {
    luot: () => _luot,
    // Vẽ màn con và ghi một bước lịch sử, để phím Back quay về đúng màn trước.
    moMan(f) {
      _luot++;
      history.pushState({ the: _the, con: true }, "");
      window.scrollTo(0, 0);
      return f();
    },
    quayLai() {
      history.back();
    },
    moThe: (ma) => moThe(ma),
    moLich: (id) => window.XNAPP.moMan(() => veChiTiet(id)),
    datDem: (n) => {
      _dem = n;
      veNav();
    },
    async napLaiToi() {
      await napToi();
      veDau();
      veNav();
    },
    baoLoi: (trang, e) => ghiLoi2(trang, e)
  };
  window.addEventListener("popstate", () => {
    _luot++;
    if (_the) veMan();
  });
  function dungKhung() {
    $("#app").innerHTML = `<header><div class="hdr-top"><img class="lg" src="logo.png" alt=""><div class="ten" id="tieu"></div><small>v${esc(BAN)}</small></div></header>
    <main id="nd" tabindex="-1"></main><nav id="nav" aria-label="Các mục chính"></nav>`;
  }
  function veDau() {
    const ten = tenHienThi();
    $("#tieu").innerHTML = `Xét nghiệm tại nhà<small>BVĐK Cao su Dầu Tiếng${ten ? " · " + esc(ten) : ""}</small>`;
  }
  function veNav() {
    const nav = $("#nav");
    if (!nav) return;
    const ds4 = dsThe();
    nav.className = ds4.length > 4 ? "gon" : "";
    nav.innerHTML = ds4.map((t) => `<button data-t="${t.ma}" class="${t.ma === _the ? "on" : ""}" aria-current="${t.ma === _the ? "page" : "false"}">
    ${hinh(t.hinh)}<span>${esc(t.chu)}</span>${t.ma === "thong_bao" && _dem ? `<b class="dem">${_dem}</b>` : ""}</button>`).join("");
    $$("#nav button").forEach((b) => b.onclick = () => moThe(b.dataset.t));
  }
  function moThe(ma) {
    _the = ma;
    _luot++;
    history.replaceState({ the: ma }, "");
    veNav();
    window.scrollTo(0, 0);
    veMan();
  }
  function veMan() {
    const f = MAN[_the];
    if (!f) return;
    Promise.resolve(f()).catch((e) => {
      ghiLoi2(_the, e);
      if (khung()) khung().innerHTML = baoLoi(e);
    });
  }
  function veDangNhap(kieu = "moi") {
    $("#app").innerHTML = `<div class="dn">
    <div class="dn-dau"><img src="logo.png" alt="" width="64" height="64"><h1>Xét nghiệm tại nhà</h1><p>Bệnh viện Đa khoa Cao su Dầu Tiếng</p></div>
    <div class="dn-the card">
      <div class="uk-seg" role="tablist"><button class="${kieu === "moi" ? "uk-on" : ""}" data-k="moi">Đăng ký mới</button><button class="${kieu === "lai" ? "uk-on" : ""}" data-k="lai">Đã đăng ký</button></div>
      <div id="dn-than"></div>
    </div>
    ${cheDoThu() ? `<div class="dn-thu card"><b>Bản thử: vào nhanh theo vai</b><p class="mut">Dữ liệu giả, chỉ để bấm thử. Khi dùng thật sẽ tắt phần này.</p>
      <div class="chips">${VAI_THU.map(([v, c]) => `<button class="chip" data-v="${v}">${esc(c)}</button>`).join("")}</div></div>` : ""}
    <p class="dn-chan mut">Phiên bản ${esc(BAN)}</p></div><div id="toast" role="status"></div>`;
    $$(".uk-seg button").forEach((b) => b.onclick = () => veDangNhap(b.dataset.k));
    $$("[data-v]").forEach((b) => b.onclick = () => choNut(b, async () => {
      try {
        await vaoThu(b.dataset.v);
        vaoApp();
      } catch (e) {
        toast(e.message);
      }
    }));
    if (kieu === "moi") veBuocSdt();
    else veDangNhapLai();
  }
  function veBuocSdt() {
    $("#dn-than").innerHTML = `<form id="f1"><label>Số điện thoại<input name="sdt" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xx xxx xxx" required></label>
    <p class="mut">Bệnh viện gửi mã xác nhận 6 số qua Zalo tới số này.</p><div id="loi"></div><button class="full">Gửi mã</button></form>`;
    $("#f1").onsubmit = (ev) => {
      ev.preventDefault();
      const nut = $("#f1 button");
      choNut(nut, async () => {
        try {
          const r = await guiMa(ev.target.sdt.value);
          veBuocMa(r);
        } catch (e) {
          $("#loi").innerHTML = baoLoi(e);
        }
      });
    };
  }
  function veBuocMa({ sdt, kenh, maThu }) {
    $("#dn-than").innerHTML = `<form id="f2"><p>Mã đã gửi ${kenh === "zalo" ? "qua Zalo" : ""} tới <b>${esc(sdt)}</b>.</p>
    ${maThu ? `<div class="uk-alert">Bản thử chưa gửi Zalo thật. Mã thử: <b>${esc(maThu)}</b></div>` : ""}
    <label>Mã xác nhận<input name="ma" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 số" required></label>
    <div id="loi"></div><button class="full">Xác nhận</button><button type="button" class="full sec" id="doiso">Đổi số điện thoại</button></form>`;
    $("#doiso").onclick = veBuocSdt;
    $("#f2").onsubmit = (ev) => {
      ev.preventDefault();
      choNut($("#f2 button"), async () => {
        try {
          await xacNhanMa(sdt, ev.target.ma.value);
          vaoApp();
        } catch (e) {
          $("#loi").innerHTML = baoLoi(e);
        }
      });
    };
  }
  function veDangNhapLai() {
    $("#dn-than").innerHTML = `<form id="f3"><label>Số điện thoại hoặc mã lịch<input name="dd" autocomplete="username" placeholder="0900000001 hoặc XN2612-00001" required></label>
    <label>Ngày sinh<input name="ns" inputmode="numeric" placeholder="ngày/tháng/năm, ví dụ 15/03/1985" required></label>
    <div id="loi"></div><button class="full">Đăng nhập</button></form>`;
    $("#f3").onsubmit = (ev) => {
      ev.preventDefault();
      choNut($("#f3 button"), async () => {
        try {
          await dangNhapLai(ev.target.dd.value, ev.target.ns.value);
          vaoApp();
        } catch (e) {
          $("#loi").innerHTML = baoLoi(e);
        }
      });
    };
  }
  async function veThongBao() {
    const l = _luot;
    khung().innerHTML = dangTai();
    const { ds: ds4, chuaDoc } = await moThongBao();
    if (l !== _luot) return;
    window.XNAPP.datDem(chuaDoc);
    khung().innerHTML = `<div class="muc"><b>Thông báo</b><span>${chuaDoc ? chuaDoc + " chưa đọc" : ""}</span></div>` + (ds4.length ? '<div class="ds">' + ds4.map((t) => `<div class="vr ${t.da_doc ? "da_dong" : "moi"}" data-tb="${t.id}" data-l="${t.lich_dat_id || ""}">
      <i></i><div class="n"><h3>${esc(t.tieu_de)}</h3><span class="mut">${esc(t.noi_dung)}</span></div><div class="p"><span>${gioVN(t.tao_luc)}</span></div></div>`).join("") + "</div>" : trong("Chưa có thông báo"));
    $$("[data-tb]").forEach((r) => r.onclick = async () => {
      if (r.classList.contains("moi")) {
        try {
          await daDoc(r.dataset.tb);
          window.XNAPP.datDem(Math.max(0, _dem - 1));
        } catch (_) {
        }
      }
      if (r.dataset.l) window.XNAPP.moLich(r.dataset.l);
      else r.className = "vr da_dong";
    });
  }
  function vaoApp() {
    dungKhung();
    veDau();
    const dauTrang = document.createElement("div");
    dauTrang.id = "toast";
    dauTrang.setAttribute("role", "status");
    if (!$("#toast")) document.body.append(dauTrang);
    _the = theDau();
    veNav();
    veMan();
    $(".hdr-top").insertAdjacentHTML("beforeend", `<button class="thoat" id="thoat" aria-label="Đăng xuất">${hinh("thoat")}</button>`);
    $("#thoat").onclick = async () => {
      if (!confirm("Đăng xuất khỏi app?")) return;
      await thoat();
      _the = null;
      veDangNhap("lai");
    };
    moThongBao().then((r) => window.XNAPP.datDem(r.chuaDoc)).catch(() => {
    });
  }
  window.addEventListener("error", (e) => ghiLoi2("window", e.error || e.message));
  window.addEventListener("unhandledrejection", (e) => ghiLoi2("promise", e.reason));
  document.addEventListener("DOMContentLoaded", async () => {
    try {
      const { daDangNhap } = await khoiDong(window.XN_CAU_HINH);
      if (daDangNhap) vaoApp();
      else veDangNhap("moi");
    } catch (e) {
      $("#app").innerHTML = baoLoi(e);
    }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {
    });
  });
})();
