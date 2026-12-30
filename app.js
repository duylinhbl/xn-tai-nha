// TỰ SINH từ src/ bằng tools/thu_gon.sh — ĐỪNG SỬA TỆP NÀY, sửa trong src/
(() => {
  // src/chung/may_chu.js
  var _sb = null;
  var ketNoi = (cfg) => {
    _sb = globalThis.supabase.createClient(cfg.URL, cfg.KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "xn_phien" } });
    return _sb;
  };
  var mayChu = () => _sb;
  var _sbNguon = null;
  var moMayChuNguon = (cfg) => {
    _sbNguon = globalThis.supabase.createClient(
      cfg.URL,
      cfg.KEY,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "xn_phien_nguon" } }
    );
    return _sbNguon;
  };
  var mayChuNguon = () => _sbNguon;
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
  var dangNhapMayQuen = (soDienThoai, maMay) => goiDichVu("dang-nhap-khach", { so_dien_thoai: soDienThoai, ma_may: maMay });
  var KHOA_MAY = "xn_may_quen";
  var docBangMay = () => {
    try {
      return JSON.parse(localStorage.getItem(KHOA_MAY) || "{}") || {};
    } catch (_) {
      return {};
    }
  };
  var ghiBangMay = (b) => {
    try {
      localStorage.setItem(KHOA_MAY, JSON.stringify(b));
    } catch (_) {
    }
  };
  var docMaMay = (sdt) => docBangMay()[sdt] || null;
  var luuMaMay = (sdt, maMay) => {
    const b = docBangMay();
    b[sdt] = maMay;
    ghiBangMay(b);
  };
  var xoaMaMay = (sdt) => {
    const b = docBangMay();
    delete b[sdt];
    ghiBangMay(b);
  };
  var dangNhapThu = (vaiTro) => goiDichVu("dang-nhap-thu", { vai_tro: vaiTro });
  async function dangNhapNguonNhanVien(cfgNguon, email, matKhau) {
    const r = lay(await moMayChuNguon(cfgNguon).auth.signInWithPassword({ email, password: matKhau }));
    return r.session.access_token;
  }
  async function dangXuatNguonNhanVien() {
    const sb = mayChuNguon();
    if (!sb) return;
    await sb.auth.signOut({ scope: "local" });
  }
  var doiPhienNhanVien = (maTruyCap) => goiDichVu("dang-nhap-nhan-vien", { phien_nguon: maTruyCap });
  var kiemLaiNhanVien = () => goiDichVu("nhan-vien-kiem-lai", {});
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
  var VAI_TRO = {
    cham_soc: "Chăm sóc khách hàng",
    to_truong: "Tổ trưởng xét nghiệm",
    lay_mau: "Người lấy mẫu",
    nhan_mau: "Nhận mẫu tại lab",
    bac_si: "Bác sĩ tư vấn",
    ke_toan: "Kế toán",
    quan_tri: "Quản trị"
  };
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
    sua: "Sửa",
    goi_them_bac_si: "Gọi thêm bác sĩ",
    huy_goi_them_bac_si: "Hủy gọi thêm bác sĩ"
  };
  var PHAN_HOI = { hai_long: "Hài lòng", chua_hai_long: "Chưa hài lòng", khong_tuong_tac: "Không đánh giá" };
  var HINH_THUC_TU_VAN = { goi: "Gọi điện", nhan: "Nhắn tin", video: "Gọi video" };
  var TRANG_THAI_TU_VAN = { cho_thanh_toan: "Chờ trả tiền gọi thêm", cho_goi: "Chờ bác sĩ gọi", da_tu_van: "Đã tư vấn", khong_lien_lac: "Không liên lạc được", huy: "Đã hủy" };
  var nhan = (bang, ma) => bang && bang[ma] || ma || "";

  // src/khung/nghiep_vu.js
  function chuanSdt(s) {
    let d = String(s || "").replace(/[\s.()-]/g, "");
    if (d.startsWith("+84")) d = "0" + d.slice(3);
    else if (d.startsWith("84") && d.length === 11) d = "0" + d.slice(2);
    return /^0[35789]\d{8}$/.test(d) ? d : null;
  }
  var _cauHinh = {};
  var _cfg = {};
  var cheDoThu = () => _cauHinh.che_do_thu === "1";
  async function khoiDong(cfg) {
    _cfg = cfg;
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
  async function tiepTuc(sdtNhap) {
    const sdt = chuanSdt(sdtNhap);
    if (!sdt) throw new Error("Số điện thoại không hợp lệ");
    const maMay = docMaMay(sdt);
    if (maMay) {
      try {
        const r2 = await dangNhapMayQuen(sdt, maMay);
        await datPhien(r2.phien);
        await napToi();
        return { daVao: true };
      } catch (e) {
        if (/quá 5 lần/.test(e.message || "")) throw e;
        xoaMaMay(sdt);
      }
    }
    const r = await guiOtp(sdt);
    return { daVao: false, sdt, kenh: r.kenh, maThu: r.ma_thu || null };
  }
  async function xacNhanMa(sdt, ma) {
    if (!/^\d{6}$/.test(String(ma || "").trim())) throw new Error("Mã gồm 6 chữ số");
    const r = await xacNhanOtp(sdt, String(ma).trim());
    await datPhien(r.phien);
    if (r.ma_may) luuMaMay(sdt, r.ma_may);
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
  function emailNhanVien(sdtNhap) {
    let so = String(sdtNhap || "").replace(/\D/g, "");
    if (so.startsWith("84") && so.length === 11) so = "0" + so.slice(2);
    if (!/^0\d{9}$/.test(so)) throw new Error("Số điện thoại phải đủ 10 chữ số");
    return so + "@bv.local";
  }
  var mayChuXacThucNhanVien = () => ({ URL: _cauHinh.nv_xac_thuc_url || _cfg.URL, KEY: _cauHinh.nv_xac_thuc_key || _cfg.KEY });
  var laSaiMatKhau = (e) => e && (e.ma === "invalid_credentials" || /invalid login credentials/i.test(e.message || ""));
  async function dangNhapNhanVien(sdtNhap, matKhau) {
    const email = emailNhanVien(sdtNhap);
    if (!matKhau) throw new Error("Chưa nhập mật khẩu");
    let maTruyCap;
    try {
      maTruyCap = await dangNhapNguonNhanVien(mayChuXacThucNhanVien(), email, matKhau);
    } catch (e) {
      if (laSaiMatKhau(e)) throw new Error("Số điện thoại hoặc mật khẩu không đúng");
      if (e && e.ma === "over_request_rate_limit") throw new Error("Sai quá số lần. Thử lại sau");
      throw new Error("Không kết nối được máy chủ Quản lý hành chính");
    }
    try {
      const r = await doiPhienNhanVien(maTruyCap);
      await datPhien(r.phien);
    } finally {
      try {
        await dangXuatNguonNhanVien();
      } catch (_) {
      }
    }
    const t = await napToi();
    if (!t.nhan_vien) {
      await thoat();
      throw new Error("Tài khoản chưa được cấp quyền");
    }
    return t;
  }
  async function kiemLaiNhanVien2() {
    if (!toi().nhan_vien) return { conQuyen: true };
    let r;
    try {
      r = await kiemLaiNhanVien();
    } catch (_) {
      return { conQuyen: true };
    }
    if (r.con_quyen === false) {
      await thoat();
      return { conQuyen: false, thongDiep: r.thong_diep || "Tài khoản không còn quyền xét nghiệm tại nhà" };
    }
    const vaiMoi = (r.vai || []).slice().sort().join(), vaiCu = (toi().vai_tro || []).slice().sort().join();
    if (!r.bo_qua && vaiMoi !== vaiCu) {
      await napToi();
      return { conQuyen: true, doiVai: true };
    }
    return { conQuyen: true };
  }
  var laNhanVien = () => !!toi().nhan_vien;
  async function thoat() {
    await dangXuat();
    datToi(null);
  }
  var THE_KET_QUA = { ma: "ket_qua", chu: "Kết quả", hinh: "ong" };
  function dsThe(t = toi()) {
    if (!t.nhan_vien) {
      if (!t.khach_hang) return [THE_KET_QUA, { ma: "thong_bao", chu: "Thông báo", hinh: "chuong" }, { ma: "ho_so", chu: "Hồ sơ", hinh: "nguoi" }];
      return [
        { ma: "lich_cua_toi", chu: "Lịch của tôi", hinh: "lich" },
        { ma: "dat_lich", chu: "Đặt lịch", hinh: "cong" },
        THE_KET_QUA,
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
  function dinhDangKhiGo(s) {
    const v = String(s || "");
    if (/[/.-]/.test(v)) return v.replace(/[^\d/.-]/g, "").replace(/[.-]/g, "/").replace(/\/{2,}/g, "/").slice(0, 10);
    const so = v.replace(/\D/g, "").slice(0, 8);
    return [so.slice(0, 2), so.slice(2, 4), so.slice(4)].filter(Boolean).join("/");
  }
  function tachNgay(s) {
    const v = String(s || "").trim();
    const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/) || v.match(/^(\d{2})(\d{2})(\d{4})$/);
    return m ? { d: +m[1], mo: +m[2], y: +m[3] } : null;
  }
  function loiNgaySinh(s, nay = homNay()) {
    const v = String(s || "").trim();
    if (!v) return "Chưa nhập ngày sinh";
    const p = tachNgay(v);
    if (!p || p.mo < 1 || p.mo > 12) return "Ngày sinh không hợp lệ";
    const cuoiThang = new Date(Date.UTC(p.y, p.mo, 0)).getUTCDate();
    if (p.d < 1 || p.d > cuoiThang) return "Ngày sinh không hợp lệ";
    const iso = `${p.y}-${hai(p.mo)}-${hai(p.d)}`;
    if (iso > nay || p.y < +nay.slice(0, 4) - 120) return "Ngày sinh không hợp lệ";
    return "";
  }
  function docNgayVN(s) {
    const p = tachNgay(s);
    if (!p) return null;
    const { d, mo: mo4, y } = p, t = new Date(Date.UTC(y, mo4 - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo4 - 1 || t.getUTCDate() !== d) return null;
    return `${y}-${hai(mo4)}-${hai(d)}`;
  }
  var tuoi = (ngaySinh, nay = homNay()) => {
    if (!ngaySinh) return null;
    const [y, m, d] = ngaySinh.split("-").map(Number), [Y, M, D] = nay.split("-").map(Number);
    return Y - y - (M < m || M === m && D < d ? 1 : 0);
  };
  var tien = (n) => Math.round(Number(n) || 0).toLocaleString("vi-VN") + " đ";

  // src/chung/khung.js
  var $ = (s, goc = document) => goc.querySelector(s);
  var $$ = (s, goc = document) => [...goc.querySelectorAll(s)];
  var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var khung = () => document.querySelector("#nd");
  var baoLoi = (e) => `<div class="uk-alert loi" role="alert">${esc(e && e.message || e)}</div>`;
  var dangTai = () => '<div class="ds"><div class="uk-skel"></div><div class="uk-skel"></div><div class="uk-skel"></div></div>';
  var trong = (tieu, chu = "") => `<div class="uk-empty"><b>${esc(tieu)}</b>${esc(chu)}</div>`;
  function ganONgay(o) {
    if (!o) return;
    o.addEventListener("input", () => {
      const v = dinhDangKhiGo(o.value);
      if (v !== o.value) {
        o.value = v;
        o.setSelectionRange(v.length, v.length);
      }
    });
  }
  var oNgaySinh = (ten, giaTri = "") => `<label>Ngày sinh<input name="${ten}" inputmode="numeric" autocomplete="bday" maxlength="10" placeholder="ddmmyyyy" value="${esc(giaTri)}" required></label>`;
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
    if (ho_ten.length < 2) throw new Error("Chưa nhập họ tên");
    const loiNs = loiNgaySinh(f.ngay_sinh);
    if (loiNs) throw new Error(loiNs);
    const ngay_sinh = docNgayVN(f.ngay_sinh);
    if (!["nam", "nu"].includes(f.gioi_tinh)) throw new Error("Chọn giới tính");
    const so_cccd = String(f.so_cccd || "").replace(/\s/g, "");
    if (!/^\d{12}$/.test(so_cccd)) throw new Error("Số CCCD gồm 12 chữ số");
    const dia_chi = String(f.dia_chi || "").trim();
    if (dia_chi.length < 5) throw new Error("Chưa nhập địa chỉ");
    if (!f.dong_y || !f.dong_y.length) throw new Error("Chưa đồng ý điều khoản");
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
    if (dia_chi_lay_mau.length < 5) throw new Error("Chưa nhập địa chỉ lấy mẫu");
    const { tu, den } = khoangNgayHen();
    if (!f.ngay_hen || f.ngay_hen < tu || f.ngay_hen > den) throw new Error("Ngày hẹn không hợp lệ");
    if (!["sang", "chieu"].includes(f.buoi_hen)) throw new Error("Chọn buổi");
    const tra_loi = gomTraLoi(f, dm.cau_hoi);
    const thieu = dm.cau_hoi.find((c) => c.la_bat_buoc && conTrong(tra_loi.find((t) => t.cau_hoi_id === c.id).tra_loi));
    if (thieu) throw new Error("Chưa trả lời câu " + thieu.thu_tu);
    const mau = tra_loi.find((t) => Array.isArray(t.tra_loi) && t.tra_loi.includes("Không có") && t.tra_loi.length > 1);
    if (mau) throw new Error("Câu " + dm.cau_hoi.find((c) => c.id === mau.cau_hoi_id).thu_tu + ': "Không có" không chọn kèm mục khác');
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
  var tamTinh = (ids, ds4) => ds4.filter((d) => ids.includes(d.id)).reduce((s, d) => s + Number(d.gia), 0);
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
    <div class="muc"><b>Đang làm</b></div>${dang.length ? '<div class="ds">' + dang.map((x) => dongLich(x, { hienKhach: false })).join("") + "</div>" : trong("Không có")}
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
    <form id="fh" class="card form">
      <label>Họ và tên<input name="ho_ten" autocomplete="name" value="${esc(h.ho_ten || "")}" required></label>
      ${oNgaySinh("ngay_sinh", ngayVN(h.ngay_sinh))}
      <fieldset><legend>Giới tính</legend>${Object.entries(GIOI_TINH).map(([v, c]) => `<label class="chon"><input type="radio" name="gioi_tinh" value="${v}" ${h.gioi_tinh === v ? "checked" : ""}>${c}</label>`).join("")}</fieldset>
      <label>Số CCCD<input name="so_cccd" inputmode="numeric" maxlength="12" value="${esc(h.so_cccd || "")}" required></label>
      <label>Địa chỉ<textarea name="dia_chi" rows="2" autocomplete="street-address" required>${esc(h.dia_chi || "")}</textarea></label>
      <details class="dieu-khoan"${laMoi ? " open" : ""}><summary>Điều khoản xử lý dữ liệu (bản ${esc(dm.dieu_khoan.phien_ban)})</summary><p>${esc(dm.dieu_khoan.noi_dung)}</p></details>
      <label class="chon"><input type="checkbox" name="dong_y" value="1" ${laMoi ? "" : "checked"}>Tôi đã đọc và đồng ý</label>
      <div id="loi"></div><button class="full">${laMoi ? "Lưu và tiếp tục" : "Lưu hồ sơ"}</button></form>`;
    ganONgay($("#fh [name=ngay_sinh]"));
    $("#fh").onsubmit = (ev) => {
      ev.preventDefault();
      const f = docForm(ev.target);
      choNut($("#fh button"), async () => {
        try {
          await luuHoSo2(kiemHoSo(f, dm.dieu_khoan.id));
          await app().napLaiToi();
          toast("Đã lưu");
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
      <div class="card"><h3>2. Câu hỏi sức khỏe</h3>${dm.cau_hoi.map(cauHoi).join("")}</div>
      <div class="card"><h3>3. Xét nghiệm muốn làm</h3>
        ${nhomDichVu(dm.dich_vu).map((g) => `<details class="nhom"><summary>${nhan(NHOM_DV, g.nhom)} (${g.ds.length})</summary>${g.ds.map((d) => `<label class="chon dv"><input type="checkbox" name="dich_vu" value="${d.id}"><span>${esc(d.ten)}</span><b>${tien(d.gia)}</b></label>`).join("")}</details>`).join("")}
        <div class="tam-tinh">Tạm tính: <b id="tt">0 đ</b></div></div>
      <div class="card"><label>Ghi chú cho bệnh viện<textarea name="ghi_chu" rows="2"></textarea></label></div>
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
          toast("Đã gửi. Mã lịch " + r.ma_lich);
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
  var tuVanYeuCau = (id, dongYTraThem, bacSi, hinhThuc, cauHoi) => goiHam("tu_van_yeu_cau", { p_lich_dat_id: id, p_dong_y_tra_them: dongYTraThem, p_bac_si: bacSi, p_hinh_thuc: hinhThuc, p_cau_hoi: cauHoi });
  var tuVanHuy = (tuVanId) => goiHam("tu_van_huy", { p_tu_van_id: tuVanId });
  var gioHanhChinh = () => goiHam("gio_hanh_chinh");
  var dsBacSi = () => goiHam("bac_si_ds");
  var chuyenTuVan = (tuVanId, bacSi) => goiHam("tu_van_chuyen", { p_tu_van_id: tuVanId, p_bac_si: bacSi });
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
    if (ct.la_cua_toi && ct.co_ket_qua && !ct.tu_van.some(tuVanDangMo)) b.push("tu_van");
    if (ct.la_cua_toi && ct.tu_van.some((v) => duocDanhGia(v))) b.push("phan_hoi");
    if (ct.la_cua_toi && ct.tu_van.some((v) => v.trang_thai === "cho_thanh_toan")) b.push("huy_goi_them");
    if (HUY_DUOC.includes(tt) && (ct.la_cua_toi || co(t, "cham_soc", "to_truong"))) b.push("huy");
    return b;
  }
  var xemSucKhoeDuoc = (ct, t = toi()) => ct.la_cua_toi || ct.la_viec_toi || co(t, "cham_soc");
  var laNhanVien2 = (t = toi()) => !!t.nhan_vien;
  function dichVuTheoGiaiDoan(ct) {
    const g = { khach_chon: [], du_kien: [], chot: [] };
    ct.dich_vu.forEach((d) => g[d.giai_doan].push(d));
    return { ...g, hienTai: g.chot.length ? "chot" : g.du_kien.length ? "du_kien" : "khach_chon" };
  }
  var tongGia = (ds4) => ds4.reduce((s, d) => s + Number(d.gia || 0), 0);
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
    if (s.length < 3) throw new Error("Chưa nhập lý do");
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
    if (!anh) throw new Error("Chưa ký");
    const p = await taiChuKy(id, anh);
    return khachXacNhan(id, "ky_tren_may_nv", p);
  }
  var thuTien2 = (id, hinhThuc) => thuTien(id, hinhThuc);
  var layMau2 = (id) => layMau(id);
  var giaoMau2 = (id) => giaoMau(id);
  function nhanMau2(id, maBn) {
    const m = String(maBn || "").trim().toUpperCase();
    if (m.length < 3) throw new Error("Chưa nhập mã bệnh nhân HIS");
    return nhanMau(id, m);
  }
  var huy2 = (id, lyDo) => huy(id, canLyDo(lyDo));
  var BAC_SI_NAO_CUNG_DUOC = "";
  var CAU_HOI_TOI_DA = 1e3;
  var tuVanDangMo = (v) => v.trang_thai === "cho_thanh_toan" || v.trang_thai === "cho_goi";
  var duocDanhGia = (v, nay = /* @__PURE__ */ new Date()) => v.trang_thai === "da_tu_van" && !v.phan_hoi && (!v.han_phan_hoi || new Date(v.han_phan_hoi) > nay);
  function kiemNhoTuVan(f) {
    if (!HINH_THUC_TU_VAN[f.hinh_thuc]) throw new Error("Chọn hình thức liên hệ");
    const cauHoi = String(f.cau_hoi || "").trim();
    if (cauHoi.length > CAU_HOI_TOI_DA) throw new Error("Câu hỏi tối đa " + CAU_HOI_TOI_DA + " ký tự");
    return { bacSi: f.bs || null, hinhThuc: f.hinh_thuc, cauHoi: cauHoi || null };
  }
  function nhoTuVan(id, f, dongY = false) {
    const g = kiemNhoTuVan(f);
    return tuVanYeuCau(id, dongY, g.bacSi, g.hinhThuc, g.cauHoi);
  }
  var dsBacSi2 = () => dsBacSi();
  var gioHanhChinh2 = () => gioHanhChinh();
  var huyGoiThem = (ct) => tuVanHuy(ct.tu_van.find((v) => v.trang_thai === "cho_thanh_toan").id);
  var trangThaiTuVan = (v) => TRANG_THAI_TU_VAN[v.trang_thai] || v.trang_thai;
  var chuyenTuVanDuoc = (v, t = toi()) => v.trang_thai === "cho_goi" && co(t, "to_truong", "quan_tri");
  var chuyenTuVan2 = (tuVanId, bacSi) => chuyenTuVan(tuVanId, bacSi || null);
  var khoanGoiThemCho = (ct) => ct.thanh_toan.find((t) => t.la_goi_them_bac_si && t.trang_thai === "cho_xac_nhan");
  var phanHoi = (tuVanId, kq) => tuVanPhanHoi(tuVanId, kq);

  // src/lich_dat/giao_dien.js
  var conMoi2 = (l) => l === app().luot();
  var _loai = null;
  async function veViec() {
    const ds4 = dsLoai();
    if (!ds4.length) {
      khung().innerHTML = trong("Chưa được cấp vai");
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
    $("#dsv").innerHTML = `<div class="muc"><b>${esc(chu)}</b><span>${lich.length} lịch</span></div>` + (lich.length ? '<div class="ds">' + lich.map((x) => dongLich(x)).join("") + "</div>" : '<div class="ds"><div class="ds-trong">Không có</div></div>');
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
      khung().innerHTML = `<button class="sec lui" id="lui">${hinh("lui")} Quay lại</button>${baoLoi(ct ? ct.loi : "Không có lịch này")}`;
      $("#lui").onclick = () => app().quayLai();
      return;
    }
    const buoc = buocDuocLam(ct), nv = laNhanVien2(), td = tienDo(ct), dv = dichVuTheoGiaiDoan(ct), k = ct.khach || {}, kc = ct.khach_ct || {};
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
      tu_van: ["Nhờ bác sĩ tư vấn", "phu"],
      phan_hoi: ["Đánh giá cuộc tư vấn", "chinh"],
      huy_goi_them: ["Hủy gọi thêm bác sĩ", "phu"],
      huy: ["Hủy lịch", "nguy"]
    };
    const dongDv = (ds4) => ds4.length ? '<ul class="dv-ds">' + ds4.map((d) => `<li><span>${esc(d.ten)}</span><b>${tien(d.gia)}</b></li>`).join("") + "</ul>" : '<p class="mut">Chưa có</p>';
    const tenGd = { khach_chon: "Khách chọn khi đăng ký", du_kien: "Dịch vụ dự kiến", chot: "Đã chốt tại nhà" + (ct.la_khoa_dich_vu ? " · đã khoá" : "") };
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
      ${xemSucKhoeDuoc(ct) ? `<button class="sec nho" id="sk">${hinh("khoa")} Xem câu trả lời sức khỏe</button><div id="skd"></div>` : ""}</div>` : `<div class="card"><button class="sec nho" id="sk">Câu trả lời sức khỏe</button><div id="skd"></div></div>`}
    ${ct.ghi_chu_khach || ct.ghi_chu_cham_soc ? `<div class="card"><h3>Ghi chú</h3>${ct.ghi_chu_khach ? `<p><span class="mut">Khách:</span> ${esc(ct.ghi_chu_khach)}</p>` : ""}${ct.ghi_chu_cham_soc ? `<p><span class="mut">Chăm sóc:</span> ${esc(ct.ghi_chu_cham_soc)}</p>` : ""}</div>` : ""}
    <div class="card"><h3>Dịch vụ xét nghiệm</h3>
      ${["chot", "du_kien", "khach_chon"].filter((g) => dv[g].length || g === dv.hienTai).map((g) => `<div class="gd ${g === dv.hienTai ? "" : "cu"}"><div class="gd-ten">${tenGd[g]}</div>${dongDv(dv[g])}</div>`).join("")}
      ${Number(ct.tien_xet_nghiem) ? `<dl class="tien"><dt>Tổng cộng</dt><dd><b>${tien(ct.tong_tien)}</b></dd></dl>` : ""}</div>
    ${ct.thanh_toan.length ? `<div class="card"><h3>Thanh toán</h3>${ct.thanh_toan.map((t) => `<div class="dong"><span>${nhan(HINH_THUC, t.hinh_thuc)} · ${gioVN(t.thu_luc)}</span><b>${tien(t.so_tien)}</b><span class="tag ${t.trang_thai === "da_xac_nhan" ? "grn" : "amb"}">${nhan(TRANG_THAI_TIEN, t.trang_thai)}</span></div>`).join("")}</div>` : ""}
    ${ct.trang_thai === "da_chot_dv" && ct.la_cua_toi ? veKhungQr(ct) : ""}
    ${ct.la_cua_toi && khoanGoiThemCho(ct) ? veKhungQrGoiThem(ct, khoanGoiThemCho(ct)) : ""}
    ${ct.tu_van.length ? `<div class="card"><h3>Tư vấn</h3>${ct.tu_van.map((v) => veDongTuVan(v)).join("")}</div>` : ""}
    <div class="card"><h3>Kết quả</h3>${ct.ket_qua.length ? ct.ket_qua.map((p) => `<div class="dong"><span>Phiếu ngày ${ngayVN(p.ngay_ket_qua)}</span></div>`).join("") : '<p class="mut">Chưa có</p>'}</div>
    ${nv ? `<details class="card nk"><summary>Nhật ký (${ct.nhat_ky.length})</summary><ol>${ct.nhat_ky.map((g) => `<li><b>${esc(nhan(HANH_DONG, g.hanh_dong))}</b> · ${esc(g.nguoi)} · ${gioVN(g.luc)}${g.ghi_chu ? `<div class="mut">${esc(g.ghi_chu)}</div>` : ""}</li>`).join("")}</ol></details>` : ""}`;
    $("#lui").onclick = () => app().quayLai();
    $$("[data-chuyen]").forEach((n) => n.onclick = async () => {
      const bacSi = await chonBacSi("Chuyển ca tư vấn " + ct.ma_lich, false);
      if (bacSi === null) return;
      try {
        await choNut(n, () => chuyenTuVan2(n.dataset.chuyen, bacSi));
        toast("Đã chuyển ca");
        veChiTiet(id);
      } catch (e) {
        toast(e.message);
      }
    });
    if ($("#sk")) $("#sk").onclick = () => choNut($("#sk"), async () => {
      try {
        const ds4 = await xemSucKhoe(id);
        $("#skd").innerHTML = `<dl class="sk">${ds4.map((c) => `<dt>${c.thu_tu}. ${esc(c.noi_dung)}</dt><dd>${esc(docTraLoi(c.tra_loi)) || '<span class="mut">Không trả lời</span>'}</dd>`).join("")}</dl>`;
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
    <dl class="dl2"><dt>Số tiền</dt><dd><b>${tien(ct.tong_tien)}</b></dd><dt>Nội dung</dt><dd><b>${esc(noiDungChuyenKhoan(ct))}</b></dd></dl></div>`;
  }
  function veKhungQrGoiThem(ct, kt) {
    return `<div class="card qr"><h3>Gọi thêm bác sĩ ${tien(kt.so_tien)}</h3>
    <div class="qr-o" aria-label="Chỗ hiện mã QR">QR</div>
    <dl class="dl2"><dt>Số tiền</dt><dd><b>${tien(kt.so_tien)}</b></dd><dt>Nội dung</dt><dd><b>${esc(noiDungChuyenKhoan(ct))} BS</b></dd></dl></div>`;
  }
  function veDongTuVan(v) {
    const kln = v.lan_khong_lien_lac || [];
    return `<div class="dong"><span>${v.la_goi_them ? "Gọi thêm" : "Lần đầu"} · ${esc(v.bac_si || "Bác sĩ nào cũng được")} · ${esc(nhan(HINH_THUC_TU_VAN, v.hinh_thuc))}</span>
    <span>${esc(trangThaiTuVan(v))}${v.goi_luc ? " " + gioVN(v.goi_luc) : ""}</span>${v.phan_hoi ? `<span class="tag">${nhan(PHAN_HOI, v.phan_hoi)}</span>` : ""}${Number(v.tien_goi_them) ? `<b>${tien(v.tien_goi_them)}</b>` : ""}${chuyenTuVanDuoc(v) ? `<button class="sec nho" data-chuyen="${v.id}">Chuyển bác sĩ</button>` : ""}</div>
    ${v.trang_thai === "khong_lien_lac" ? `<p class="mut">Đã gọi ${kln.length} lần: ${kln.map(gioVN).join(", ")}</p>` : ""}
    ${v.cau_hoi ? `<p class="mut">Câu hỏi: ${esc(v.cau_hoi)}</p>` : ""}`;
  }
  var chonDichVu = (dm, chon) => {
    const g = {};
    dm.forEach((d) => (g[d.nhom] = g[d.nhom] || []).push(d));
    return ["thuong_quy", "tam_soat", "cao_cap"].filter((n) => g[n]).map((n) => `<details class="nhom" open><summary>${nhan(NHOM_DV, n)}</summary>
    ${g[n].map((d) => `<label class="chon dv"><input type="checkbox" name="dv" value="${d.id}" ${chon.includes(d.id) ? "checked" : ""}><span>${esc(d.ten)}</span><b>${tien(d.gia)}</b></label>`).join("")}</details>`).join("") + '<div class="tam-tinh">Tổng: <b class="tt">0 đ</b></div>';
  };
  var ganTamTinh = (h, dm) => {
    const cap = () => {
      const ids = [...h.querySelectorAll("[name=dv]:checked")].map((x) => +x.value);
      h.querySelector(".tt").textContent = tien(tongGia(dm.filter((d) => ids.includes(d.id))));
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
          tieu: b === "xac_nhan" ? "Xác nhận lịch" : "Chốt dịch vụ tại nhà khách",
          noiDung: "" + chonDichVu(dm, nguon.map((d) => d.dich_vu_id)) + (b === "xac_nhan" ? '<label>Ghi chú<textarea name="ghi_chu" rows="2"></textarea></label>' : ""),
          nut: b === "xac_nhan" ? "Xác nhận" : "Chốt danh sách",
          kiem: (d) => !d.dv.length && "Chọn ít nhất một dịch vụ",
          sauKhiVe: (h) => ganTamTinh(h, dm)
        });
        if (!r) return;
        if (b === "xac_nhan") {
          await choNut(nut, () => xacNhan2(id, r.dv, r.ghi_chu));
          xong("Đã xác nhận");
        } else {
          const t = await choNut(nut, () => chotDichVu2(id, r.dv));
          xong("Tổng " + tien(t.tong_tien));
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
        xong("Đã phân việc");
      } else if (b === "ky_tren_may_nv") {
        const dv = dichVuTheoGiaiDoan(ct);
        let ky = null;
        const r = await hop({
          tieu: "Khách xác nhận dịch vụ",
          nut: "Khách đã ký",
          noiDung: `<ul class="dv-ds">${dv.chot.map((d) => `<li><span>${esc(d.ten)}</span><b>${tien(d.gia)}</b></li>`).join("")}</ul>
          <dl class="tien"><dt>Tổng cộng</dt><dd><b>${tien(ct.tong_tien)}</b></dd></dl>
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
        xong("Đã ký");
      } else if (b === "khach_xac_nhan") {
        const dv = dichVuTheoGiaiDoan(ct);
        const r = await hop({
          tieu: "Xác nhận dịch vụ",
          nut: "Tôi đồng ý",
          noiDung: `<ul class="dv-ds">${dv.chot.map((d) => `<li><span>${esc(d.ten)}</span><b>${tien(d.gia)}</b></li>`).join("")}</ul>
          <dl class="tien"><dt>Tổng cộng</dt><dd><b>${tien(ct.tong_tien)}</b></dd></dl>`
        });
        if (!r) return;
        await choNut(nut, () => khachXacNhanTrenMay(id));
        xong("Đã xác nhận");
      } else if (b === "thu_tien") {
        const r = await hop({
          tieu: "Thu " + tien(ct.tong_tien),
          nut: "Đã nhận tiền",
          noiDung: `<fieldset><legend>Hình thức</legend><label class="chon"><input type="radio" name="ht" value="qr" checked>Chuyển khoản QR</label><label class="chon"><input type="radio" name="ht" value="tien_mat">Tiền mặt</label></fieldset>
          ${veKhungQr(ct)}`,
          kiem: (d) => !d.ht && "Chọn hình thức"
        });
        if (!r) return;
        await choNut(nut, () => thuTien2(id, r.ht));
        xong("Đã thu");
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
          noiDung: '<label>Mã BN trên HIS<input name="ma" autocapitalize="characters" required></label>'
        });
        if (!r) return;
        await choNut(nut, () => nhanMau2(id, r.ma));
        xong("Đã nhận mẫu");
      } else if (b === "tu_van") {
        const f = await hopNhoTuVan();
        if (!f) return;
        let kq = await choNut(nut, () => nhoTuVan(id, f));
        if (kq.can_dong_y) {
          const r = await hop({
            tieu: "Gọi thêm bác sĩ khác",
            nut: "Đồng ý trả thêm",
            noiDung: `<p>Phí gọi thêm: <b>${tien(kq.tien_goi_them)}</b></p>`
          });
          if (!r) return;
          kq = await choNut(nut, () => nhoTuVan(id, f, true));
        }
        xong(kq.cho_thanh_toan ? "Đã gửi. Chờ chuyển khoản" : kq.trong_gio ? "Đã gửi" : "Đã gửi. Giờ hành chính: " + kq.gio_hanh_chinh);
      } else if (b === "huy_goi_them") {
        if (!await hop({ tieu: "Hủy gọi thêm bác sĩ?", nut: "Hủy yêu cầu", nguy: true })) return;
        await choNut(nut, () => huyGoiThem(ct));
        xong("Đã hủy");
      } else if (b === "phan_hoi") {
        const v = ct.tu_van.find((x) => duocDanhGia(x));
        const r = await hop({
          tieu: "Đánh giá tư vấn",
          nut: "Gửi",
          noiDung: '<label class="chon"><input type="radio" name="kq" value="hai_long">Hài lòng</label><label class="chon"><input type="radio" name="kq" value="chua_hai_long">Chưa hài lòng</label>',
          kiem: (d) => !d.kq && "Chọn một ý"
        });
        if (!r) return;
        await choNut(nut, () => phanHoi(v.id, r.kq));
        xong("Đã ghi");
      } else {
        const chu = { nhan_viec: "Nhận lịch này?", lay_mau: "Đã lấy mẫu xong?", giao_mau: "Đã giao mẫu cho lab?" }[b];
        if (!await hop({ tieu: chu, nut: "Đúng vậy" })) return;
        await choNut(nut, () => ({ nhan_viec: nhanViec2, lay_mau: layMau2, giao_mau: giaoMau2 })[b](id));
        xong({ nhan_viec: "Đã nhận việc", lay_mau: "Đã lấy mẫu", giao_mau: "Đã giao mẫu" }[b]);
      }
    } catch (e) {
      toast(e.message || String(e));
    }
  }
  async function hopNhoTuVan() {
    const [ds4, gio] = await Promise.all([dsBacSi2(), gioHanhChinh2()]);
    return hop({
      tieu: "Nhờ bác sĩ tư vấn",
      nut: "Gửi",
      kiem: (f) => {
        try {
          kiemNhoTuVan(f);
          return null;
        } catch (e) {
          return e.message;
        }
      },
      noiDung: `<p class="mut">Giờ hành chính: ${esc(gio.mo_ta)}</p>
      <fieldset><legend>Bác sĩ</legend><label class="chon"><input type="radio" name="bs" value="${BAC_SI_NAO_CUNG_DUOC}" checked>Bác sĩ nào cũng được</label>
      ${ds4.map((x) => `<label class="chon"><input type="radio" name="bs" value="${esc(x.id)}">${esc(x.ho_ten)}</label>`).join("")}</fieldset>
      <fieldset><legend>Hình thức</legend>${Object.entries(HINH_THUC_TU_VAN).map(([v, c], i) => `<label class="chon"><input type="radio" name="hinh_thuc" value="${v}" ${i ? "" : "checked"}>${esc(c)}</label>`).join("")}</fieldset>
      <label>Câu hỏi<textarea name="cau_hoi" rows="3" maxlength="${CAU_HOI_TOI_DA}"></textarea></label>`
    });
  }
  async function chonBacSi(tieu, laKhach) {
    const ds4 = await dsBacSi2();
    const r = await hop({
      tieu,
      nut: laKhach ? "Gửi" : "Chuyển",
      kiem: (d) => d.bs === null && "Chọn một ý",
      noiDung: `<label class="chon"><input type="radio" name="bs" value="${BAC_SI_NAO_CUNG_DUOC}" ${laKhach ? "checked" : ""}>${laKhach ? "Bác sĩ nào cũng được" : "Ca chung"}</label>
      ${ds4.map((b) => `<label class="chon"><input type="radio" name="bs" value="${esc(b.id)}">${esc(b.ho_ten)}</label>`).join("")}
      ${ds4.length ? "" : '<p class="mut">Chưa có bác sĩ</p>'}`
    });
    return r ? r.bs : null;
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
  <div class="n"><h3>${esc(t.ma_lich)} · ${nhan(HINH_THUC, t.hinh_thuc)}${t.la_goi_them_bac_si ? " · gọi thêm bác sĩ" : ""}</h3><span class="mut">${t.la_goi_them_bac_si ? "Chuyển khoản" : esc(t.nguoi_thu || "") + " thu"} lúc ${gioVN(t.thu_luc)} · ${nhan(TRANG_THAI_TIEN, t.trang_thai)}</span></div>
  <div class="p"><b>${tien(t.so_tien)}</b>${nut ? `<button class="nho" data-xn="${t.id}" data-ma="${esc(t.ma_lich)}" data-tien="${t.so_tien}">Xác nhận</button>` : ""}</div></div>`;
  async function veThuTien() {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const { cho, xong, tongCho } = await moDs2();
    if (l !== app().luot()) return;
    khung().innerHTML = `<div class="hero"><b>Thu tiền</b><div class="so"><b>${cho.length}</b> khoản chờ xác nhận · ${tien(tongCho)}</div></div>
    <div class="muc"><b>Chờ xác nhận</b></div>${cho.length ? '<div class="ds">' + cho.map((t) => dong(t, true)).join("") + "</div>" : '<div class="ds"><div class="ds-trong">Không có</div></div>'}
    <div class="muc"><b>7 ngày qua</b></div>${xong.length ? '<div class="ds">' + xong.map((t) => dong(t, false)).join("") + "</div>" : '<p class="mut">Không có</p>'}`;
    $$("[data-xn]").forEach((n) => n.onclick = async () => {
      const ok = await hop({ tieu: "Xác nhận đã nhận " + tien(n.dataset.tien), noiDung: `<p>Lịch <b>${esc(n.dataset.ma)}</b></p>`, nut: "Đã nhận tiền" });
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
  var nhanCa = (id) => goiHam("tu_van_nhan_ca", { p_tu_van_id: id });
  var hoSo2 = (id) => goiHam("tu_van_ho_so", { p_tu_van_id: id });
  var ghiLanGoi = (id, ketQua, ghiChu) => goiHam("tu_van_ghi_lan_goi", { p_tu_van_id: id, p_ket_qua: ketQua, p_ghi_chu: ghiChu });
  var gioHanhChinh3 = () => goiHam("gio_hanh_chinh");

  // src/tu_van/nghiep_vu.js
  var KET_QUA_GOI = { da_tu_van: "Đã tư vấn", khong_lien_lac: "Không liên lạc được" };
  var laDangCho = (v) => v.trang_thai === "cho_goi";
  async function moDs3() {
    const [ds4, gio] = await Promise.all([ds3(), gioHanhChinh3()]);
    return {
      cuaToi: ds4.filter((v) => laDangCho(v) && v.la_cua_toi),
      caChung: ds4.filter((v) => laDangCho(v) && v.la_ca_chung),
      daXong: ds4.filter((v) => !laDangCho(v)),
      gio
    };
  }
  var lanGoiTiep = (ca) => {
    const daGoi = (ca.lan_goi || []).filter((g) => g.ket_qua === "khong_lien_lac").length;
    return { thu: daGoi + 1, toiDa: ca.so_lan_goi_toi_da || 3, laLanCuoi: daGoi + 1 >= (ca.so_lan_goi_toi_da || 3) };
  };
  function thoiGianCho(tuLuc, nay = /* @__PURE__ */ new Date()) {
    const phut = Math.max(0, Math.floor((nay - new Date(tuLuc)) / 6e4));
    if (phut < 60) return phut + " phút";
    const gio = Math.floor(phut / 60), du = phut % 60;
    return gio + " giờ" + (du ? " " + du + " phút" : "");
  }
  var nhanCa2 = (id) => nhanCa(id);
  async function moHoSo(id) {
    const h = await hoSo2(id);
    return { ...h, tuoi: h.khach && h.khach.ngay_sinh ? tuoi(h.khach.ngay_sinh) : null };
  }
  function kiemLanGoi(f) {
    if (!KET_QUA_GOI[f.ket_qua]) throw new Error("Chọn kết quả cuộc gọi");
    const ghiChu = String(f.ghi_chu || "").trim();
    if (f.ket_qua === "da_tu_van" && ghiChu.length < 3) throw new Error("Chưa nhập ghi chú");
    if (ghiChu.length > 2e3) throw new Error("Ghi chú tối đa 2000 ký tự");
    return { ketQua: f.ket_qua, ghiChu };
  }
  function ghiLanGoi2(id, f) {
    const g = kiemLanGoi(f);
    return ghiLanGoi(id, g.ketQua, g.ghiChu);
  }

  // src/tu_van/giao_dien.js
  var _hen2 = null;
  var TU_LAM_MOI_GIAY = 30;
  async function veTuVan() {
    clearTimeout(_hen2);
    const l = app().luot();
    if (!khung().querySelector(".tv")) khung().innerHTML = dangTai();
    const { cuaToi, caChung, daXong, gio } = await moDs3();
    if (l !== app().luot()) return;
    const dong2 = (v, kieu) => `<div class="vr ${kieu === "xong" ? "da_dong" : "moi"}" ${kieu !== "chung" ? `data-hs="${v.id}"` : ""}><i></i>
    <div class="n"><h3>${esc(v.khach.ho_ten)} · ${esc(v.ma_lich)}</h3><span class="mut">${kieu === "xong" ? nhan(TRANG_THAI_TU_VAN, v.trang_thai) + " " + gioVN(v.ket_thuc_luc) + (v.phan_hoi ? " · " + nhan(PHAN_HOI, v.phan_hoi) : "") : (v.la_khach_chon ? "Khách chọn" : kieu === "chung" ? "Ca chung" : "Được chuyển") + " · chờ " + thoiGianCho(v.cho_tu_luc) + " · " + nhan(HINH_THUC_TU_VAN, v.hinh_thuc).toLowerCase() + (v.so_lan_khong_lien_lac ? " · gọi lỡ " + v.so_lan_khong_lien_lac : "") + (v.la_goi_them ? " · gọi thêm" : "")}</span></div>
    <div class="p">${kieu === "chung" ? `<button class="nho" data-nhan="${v.id}" ${gio.trong_gio ? "" : "disabled"}>Nhận ca</button>` : ""}</div></div>`;
    const nhom = (tieu, ds4, kieu, rong) => `<div class="muc"><b>${tieu}</b><span>${ds4.length || ""}</span></div>` + (ds4.length ? '<div class="ds">' + ds4.map((v) => dong2(v, kieu)).join("") + "</div>" : `<div class="ds"><div class="ds-trong">${rong}</div></div>`);
    khung().innerHTML = `<div class="tv"><div class="hero"><b>Chờ gọi lại</b><div class="so"><b>${cuaToi.length}</b> ca của tôi · <b>${caChung.length}</b> ca chung</div></div>
    ${gio.trong_gio ? "" : `<div class="uk-alert">Ngoài giờ hành chính</div>`}
    ${nhom("Ca của tôi", cuaToi, "toi", "Không có")}
    ${nhom("Ca chung", caChung, "chung", "Không có")}
    ${daXong.length ? nhom("Đã xong (7 ngày)", daXong, "xong", "") : ""}</div>`;
    $$("[data-hs]").forEach((r) => r.onclick = () => app().moHoSoTuVan(r.dataset.hs));
    $$("[data-nhan]").forEach((n) => n.onclick = async (ev) => {
      ev.stopPropagation();
      try {
        await choNut(n, () => nhanCa2(n.dataset.nhan));
        app().moHoSoTuVan(n.dataset.nhan);
      } catch (e) {
        toast(e.message);
        veTuVan();
      }
    });
    _hen2 = setTimeout(() => {
      if (l === app().luot()) veTuVan().catch(() => {
      });
    }, TU_LAM_MOI_GIAY * 1e3);
  }
  async function veHoSo2(id) {
    clearTimeout(_hen2);
    const l = app().luot();
    khung().innerHTML = dangTai();
    let h;
    try {
      h = await moHoSo(id);
    } catch (e) {
      h = { loi: e };
    }
    if (l !== app().luot()) return;
    if (h.loi) {
      const canNhan = /Nhận ca/.test(h.loi.message || "");
      khung().innerHTML = `<button class="sec lui" id="lui">${hinh("lui")} Quay lại</button>${baoLoi(h.loi)}${canNhan ? '<button class="full" id="nhan">Nhận ca này</button>' : ""}`;
      $("#lui").onclick = () => app().quayLai();
      if (canNhan) $("#nhan").onclick = () => choNut($("#nhan"), async () => {
        try {
          await nhanCa2(id);
          veHoSo2(id);
        } catch (e) {
          toast(e.message);
        }
      });
      return;
    }
    const k = h.khach || {}, ca = h.ca || {}, dangCho = laDangCho(ca), lan = lanGoiTiep(ca);
    khung().innerHTML = `<button class="sec lui" id="lui">${hinh("lui")} Quay lại</button>
    <div class="card ct-dau"><div class="ct-ma"><h2>${esc(k.ho_ten)}</h2><span class="tag ${dangCho ? "amb" : ca.trang_thai === "da_tu_van" ? "grn" : "red"}">${esc(nhan(TRANG_THAI_TU_VAN, ca.trang_thai))}</span></div>
      <dl class="dl2"><dt>Điện thoại</dt><dd><b>${esc(k.so_dien_thoai)}</b></dd>
      <dt>Ngày sinh</dt><dd>${ngayVN(k.ngay_sinh)}${h.tuoi !== null ? ` (${h.tuoi} tuổi)` : ""} · ${nhan(GIOI_TINH, k.gioi_tinh)}</dd>
      <dt>Ca</dt><dd>${esc(ca.ma_lich)} · ${ca.la_khach_chon ? "khách chọn" : "ca chung"}${ca.la_goi_them ? " · gọi thêm" : ""} · nhờ lúc ${gioVN(ca.yeu_cau_luc)}</dd>
      <dt>Khách muốn</dt><dd><b>${esc(nhan(HINH_THUC_TU_VAN, ca.hinh_thuc))}</b></dd>
      ${ca.cau_hoi ? `<dt>Câu hỏi</dt><dd>${esc(ca.cau_hoi)}</dd>` : ""}</dl>
      ${dangCho && !ca.trong_gio ? `<p class="mut">Ngoài giờ hành chính</p>` : ""}
      ${dangCho ? `<div class="nut-buoc"><a class="btn" href="tel:${esc(k.so_dien_thoai)}">Gọi ${esc(k.so_dien_thoai)}</a><button class="sec" id="ghi">Ghi kết quả lần ${lan.thu}/${lan.toiDa}</button></div>` : ""}</div>
    ${(ca.lan_goi || []).length ? `<div class="card"><h3>Lần gọi</h3>${ca.lan_goi.map((g) => `<div class="dong"><span>${gioVN(g.goi_luc)} · ${esc(g.bac_si)}</span><span>${esc(KET_QUA_GOI[g.ket_qua])}</span></div>${g.ghi_chu ? `<p class="mut">${esc(g.ghi_chu)}</p>` : ""}`).join("")}</div>` : ""}
    <div class="card"><h3>Lịch đặt và kết quả</h3>${(h.lich || []).map((x) => `<div class="gd"><div class="gd-ten"><b>${esc(x.ma_lich)}</b> · ${ngayVN(x.ngay_hen)} · ${esc(nhan(TRANG_THAI, x.trang_thai))}</div>
      <p>${x.dich_vu.length ? esc(x.dich_vu.join(", ")) : '<span class="mut">Chưa chốt</span>'}</p>
      <p class="mut">${x.ket_qua.length ? "Phiếu kết quả ngày " + x.ket_qua.map((p) => ngayVN(p.ngay_ket_qua)).join(", ") : "Chưa có kết quả"}</p>
      ${x.ghi_chu_khach ? `<p class="mut">Khách ghi: ${esc(x.ghi_chu_khach)}</p>` : ""}${x.ghi_chu_cham_soc ? `<p class="mut">Chăm sóc ghi: ${esc(x.ghi_chu_cham_soc)}</p>` : ""}</div>`).join("") || '<p class="mut">Không có</p>'}</div>
    <div class="card"><h3>Tư vấn trước</h3>${(h.tu_van_truoc || []).filter((g) => g.ghi_chu).map((g) => `<div class="dong"><span>${gioVN(g.goi_luc)} · ${esc(g.bac_si)} · ${esc(g.ma_lich)}</span></div><p>${esc(g.ghi_chu)}</p>`).join("") || '<p class="mut">Chưa có.</p>'}</div>`;
    $("#lui").onclick = () => app().quayLai();
    if ($("#ghi")) $("#ghi").onclick = async () => {
      const r = await hop({
        tieu: "Kết quả cuộc gọi",
        nut: "Lưu",
        noiDung: `<p class="mut">Lần gọi ${lan.thu}/${lan.toiDa}</p>` + Object.entries(KET_QUA_GOI).map(([v, c]) => `<label class="chon"><input type="radio" name="ket_qua" value="${v}">${esc(c)}</label>`).join("") + '<label>Ghi chú tư vấn<textarea name="ghi_chu" rows="4" maxlength="2000"></textarea></label>',
        kiem: (f) => {
          try {
            kiemLanGoi(f);
            return null;
          } catch (e) {
            return e.message;
          }
        }
      });
      if (!r) return;
      try {
        await choNut($("#ghi"), () => ghiLanGoi2(id, r));
        toast("Đã lưu");
        veHoSo2(id);
      } catch (e) {
        toast(e.message);
      }
    };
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
    $("#bc").innerHTML = `${bc.da_khoa ? `<div class="uk-alert">Đã khoá kỳ ${gioVN(bc.khoa_luc)}</div>` : ""}
    ${xemTatCa() ? `<div class="kpi"><div><b>${tien(t.thuc_hien)}</b><span>NGƯỜI LẤY MẪU</span></div><div><b>${tien(t.bac_si)}</b><span>BÁC SĨ</span></div><div><b>${tien(t.benh_vien)}</b><span>BỆNH VIỆN</span></div></div>` : ""}
    <div class="muc"><b>Tổng hợp theo người</b></div>
    ${bc.tong_hop.length ? `<div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Người</th><th>Vai</th><th>Số lịch</th><th>Số tiền</th></tr></thead><tbody>
      ${bc.tong_hop.map((x) => `<tr><td>${esc(x.ho_ten || "Bệnh viện")}</td><td>${nhan(VAI_BAO_CAO, x.vai)}</td><td class="n">${x.so_lich}</td><td class="n">${tien(x.so_tien)}</td></tr>`).join("")}</tbody></table></div>` : trong("Chưa có số liệu tháng này")}
    ${bc.chi_tiet.length ? `<details class="card"><summary>Chi tiết từng lịch (${bc.chi_tiet.length} dòng)</summary><div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã lịch</th><th>Tiền XN</th><th>Phí tại nhà</th><th>Người</th><th>Vai</th><th>Được hưởng</th></tr></thead><tbody>
      ${bc.chi_tiet.map((x) => `<tr><td>${esc(x.ma_lich)}</td><td class="n">${tien(x.tien_xet_nghiem)}</td><td class="n">${tien(x.tien_phu_thu)}</td><td>${esc(x.ho_ten || "Bệnh viện")}</td><td>${nhan(VAI_BAO_CAO, x.vai)}</td><td class="n">${tien(x.so_tien)}</td></tr>`).join("")}</tbody></table></div></details>` : ""}
    ${khoaDuoc(bc, _thang) ? '<button class="full" id="khoa">Khoá kỳ</button>' : ""}`;
    if ($("#khoa")) $("#khoa").onclick = async () => {
      if (!await hop({ tieu: "Khoá kỳ tháng " + thangVN(_thang) + "?", nut: "Khoá kỳ" })) return;
      try {
        await choNut($("#khoa"), () => khoa2(_thang));
        toast("Đã khoá");
        veBaoCao();
      } catch (e) {
        toast(e.message);
      }
    };
  }

  // src/quan_tri/du_lieu.js
  var dsDichVu = async () => lay(await mayChu().from("dm_dich_vu").select("id, ma_his, ten, nhom, don_gia, gia, can_tu_van, hoat_dong").order("nhom").order("ten"));
  var suaDichVu = async (id, giaTri) => lay(await mayChu().from("dm_dich_vu").update(giaTri).eq("id", id));
  var themDichVu = async (giaTri) => lay(await mayChu().from("dm_dich_vu").insert(giaTri));
  var napGiaHis = (ds4, tenTep) => goiHam("dm_dich_vu_nap_gia", { p_ds: ds4, p_ten_tep: tenTep });
  var dsLichSuGia = async () => lay(await mayChu().from("dm_dich_vu_gia_log").select("id, ma_his, gia_cu, gia_moi, nguon, ten_tep, luc").order("luc", { ascending: false }).limit(30));
  var dsLoi = async () => lay(await mayChu().from("loi_app").select("id, luc, trang, thong_diep").order("luc", { ascending: false }).limit(50));
  var docCauHinh2 = async () => lay(await mayChu().from("cau_hinh_he_thong").select("khoa, gia_tri"));
  var gioHanhChinh4 = () => goiHam("gio_hanh_chinh");
  var luuNgayTuVan = (thu7, chuNhat) => goiHam("gio_hanh_chinh_luu", { p_lam_thu_7: thu7, p_lam_chu_nhat: chuNhat });
  var dsNhanSu = () => goiDichVu("nhan-su-ds", {});
  var luuVaiNoiBo = (nguonId, vai) => goiHam("vai_noi_bo_luu", { p_nguon_id: nguonId, p_vai: vai });

  // src/chung/doc_bang.js
  var u16 = (b, i) => b[i] | b[i + 1] << 8;
  var u32 = (b, i) => (b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> 0;
  function mucLucZip(b) {
    let e = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 101010256) {
      e = i;
      break;
    }
    if (e < 0) throw new Error("Tệp Excel hỏng");
    const so = u16(b, e + 10), m = /* @__PURE__ */ new Map();
    let p = u32(b, e + 16);
    for (let k = 0; k < so; k++) {
      if (u32(b, p) !== 33639248) throw new Error("Tệp Excel hỏng");
      const kieu = u16(b, p + 10), nen = u32(b, p + 20), dl = u16(b, p + 28), dx = u16(b, p + 30), dc = u16(b, p + 32), dau = u32(b, p + 42);
      m.set(new TextDecoder().decode(b.subarray(p + 46, p + 46 + dl)), { kieu, nen, dau });
      p += 46 + dl + dx + dc;
    }
    return m;
  }
  async function layTepZip(b, m, ten) {
    const t = m.get(ten);
    if (!t) return null;
    if (u32(b, t.dau) !== 67324752) throw new Error("Tệp Excel hỏng");
    const bd = t.dau + 30 + u16(b, t.dau + 26) + u16(b, t.dau + 28), du = b.subarray(bd, bd + t.nen);
    if (t.kieu === 0) return new TextDecoder().decode(du);
    if (t.kieu !== 8) throw new Error("Tệp Excel nén kiểu lạ");
    const s = new Blob([du]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new TextDecoder().decode(await new Response(s).arrayBuffer());
  }
  var boMa = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, x) => x[0] === "#" ? String.fromCodePoint(x[1] === "x" || x[1] === "X" ? parseInt(x.slice(2), 16) : +x.slice(1)) : { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[x.toLowerCase()]);
  var chuTrong = (xml) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => boMa(m[1])).join("");
  var thuocTinh = (the, ten) => {
    const m = the.match(new RegExp("\\s" + ten + '="([^"]*)"'));
    return m ? boMa(m[1]) : null;
  };
  var cot = (r) => {
    let n = 0;
    for (const c of r.replace(/\d+$/, "")) n = n * 26 + c.charCodeAt(0) - 64;
    return n - 1;
  };
  async function docXlsx(b) {
    const m = mucLucZip(b);
    const wb = await layTepZip(b, m, "xl/workbook.xml");
    if (!wb) throw new Error("Không phải tệp Excel");
    const rid = thuocTinh((wb.match(/<sheet\s[^>]*>/) || [""])[0], "r:id");
    const rels = await layTepZip(b, m, "xl/_rels/workbook.xml.rels") || "";
    const rel = [...rels.matchAll(/<Relationship\s[^>]*>/g)].map((x) => x[0]).find((x) => thuocTinh(x, "Id") === rid);
    let dich = rel ? thuocTinh(rel, "Target") : "worksheets/sheet1.xml";
    dich = dich.startsWith("/") ? dich.slice(1) : "xl/" + dich;
    const ws = await layTepZip(b, m, dich);
    if (!ws) throw new Error("Tệp Excel không có trang tính");
    const ss = await layTepZip(b, m, "xl/sharedStrings.xml");
    const chung = ss ? [...ss.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((x) => chuTrong(x[1])) : [];
    const dong2 = [];
    for (const r of ws.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>|<row\b[^>]*\/>/g)) {
      const o = [];
      for (const c of (r[1] || "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const the = "<c" + c[1] + ">", kieu = thuocTinh(the, "t"), viTri = thuocTinh(the, "r"), than = c[2] || "";
        const v = (than.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        const gt = kieu === "s" ? chung[+v] ?? "" : kieu === "inlineStr" ? chuTrong(than) : v == null ? "" : boMa(v);
        o[viTri ? cot(viTri) : o.length] = gt;
      }
      dong2.push(Array.from(o, (x) => x ?? ""));
    }
    return dong2;
  }
  function giaiMaChu(b) {
    if (b[0] === 255 && b[1] === 254) return new TextDecoder("utf-16le").decode(b.subarray(2));
    if (b[0] === 254 && b[1] === 255) return new TextDecoder("utf-16be").decode(b.subarray(2));
    return new TextDecoder("utf-8").decode(b).replace(/^\uFEFF/, "");
  }
  function tachCsv(dong2, d) {
    const o = [];
    let cur = "", ngoac = false;
    for (let i = 0; i < dong2.length; i++) {
      const c = dong2[i];
      if (ngoac) {
        if (c === '"') {
          if (dong2[i + 1] === '"') {
            cur += '"';
            i++;
          } else ngoac = false;
        } else cur += c;
      } else if (c === '"') ngoac = true;
      else if (c === d) {
        o.push(cur);
        cur = "";
      } else cur += c;
    }
    o.push(cur);
    return o;
  }
  function docChu(chu) {
    const dong2 = chu.split(/\r?\n/).filter((x) => x.trim() !== "");
    const mau = dong2.slice(0, 20).join("\n");
    const d = mau.includes("	") ? "	" : mau.split(";").length > mau.split(",").length ? ";" : ",";
    return dong2.map((x) => d === "	" ? x.split("	") : tachCsv(x, d));
  }
  async function docBang(buf, ten = "") {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    if (/\.xls$/i.test(ten)) throw new Error("Tệp .xls cũ: lưu lại dạng .xlsx");
    if (b[0] === 80 && b[1] === 75) return docXlsx(b);
    return docChu(giaiMaChu(b));
  }

  // src/quan_tri/nghiep_vu.js
  var khongDau = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
  var dsDichVu2 = () => dsDichVu();
  function kiemDichVu(f) {
    const ten = String(f.ten || "").trim(), ma_his = String(f.ma_his || "").trim().toUpperCase();
    const don_gia = Number(String(f.don_gia || "").replace(/[.,\s]/g, ""));
    if (ten.length < 2) throw new Error("Chưa nhập tên dịch vụ");
    if (!ma_his) throw new Error("Chưa nhập mã HIS");
    if (!Number.isInteger(don_gia) || don_gia < 0) throw new Error("Giá DV không hợp lệ");
    if (!["thuong_quy", "tam_soat", "cao_cap"].includes(f.nhom)) throw new Error("Chọn nhóm");
    return { ten, ma_his, don_gia, nhom: f.nhom, hoat_dong: !!(f.hoat_dong && f.hoat_dong.length) };
  }
  var luuDichVu = (id, f) => {
    const g = kiemDichVu(f);
    return id ? suaDichVu(id, g) : themDichVu(g);
  };
  var dsLoi2 = () => dsLoi();
  var COT_HIS = { ma: "MADICHVU", ten: "TENDICHVU", gia: "GIAVIENPHI", trangThai: "TRANGTHAIDICHVU" };
  var docSoTien = (s) => {
    const g = String(s ?? "").trim().replace(/\s/g, "");
    if (!g) return null;
    const n = /^\d{1,3}([.,]\d{3})+$/.test(g) ? Number(g.replace(/[.,]/g, "")) : Number(g.replace(",", "."));
    return Number.isFinite(n) ? Math.round(n) : NaN;
  };
  function docDongHis(dong2) {
    const i = dong2.findIndex((r) => r.some((o) => String(o).trim().toUpperCase() === COT_HIS.ma));
    if (i < 0) throw new Error("Tệp không có cột " + COT_HIS.ma);
    const tieu = dong2[i].map((o) => String(o).trim().toUpperCase()), vt = (k) => tieu.indexOf(COT_HIS[k]);
    if (vt("gia") < 0) throw new Error("Tệp không có cột " + COT_HIS.gia);
    const ds4 = [], co2 = /* @__PURE__ */ new Set();
    for (const r of dong2.slice(i + 1)) {
      const ma = String(r[vt("ma")] ?? "").trim().toUpperCase();
      if (!ma) continue;
      if (co2.has(ma)) throw new Error("Trùng mã " + ma);
      co2.add(ma);
      const gia = docSoTien(r[vt("gia")]);
      if (Number.isNaN(gia) || gia < 0) throw new Error("Giá không hợp lệ: " + ma);
      const tt = vt("trangThai") < 0 ? "" : khongDau(r[vt("trangThai")]).trim();
      ds4.push({ ma_his: ma, ten: String(r[vt("ten")] ?? "").trim(), gia_dv: gia || null, dang_dung: !tt.startsWith("khong") });
    }
    if (!ds4.length) throw new Error("Tệp không có dòng nào");
    return ds4;
  }
  var docTepHis = async (buf, ten) => docDongHis(await docBang(buf, ten));
  function soSanhGiaHis(dsApp, dsHis) {
    const his = new Map(dsHis.map((x) => [x.ma_his, x]));
    const kq = { doi: [], giu: 0, thieu: [], ngung: [] };
    for (const d of dsApp) {
      const h = his.get(String(d.ma_his).trim().toUpperCase());
      if (!h || !h.gia_dv) {
        kq.thieu.push(d);
        continue;
      }
      if (!h.dang_dung) kq.ngung.push(d);
      if (Number(d.don_gia) !== h.gia_dv) kq.doi.push({ id: d.id, ma_his: d.ma_his, ten: d.ten, gia_cu: Number(d.don_gia), gia_moi: h.gia_dv });
      else kq.giu++;
    }
    return kq;
  }
  async function napGiaHis2(doi, tenTep) {
    if (!doi.length) throw new Error("Không có giá thay đổi");
    return napGiaHis(doi.map((x) => ({ ma_his: x.ma_his, gia: x.gia_moi })), String(tenTep || "").slice(0, 200));
  }
  var dsLichSuGia2 = () => dsLichSuGia().catch(() => []);
  async function cauHinh() {
    const ds4 = await docCauHinh2();
    const g = Object.fromEntries(ds4.map((x) => [x.khoa, x.gia_tri]));
    return {
      cheDoThu: g.che_do_thu === "1",
      kenhOtp: g.otp_kenh === "zalo" ? "Zalo ZNS" : "Mã giả (chưa gửi thật)",
      gio: await gioHanhChinh4(),
      choToiDaPhut: Number(g.tu_van_cho_toi_da_phut || 120),
      soLanGoi: Number(g.tu_van_so_lan_goi || 3)
    };
  }
  var luuNgayTuVan2 = (thu7, chuNhat) => luuNgayTuVan(!!thu7, !!chuNhat);
  var VAI_NOI_BO = ["nhan_mau", "bac_si", "quan_tri"];
  var VAI_QLHC = { xn_to_truong: "to_truong", xn_tu_van: "cham_soc", xn_lay_mau: "lay_mau", xn_ke_toan: "ke_toan" };
  var tenVaiQlhc = (ma) => nhan(VAI_TRO, VAI_QLHC[ma]) || ma;
  async function moNhanSu() {
    const r = await dsNhanSu();
    return { nguon: r.nguon, ds: r.nhan_su || [], coNghe: !!r.co_cot_nghe };
  }
  var NGHE_BAC_SI = "bac_si";
  var tenNghe = (n) => n.ten_nghe_nghiep || "";
  var locTheoNghe = (loc, coNghe) => loc === "bac_si" && coNghe;
  var soChuaCoNghe = (ds4) => ds4.filter((n) => !n.nghe_nghiep_ma).length;
  var nhacNgheBacSi = (n) => n.nghe_nghiep_ma && n.nghe_nghiep_ma !== NGHE_BAC_SI ? "Nghề: " + tenNghe(n) : "";
  function locNhanSu(ds4, tuKhoa = "", loc = "tat_ca", coNghe = true) {
    const k = khongDau(tuKhoa).trim(), so = String(tuKhoa).replace(/\D/g, "");
    return ds4.filter((n) => (loc !== "co_vai" || n.vai_xn.length || n.vai_qlhc.length) && (!locTheoNghe(loc, coNghe) || n.nghe_nghiep_ma === NGHE_BAC_SI) && (!k || khongDau(n.ho_ten).includes(k) || so.length >= 3 && String(n.so_dien_thoai || "").includes(so)));
  }
  function canhBaoNhanSu(n) {
    if (!n.dang_lam) return "Đã nghỉ việc";
    if (!n.co_tai_khoan_qlhc) return "Chưa có tài khoản QLHC";
    if (!n.vai_xn.length && !n.vai_qlhc.length) return "Chưa có vai nào";
    return "";
  }
  function dongLichSu(v) {
    return nhan(VAI_TRO, v.vai_tro) + ": cấp " + ngayVN(v.cap_luc) + (v.nguoi_cap ? " (" + v.nguoi_cap + ")" : " (lúc triển khai)") + (v.ket_thuc_luc ? ", bỏ " + ngayVN(v.ket_thuc_luc) + (v.nguoi_ket_thuc ? " (" + v.nguoi_ket_thuc + ")" : "") : "");
  }
  function kiemVaiNoiBo(chon) {
    const ds4 = [...new Set(chon || [])];
    if (ds4.some((v) => !VAI_NOI_BO.includes(v))) throw new Error("Vai không hợp lệ");
    return ds4.sort();
  }
  var luuVaiNoiBo2 = (nguonId, chon) => luuVaiNoiBo(nguonId, kiemVaiNoiBo(chon));

  // src/quan_tri/giao_dien.js
  var _ds = [];
  var _ns = { ds: [], loi: null, nguon: "" };
  var _tim = "";
  var _loc = "co_vai";
  async function veQuanTri() {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const [ds4, loi, ch, ns, lsGia] = await Promise.all([dsDichVu2(), dsLoi2(), cauHinh(), moNhanSu().catch((e) => ({ ds: [], loi: e })), dsLichSuGia2()]);
    if (l !== app().luot()) return;
    _ds = ds4;
    _ns = ns;
    khung().innerHTML = `<div class="card"><h3>Cấu hình</h3><dl class="dl2"><dt>Chế độ</dt><dd>${ch.cheDoThu ? '<span class="tag amb">Bản thử</span>' : '<span class="tag grn">Dùng thật</span>'}</dd><dt>Gửi OTP</dt><dd>${esc(ch.kenhOtp)}</dd></dl></div>
    <div class="card"><h3>Giờ tư vấn</h3><dl class="dl2"><dt>Giờ hành chính</dt><dd>${esc(ch.gio.mo_ta)}</dd>
      <dt>Báo tổ trưởng sau</dt><dd>${ch.choToiDaPhut} phút</dd><dt>Số lần gọi tối đa</dt><dd>${ch.soLanGoi}</dd></dl>
      <label class="chon"><input type="checkbox" id="t7" ${ch.gio.lam_thu_7 ? "checked" : ""}>Thứ 7</label>
      <label class="chon"><input type="checkbox" id="cn" ${ch.gio.lam_chu_nhat ? "checked" : ""}>Chủ nhật</label></div>
    <div class="muc"><b>Nhân sự</b><span>${ns.loi ? "" : ns.ds.length + " người"}</span></div>
    ${ns.loi ? `<div class="uk-alert loi" role="alert">${esc(ns.loi.message || ns.loi)}</div>` : `<div class="card">
      <label>Tìm<input id="tim-ns" value="${esc(_tim)}" placeholder="Tên hoặc số điện thoại" autocomplete="off"></label>
      <div class="uk-seg" role="tablist"><button data-loc="co_vai" class="${_loc === "co_vai" ? "uk-on" : ""}">Đang có vai</button><button data-loc="tat_ca" class="${_loc === "tat_ca" ? "uk-on" : ""}">Tất cả</button><button data-loc="bac_si" class="${_loc === "bac_si" ? "uk-on" : ""}">Bác sĩ</button></div>
      <div id="loc-nghe"></div><div id="ds-ns" class="ds"></div></div>`}
    <div class="muc"><b>Bảng giá dịch vụ</b><span><button class="sec nho" id="nap-his">Nạp từ HIS</button> <button class="sec nho" id="them">Thêm</button></span></div>
    <input type="file" id="tep-his" accept=".xlsx,.txt,.tsv,.csv" hidden>
    <div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã HIS</th><th>Tên</th><th>Nhóm</th><th>Giá DV</th><th>Giá khách</th><th></th></tr></thead><tbody>
    ${ds4.map((d) => `<tr class="${d.hoat_dong ? "" : "tat"}" data-dv="${d.id}"><td>${esc(d.ma_his)}</td><td>${esc(d.ten)}</td><td>${nhan(NHOM_DV, d.nhom)}</td><td class="n">${tien(d.don_gia)}</td><td class="n">${tien(d.gia)}</td><td>${d.hoat_dong ? "" : '<span class="tag">Tắt</span>'}</td></tr>`).join("")}</tbody></table></div>
    ${lsGia.length ? `<details class="card nk"><summary>Lịch sử giá (${lsGia.length})</summary><ol>${lsGia.map((g) => `<li>${esc(g.ma_his)}: ${g.gia_cu == null ? "" : tien(g.gia_cu) + " → "}${tien(g.gia_moi)} · ${g.nguon === "nap_his" ? "HIS" : "Sửa tay"} · ${gioVN(g.luc)}</li>`).join("")}</ol></details>` : ""}
    <div class="muc"><b>Lỗi app gần đây</b><span>${loi.length}</span></div>
    ${loi.length ? '<div class="ds">' + loi.map((x) => `<div class="vr"><i></i><div class="n"><h3>${esc(x.thong_diep)}</h3><span class="mut">${esc(x.trang || "")} · ${gioVN(x.luc)}</span></div></div>`).join("") + "</div>" : '<div class="ds"><div class="ds-trong">Không có</div></div>'}`;
    $("#them").onclick = () => suaDv(null);
    $("#nap-his").onclick = () => $("#tep-his").click();
    $("#tep-his").onchange = (ev) => {
      const f = ev.target.files[0];
      ev.target.value = "";
      if (f) napHis(f);
    };
    const luuNgay = async () => {
      try {
        await luuNgayTuVan2($("#t7").checked, $("#cn").checked);
        toast("Đã lưu");
      } catch (e) {
        toast(e.message);
        veQuanTri();
      }
    };
    $("#t7").onchange = luuNgay;
    $("#cn").onchange = luuNgay;
    if (!ns.loi) {
      veDsNhanSu();
      $("#tim-ns").oninput = (ev) => {
        _tim = ev.target.value;
        veDsNhanSu();
      };
      $$("[data-loc]").forEach((b) => b.onclick = () => {
        _loc = b.dataset.loc;
        $$("[data-loc]").forEach((x) => x.classList.toggle("uk-on", x === b));
        veDsNhanSu();
      });
    }
    $$("[data-dv]").forEach((r) => r.onclick = () => suaDv(+r.dataset.dv));
  }
  async function suaDv(id) {
    const d = _ds.find((x) => x.id === id) || { hoat_dong: true, nhom: "thuong_quy" };
    const r = await hop({
      tieu: id ? "Sửa dịch vụ" : "Thêm dịch vụ",
      nut: "Lưu",
      noiDung: `<label>Mã HIS<input name="ma_his" value="${esc(d.ma_his || "")}"></label><label>Tên<input name="ten" value="${esc(d.ten || "")}"></label>
      <label>Nhóm<select name="nhom">${Object.entries(NHOM_DV).map(([v, c]) => `<option value="${v}" ${d.nhom === v ? "selected" : ""}>${c}</option>`).join("")}</select></label>
      <label>Giá DV (HIS)<input name="don_gia" inputmode="numeric" value="${d.don_gia ?? ""}"></label>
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
  async function napHis(tep) {
    let kq;
    try {
      kq = soSanhGiaHis(_ds, await docTepHis(await tep.arrayBuffer(), tep.name));
    } catch (e) {
      toast(e.message);
      return;
    }
    const bang = (ds4) => `<div class="uk-tablewrap"><table class="uk-table"><thead><tr><th>Mã HIS</th><th>Tên</th><th>Cũ</th><th>Mới</th></tr></thead><tbody>${ds4.map((x) => `<tr><td>${esc(x.ma_his)}</td><td>${esc(x.ten)}</td><td class="n">${tien(x.gia_cu)}</td><td class="n">${tien(x.gia_moi)}</td></tr>`).join("")}</tbody></table></div>`;
    const ten = (ds4) => esc(ds4.map((x) => x.ma_his + " " + x.ten).join(", "));
    const r = await hop({
      tieu: "Nạp giá từ HIS",
      nut: kq.doi.length ? "Cập nhật" : "Đóng",
      noiDung: `<p class="mut">${esc(tep.name)}</p><dl class="dl2"><dt>Đổi giá</dt><dd>${kq.doi.length}</dd><dt>Không đổi</dt><dd>${kq.giu}</dd></dl>
      ${kq.doi.length ? bang(kq.doi) : ""}
      ${kq.thieu.length ? `<p><b>Không có trong tệp (${kq.thieu.length}):</b> ${ten(kq.thieu)}</p>` : ""}
      ${kq.ngung.length ? `<p><b>HIS ngừng dùng (${kq.ngung.length}):</b> ${ten(kq.ngung)}</p>` : ""}`
    });
    if (!r || !kq.doi.length) return;
    try {
      const x = await napGiaHis2(kq.doi, tep.name);
      toast("Đã cập nhật " + x.so_doi + " giá");
      app().moThe("quan_tri");
    } catch (e) {
      toast(e.message);
    }
  }
  function veDsNhanSu() {
    const ds4 = locNhanSu(_ns.ds, _tim, _loc, _ns.coNghe), toiDa = 50, chuaNghe = soChuaCoNghe(_ns.ds);
    $("#loc-nghe").innerHTML = _loc !== "bac_si" ? "" : _ns.coNghe ? `<p class="mut">Nghề: Bác sĩ${chuaNghe ? ` · ${chuaNghe} người chưa có nghề` : ""} <button class="sec nho" id="bo-loc-nghe">Bỏ lọc</button></p>` : "";
    if ($("#bo-loc-nghe")) $("#bo-loc-nghe").onclick = () => {
      _loc = "tat_ca";
      $$("[data-loc]").forEach((x) => x.classList.toggle("uk-on", x.dataset.loc === "tat_ca"));
      veDsNhanSu();
    };
    $("#ds-ns").innerHTML = ds4.length ? ds4.slice(0, toiDa).map((n) => {
      const cb = canhBaoNhanSu(n);
      const vai = [...n.vai_qlhc.map(tenVaiQlhc), ...n.vai_xn.map((v) => nhan(VAI_TRO, v))];
      return `<div class="vr ${cb ? "da_dong" : "moi"}" data-ns="${esc(n.nguoi_dung_id)}"><i></i><div class="n"><h3>${esc(n.ho_ten)}</h3>
      <span class="mut">${[tenNghe(n), n.ten_khoa_phong, n.so_dien_thoai].filter(Boolean).map(esc).join(" · ")}</span>
      <span class="mut">${vai.length ? esc(vai.join(", ")) : ""}${cb ? (vai.length ? " · " : "") + esc(cb) : ""}</span></div></div>`;
    }).join("") + (ds4.length > toiDa ? `<div class="ds-trong">Còn ${ds4.length - toiDa} người</div>` : "") : `<div class="ds-trong">${_loc === "co_vai" && !_tim ? "Không có" : "Không tìm thấy"}</div>`;
    $$("[data-ns]").forEach((r) => r.onclick = () => suaVai(_ns.ds.find((n) => n.nguoi_dung_id === r.dataset.ns)));
  }
  async function suaVai(n) {
    if (!n) return;
    const cb = canhBaoNhanSu(n);
    const r = await hop({
      tieu: n.ho_ten,
      nut: "Lưu",
      noiDung: `<p class="mut">${[tenNghe(n), n.ten_khoa_phong, n.so_dien_thoai].filter(Boolean).map(esc).join(" · ")}</p>
      ${cb && cb !== "Chưa có vai nào" ? `<div class="uk-alert">${esc(cb)}</div>` : ""}
      <p><b>Vai QLHC:</b> ${n.vai_qlhc.length ? esc(n.vai_qlhc.map(tenVaiQlhc).join(", ")) : "không có"}</p>
      <p><b>Vai:</b></p>
      ${VAI_NOI_BO.map((v) => `<label class="chon"><input type="checkbox" name="vai" value="${v}" ${n.vai_xn.includes(v) ? "checked" : ""}>${esc(nhan(VAI_TRO, v))}${v === "bac_si" && nhacNgheBacSi(n) ? ` <span class="mut">(${esc(nhacNgheBacSi(n))})</span>` : ""}</label>`).join("")}
      ${n.lich_su.length ? `<details class="nk"><summary>Lịch sử (${n.lich_su.length})</summary><ol>${n.lich_su.map((v) => `<li>${esc(dongLichSu(v))}</li>`).join("")}</ol></details>` : ""}
      ${n.da_vao_xn ? "" : '<p class="mut">Chưa đăng nhập</p>'}`,
      kiem: (f) => {
        try {
          kiemVaiNoiBo(f.vai);
          return null;
        } catch (e) {
          return e.message;
        }
      }
    });
    if (!r) return;
    try {
      await luuVaiNoiBo2(n.nguoi_dung_id, r.vai);
      toast("Đã lưu");
      app().moThe("quan_tri");
    } catch (e) {
      toast(e.message);
    }
  }

  // src/ket_qua/du_lieu.js
  var dsNguoi = () => goiHam("ket_qua_nguoi_ds");
  var moKetQua = (maBnHis, phieuIds = null) => goiHam("ket_qua_mo", { p_ma_bn_his: maBnHis, p_phieu_ids: phieuIds });

  // src/ket_qua/nghiep_vu.js
  async function moDanhSach() {
    const r = await dsNguoi();
    return { sdt: r.so_dien_thoai || null, nguoi: r.nguoi || [] };
  }
  var nhanNguoi = (n) => n.ho_ten + (n.nam_sinh ? " · " + n.nam_sinh : "");
  async function moNguoi(maBnHis, phieuIds = null) {
    if (phieuIds && phieuIds.length > 2) throw new Error("Chọn tối đa 2 lần");
    const r = await moKetQua(maBnHis, phieuIds && phieuIds.length ? phieuIds : null);
    return { nguoi: r.nguoi || {}, phieuDs: r.phieu_ds || [], phieu: r.phieu || [] };
  }
  function lanTruoc(phieuDs, id) {
    const i = phieuDs.findIndex((p) => p.id === id);
    return i >= 0 && i + 1 < phieuDs.length ? phieuDs[i + 1] : null;
  }
  function locTheoNgay(phieuDs, tuNgay, denNgay) {
    if (tuNgay && denNgay && tuNgay > denNgay) throw new Error("Từ ngày sau đến ngày");
    return phieuDs.filter((p) => (!tuNgay || p.ngay_ket_qua >= tuNgay) && (!denNgay || p.ngay_ket_qua <= denNgay));
  }
  function docSo(s) {
    const t = String(s ?? "").trim().replace(/\s/g, "").replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
  }
  function mucChiSo(c) {
    if (c.muc) return c.muc;
    const v = docSo(c.ket_qua), cs = String(c.chi_so_binh_thuong || "").replace(/\s/g, "").replace(/,/g, ".");
    if (v === null || !cs) return null;
    let m = cs.match(/^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/);
    if (m) return v < Number(m[1]) ? "thap" : v > Number(m[2]) ? "cao" : null;
    m = cs.match(/^(<=?|≤)(\d+(?:\.\d+)?)$/);
    if (m) return (m[1] === "<" ? v >= Number(m[2]) : v > Number(m[2])) ? "cao" : null;
    m = cs.match(/^(>=?|≥)(\d+(?:\.\d+)?)$/);
    if (m) return (m[1] === ">" ? v <= Number(m[2]) : v < Number(m[2])) ? "thap" : null;
    return null;
  }
  var KY_HIEU_MUC = { cao: "↑", thap: "↓", bat_thuong: "*" };
  function nhomChiSo(chiSo) {
    const kq = [];
    for (const c of chiSo || []) {
      const ten = c.nhom || "Xét nghiệm";
      let g = kq.find((x) => x.nhom === ten);
      if (!g) {
        g = { nhom: ten, ds: [] };
        kq.push(g);
      }
      g.ds.push({ ...c, muc: mucChiSo(c) });
    }
    return kq;
  }
  var khoaChiSo = (c) => c.ma_xn ? "m:" + String(c.ma_xn).trim().toUpperCase() : "t:" + String(c.ten_xn || "").trim().toLowerCase();
  function soSanh(phieu) {
    if (!phieu || phieu.length !== 2) throw new Error("Chọn đúng 2 lần để so sánh");
    const [moi, cu] = [...phieu].sort((a, b) => a.ngay_ket_qua < b.ngay_ket_qua ? 1 : a.ngay_ket_qua > b.ngay_ket_qua ? -1 : 0);
    const dong2 = /* @__PURE__ */ new Map();
    const them = (c, ben) => {
      const k = khoaChiSo(c);
      if (!dong2.has(k)) dong2.set(k, { nhom: c.nhom || "Xét nghiệm", ten: c.ten_xn, donVi: c.don_vi || "", chiSoBinhThuong: c.chi_so_binh_thuong || "", cu: null, moi: null });
      const d = dong2.get(k);
      d[ben] = { ketQua: c.ket_qua, muc: mucChiSo(c) };
      if (ben === "moi") {
        d.ten = c.ten_xn;
        d.nhom = c.nhom || d.nhom;
        d.donVi = c.don_vi || d.donVi;
        d.chiSoBinhThuong = c.chi_so_binh_thuong || d.chiSoBinhThuong;
      }
    };
    (moi.chi_so || []).forEach((c) => them(c, "moi"));
    (cu.chi_so || []).forEach((c) => them(c, "cu"));
    const nhom = [];
    for (const d of dong2.values()) {
      const a = d.cu && docSo(d.cu.ketQua), b = d.moi && docSo(d.moi.ketQua);
      d.xu = a === null || b === null || a === void 0 || b === void 0 ? null : b > a ? "tang" : b < a ? "giam" : "bang";
      let g = nhom.find((x) => x.nhom === d.nhom);
      if (!g) {
        g = { nhom: d.nhom, ds: [] };
        nhom.push(g);
      }
      g.ds.push(d);
    }
    return { cu, moi, nhom };
  }
  var KY_HIEU_XU = { tang: "▲", giam: "▼", bang: "=" };
  var gioDu = (ts) => ts ? gioVN(ts) + "/" + new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric" }).format(new Date(ts)) : "";
  var khongDau2 = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
  function tenTepPdf(nguoi, phieu) {
    const ten = khongDau2(nguoi.ho_ten).replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "KQ";
    return `KQXN_${ten}_${String(phieu.ngay_ket_qua || "").replace(/-/g, "")}.pdf`;
  }
  var ngayChu = (ts) => {
    if (!ts) return "";
    const coGio = String(ts).length > 10;
    const d = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(coGio ? ts : ts + "T12:00:00+07:00"));
    const g = (k) => d.find((x) => x.type === k).value;
    return (coGio ? `${g("hour")}h${g("minute")} ` : "") + `ngày ${g("day")} tháng ${g("month")} năm ${g("year")}`;
  };
  function noiDungPdf(nguoi, phieu, inLuc = /* @__PURE__ */ new Date()) {
    const gioi = { nam: "Nam", nu: "Nữ" }[nguoi.gioi_tinh] || "";
    return {
      dauTrai: ["CÔNG TY TNHH MTV CAO SU DẦU TIẾNG", "BỆNH VIỆN ĐA KHOA CAO SU DẦU TIẾNG"],
      chuChim: "Bệnh viện đa khoa Cao su Dầu Tiếng",
      diaChi: ["228 Hùng Vương, xã Dầu Tiếng, TP. Hồ Chí Minh", "ĐT: 0274.3561.375 – 0274.3521.688"],
      maVach: phieu.ma_phieu_lis || "",
      tieuDe: "PHIẾU KẾT QUẢ XÉT NGHIỆM",
      thongTin: [
        ["Họ tên", String(nguoi.ho_ten || "").toUpperCase()],
        ["Giới tính", gioi],
        nguoi.ngay_sinh ? ["Ngày sinh", ngayVN(nguoi.ngay_sinh)] : ["Năm sinh", String(nguoi.nam_sinh || "")],
        ["Mã BN", nguoi.ma_bn_his || ""],
        ["Khoa chỉ định", phieu.noi_chi_dinh || ""],
        ["Số phiếu", phieu.ma_phieu_lis || ""]
      ].filter((x) => x[1]),
      cot: ["TÊN XÉT NGHIỆM", "KẾT QUẢ", "ĐƠN VỊ", "CHỈ SỐ BÌNH THƯỜNG"],
      nhom: nhomChiSo(phieu.chi_so).map((g) => ({ nhom: g.nhom, dong: g.ds.map((c) => {
        const m = mucChiSo(c);
        return { o: [c.ten_xn || "", (c.ket_qua ?? "") + (m ? " " + KY_HIEU_MUC[m] : ""), c.don_vi || "", c.chi_so_binh_thuong || ""], la_bat_thuong: !!m };
      }) })),
      thoiGian: [["Thời gian lấy mẫu", gioDu(phieu.lay_mau_luc)], ["Thời gian duyệt", gioDu(phieu.duyet_luc)]].filter((x) => x[1]),
      ky: { ngay: ngayChu(phieu.duyet_luc || phieu.ngay_ket_qua), chucDanh: "NGƯỜI DUYỆT KẾT QUẢ", ten: phieu.nguoi_duyet || "" },
      chanTrang: "In từ app Xét nghiệm tại nhà lúc " + gioDu(inLuc.toISOString())
    };
  }
  var C128 = "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" ");
  function maVach128(chu) {
    const s = String(chu || "");
    if (!s || /[^\x20-\x7e]/.test(s)) return [];
    const ma = [104, ...[...s].map((c) => c.charCodeAt(0) - 32)];
    const kiem = ma.reduce((t, v, i) => t + v * (i || 1), 0) % 103;
    return [...ma, kiem, 106].flatMap((v) => [...C128[v]].map(Number));
  }

  // src/ket_qua/giao_dien.js
  var conMoi3 = (l) => l === app().luot();
  var mo3 = (f) => app().moMan(() => Promise.resolve(f()).catch((e) => {
    app().baoLoi("ket_qua", e);
    if (khung()) khung().innerHTML = baoLoi(e);
  }));
  var LOP_MUC = { cao: "kq-cao", thap: "kq-thap", bat_thuong: "kq-cao" };
  async function veKetQua() {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const ds4 = await moDanhSach();
    if (!conMoi3(l)) return;
    if (!ds4.sdt) {
      khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b></div>${trong("Tài khoản không có số điện thoại")}`;
      return;
    }
    if (!ds4.nguoi.length) {
      khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b></div>${trong("Chưa có kết quả")}`;
      return;
    }
    if (ds4.nguoi.length === 1) return veNguoi(ds4.nguoi[0].ma_bn_his);
    khung().innerHTML = `<div class="muc"><b>Kết quả xét nghiệm</b><span>${esc(ds4.sdt)}</span></div>
    <div class="ds">${ds4.nguoi.map((n) => `<div class="vr" data-n="${esc(n.ma_bn_his)}"><i></i>
      <div class="n"><h3>${esc(nhanNguoi(n))}</h3><span class="mut">${n.so_phieu} lần · gần nhất ${ngayVN(n.ngay_gan_nhat)}</span></div><div class="p"></div></div>`).join("")}</div>`;
    $$("[data-n]").forEach((r) => r.onclick = () => mo3(() => veNguoi(r.dataset.n)));
  }
  var oKetQua = (c) => `<b class="${LOP_MUC[c.muc] || ""}">${esc(c.ket_qua ?? "")}${c.muc ? " " + KY_HIEU_MUC[c.muc] : ""}</b>`;
  function bangPhieu(phieu) {
    return nhomChiSo(phieu.chi_so).map((g) => `<h4 class="kq-nhom">${esc(g.nhom)}</h4>
    <table class="kq-bang"><thead><tr><th>Xét nghiệm</th><th>Kết quả</th><th>Bình thường</th></tr></thead><tbody>
    ${g.ds.map((c) => `<tr><td>${esc(c.ten_xn)}</td><td>${oKetQua(c)}${c.don_vi ? `<small>${esc(c.don_vi)}</small>` : ""}</td><td class="mut">${esc(c.chi_so_binh_thuong || "")}</td></tr>`).join("")}
    </tbody></table>`).join("");
  }
  async function veNguoi(maBnHis, phieuId = null) {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const r = await moNguoi(maBnHis, phieuId ? [phieuId] : null);
    if (!conMoi3(l)) return;
    const p = r.phieu[0], n = r.nguoi;
    if (!p) {
      khung().innerHTML = `<div class="muc"><b>${esc(nhanNguoi(n))}</b></div>${trong("Chưa có kết quả")}`;
      return;
    }
    const truoc = lanTruoc(r.phieuDs, p.id);
    khung().innerHTML = `<div class="muc"><b>${esc(n.ho_ten || "")}</b><span>${esc(String(n.nam_sinh || ""))}</span></div>
    <div class="card kq">
      <div class="kq-dau"><h3>Ngày ${ngayVN(p.ngay_ket_qua)}</h3><span class="tag">${r.phieuDs[0] && r.phieuDs[0].id === p.id ? "Gần nhất" : "Lần trước"}</span></div>
      ${p.noi_chi_dinh ? `<div class="dong"><span class="mut">Nơi chỉ định</span><span>${esc(p.noi_chi_dinh)}</span></div>` : ""}
      ${p.lay_mau_luc ? `<div class="dong"><span class="mut">Lấy mẫu</span><span>${esc(gioDu(p.lay_mau_luc))}</span></div>` : ""}
      ${bangPhieu(p)}
    </div>
    <div class="kq-nut">
      <button class="sec" id="truoc" ${truoc ? "" : "disabled"}>Lần trước</button>
      <button class="sec" id="ss" ${truoc ? "" : "disabled"}>So sánh lần trước</button>
      <button class="sec" id="cac" ${r.phieuDs.length > 1 ? "" : "disabled"}>Các lần (${r.phieuDs.length})</button>
    </div>
    <button class="full" id="pdf">Tải PDF</button>`;
    if (truoc) {
      $("#truoc").onclick = () => mo3(() => veNguoi(maBnHis, truoc.id));
      $("#ss").onclick = () => mo3(() => veSoSanh(maBnHis, [truoc.id, p.id]));
    }
    if (r.phieuDs.length > 1) $("#cac").onclick = () => mo3(() => veCacLan(maBnHis, n, r.phieuDs));
    $("#pdf").onclick = () => choNut($("#pdf"), async () => {
      try {
        await taiPdf({ ...n, ma_bn_his: n.ma_bn_his || maBnHis }, p);
      } catch (e) {
        toast(e.message || "Không tạo được PDF");
        app().baoLoi("ket_qua_pdf", e);
      }
    });
  }
  function veCacLan(maBnHis, nguoi, phieuDs) {
    khung().innerHTML = `<div class="muc"><b>Các lần xét nghiệm</b><span>${esc(nguoi.ho_ten || "")}</span></div>
    <div class="hai kq-loc"><label>Từ ngày<input type="date" id="tu"></label><label>Đến ngày<input type="date" id="den"></label></div>
    <div id="loi"></div><div id="ds-lan"></div>
    <button class="full" id="ss" disabled>So sánh 2 lần đã chọn</button>`;
    const chon = /* @__PURE__ */ new Set();
    const veDs = () => {
      let ds4;
      try {
        ds4 = locTheoNgay(phieuDs, $("#tu").value, $("#den").value);
        $("#loi").innerHTML = "";
      } catch (e) {
        $("#loi").innerHTML = baoLoi(e);
        return;
      }
      $("#ds-lan").innerHTML = ds4.length ? `<div class="ds">${ds4.map((p) => `<div class="vr" data-p="${p.id}"><i></i>
      <div class="n"><h3>${ngayVN(p.ngay_ket_qua)}</h3><span class="mut">${esc(p.noi_chi_dinh || "")}</span></div>
      <div class="p"><input type="checkbox" data-c="${p.id}" aria-label="Chọn ngày ${ngayVN(p.ngay_ket_qua)}" ${chon.has(p.id) ? "checked" : ""}></div></div>`).join("")}</div>` : trong("Không có");
      $$("[data-p]").forEach((r) => r.onclick = (ev) => {
        if (!ev.target.matches("input")) mo3(() => veNguoi(maBnHis, r.dataset.p));
      });
      $$("[data-c]").forEach((o) => o.onchange = () => {
        if (o.checked) {
          if (chon.size >= 2) {
            o.checked = false;
            toast("Chọn tối đa 2 lần");
            return;
          }
          chon.add(o.dataset.c);
        } else chon.delete(o.dataset.c);
        $("#ss").disabled = chon.size !== 2;
      });
    };
    $("#tu").onchange = veDs;
    $("#den").onchange = veDs;
    $("#ss").onclick = () => mo3(() => veSoSanh(maBnHis, [...chon]));
    veDs();
  }
  async function veSoSanh(maBnHis, ids) {
    const l = app().luot();
    khung().innerHTML = dangTai();
    const r = await moNguoi(maBnHis, ids);
    if (!conMoi3(l)) return;
    const s = soSanh(r.phieu);
    const o = (v, xu = null) => v ? `<b class="${LOP_MUC[v.muc] || ""}">${esc(v.ketQua ?? "")}${v.muc ? " " + KY_HIEU_MUC[v.muc] : ""}</b>${xu ? `<small class="kq-xu">${KY_HIEU_XU[xu]}</small>` : ""}` : '<span class="mut">-</span>';
    khung().innerHTML = `<div class="muc"><b>So sánh 2 lần</b><span>${esc(r.nguoi.ho_ten || "")}</span></div>
    <div class="card kq">${s.nhom.map((g) => `<h4 class="kq-nhom">${esc(g.nhom)}</h4>
      <table class="kq-bang kq-ss"><thead><tr><th>Xét nghiệm</th><th>${ngayVN(s.cu.ngay_ket_qua)}</th><th>${ngayVN(s.moi.ngay_ket_qua)}</th></tr></thead><tbody>
      ${g.ds.map((d) => `<tr><td>${esc(d.ten)}<small>${esc([d.donVi, d.chiSoBinhThuong].filter(Boolean).join(" · "))}</small></td><td>${o(d.cu)}</td><td>${o(d.moi, d.xu)}</td></tr>`).join("")}
      </tbody></table>`).join("")}</div>`;
  }
  var _pdfSan = null;
  function napThuVienPdf() {
    if (_pdfSan) return _pdfSan;
    const docTep = (ten) => fetch(`vendor/${ten}?v=${window.XN_CAU_HINH.BAN}`).then((x) => {
      if (!x.ok) throw new Error("Không tải được tệp in");
      return x.arrayBuffer();
    }).then((b) => {
      let s = "";
      const u = new Uint8Array(b);
      for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
      return btoa(s);
    });
    const napJs = new Promise((xong, hong) => {
      if (window.jspdf) return xong();
      const t = document.createElement("script");
      t.src = "vendor/jspdf.umd.min.js?v=" + window.XN_CAU_HINH.BAN;
      t.onload = () => xong();
      t.onerror = () => hong(new Error("Không tải được bộ tạo PDF"));
      document.head.append(t);
    });
    _pdfSan = Promise.all([napJs, docTep("liberation-serif-regular.ttf"), docTep("liberation-serif-bold.ttf"), docTep("liberation-serif-italic.ttf"), docTep("logo-phieu.jpg")]).catch((e) => {
      _pdfSan = null;
      throw e;
    });
    return _pdfSan;
  }
  async function taiPdf(nguoi, phieu) {
    const [, thuong, dam, nghieng, logo] = await napThuVienPdf();
    const nd = noiDungPdf(nguoi, phieu);
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    [["ls-r.ttf", thuong, "normal"], ["ls-b.ttf", dam, "bold"], ["ls-i.ttf", nghieng, "italic"]].forEach(([t, d, k]) => {
      doc.addFileToVFS(t, d);
      doc.addFont(t, "LS", k);
    });
    const XANH = [31, 91, 40], NEN = [232, 243, 234], DO = [176, 32, 32], DEN = [20, 20, 20], XAM = [90, 90, 90], KE = [150, 150, 150];
    const L = 15, R = 195, DAY = 280;
    const COT = [L, 97, 127, 152], RONG = [82, 30, 25, 43];
    const anh = "data:image/jpeg;base64," + logo;
    const chu = (s, x, yy, { co: co2 = 11, kieu = "normal", mau = DEN, canh = "left", rong = 0 } = {}) => {
      doc.setFont("LS", kieu);
      doc.setFontSize(co2);
      doc.setTextColor(...mau);
      const dong2 = rong ? doc.splitTextToSize(String(s), rong) : [String(s)];
      doc.text(dong2, x, yy, { align: canh });
      return dong2.length;
    };
    const nenMo = () => {
      doc.saveGraphicsState();
      doc.setGState(new doc.GState({ opacity: 0.06 }));
      doc.addImage(anh, "JPEG", 105 - 32, 110, 64, 152);
      doc.setFont("LS", "bold");
      doc.setFontSize(34);
      doc.setTextColor(...XANH);
      const goc = 50, w = doc.getTextWidth(nd.chuChim), rad = goc * Math.PI / 180, cx = 105, cy = 160;
      doc.text(nd.chuChim, cx - w / 2 * Math.cos(rad), cy + w / 2 * Math.sin(rad), { angle: goc });
      doc.restoreGraphicsState();
    };
    let y;
    const dauBang = () => {
      doc.setFillColor(...NEN);
      doc.setDrawColor(...KE);
      doc.setLineWidth(0.2);
      doc.rect(L, y, R - L, 8, "FD");
      nd.cot.forEach((c, i) => chu(c, COT[i] + (i ? RONG[i] / 2 : 2), y + 5.4, { co: 10, kieu: "bold", mau: XANH, canh: i ? "center" : "left" }));
      [1, 2, 3].forEach((i) => doc.line(COT[i], y, COT[i], y + 8));
      y += 8;
    };
    const trangMoi = () => {
      doc.addPage();
      nenMo();
      y = 15;
      dauBang();
    };
    nenMo();
    doc.addImage(anh, "JPEG", L, 10, 9.3, 22);
    chu(nd.dauTrai[0], L + 13, 15, { co: 11 });
    chu(nd.dauTrai[1], L + 13, 21, { co: 13, kieu: "bold", mau: XANH });
    chu(nd.diaChi[0], L + 13, 26.5, { co: 9.5, kieu: "italic", mau: XAM });
    chu(nd.diaChi[1], L + 13, 31, { co: 9.5, kieu: "italic", mau: XAM });
    const vach = maVach128(nd.maVach);
    if (vach.length) {
      const w = 0.27, rongVach = vach.reduce((t, v) => t + v, 0) * w;
      let x = R - rongVach;
      doc.setFillColor(...DEN);
      vach.forEach((v, i) => {
        if (i % 2 === 0) doc.rect(x, 11, v * w, 11, "F");
        x += v * w;
      });
      chu(nd.maVach, R - rongVach / 2, 26, { co: 10, canh: "center" });
    }
    y = 44;
    chu(nd.tieuDe, 105, y, { co: 17, kieu: "bold", mau: XANH, canh: "center" });
    y += 10;
    for (let i = 0; i < nd.thongTin.length; i += 2) {
      [nd.thongTin[i], nd.thongTin[i + 1]].forEach((tt, j) => {
        if (!tt) return;
        const x = j ? 125 : L;
        chu(tt[0] + ":", x, y, { co: 11 });
        chu(tt[1], x + (j ? 22 : 27), y, { co: 11, kieu: "bold", rong: j ? 48 : 80 });
      });
      y += 6.5;
    }
    y += 3;
    dauBang();
    doc.setDrawColor(...KE);
    doc.setLineWidth(0.2);
    for (const g of nd.nhom) {
      if (y + 15 > DAY) trangMoi();
      doc.rect(L, y, R - L, 7);
      chu(g.nhom.toUpperCase(), L + 2, y + 4.9, { co: 10.5, kieu: "bold", mau: XANH });
      y += 7;
      for (const d of g.dong) {
        doc.setFont("LS", "normal");
        doc.setFontSize(11);
        const so = Math.max(...d.o.map((v, i) => doc.splitTextToSize(String(v), RONG[i] - 4).length));
        const cao = so * 4.6 + 2.6;
        if (y + cao > DAY) trangMoi();
        doc.rect(L, y, R - L, cao);
        [1, 2, 3].forEach((i) => doc.line(COT[i], y, COT[i], y + cao));
        d.o.forEach((v, i) => chu(v, i ? COT[i] + RONG[i] / 2 : COT[i] + 2, y + 4.8, {
          co: 11,
          kieu: i === 1 && d.la_bat_thuong ? "bold" : "normal",
          mau: i === 1 && d.la_bat_thuong ? DO : DEN,
          canh: i ? "center" : "left",
          rong: RONG[i] - 4
        }));
        y += cao;
      }
    }
    if (y + 42 > DAY) {
      doc.addPage();
      nenMo();
      y = 15;
    }
    y += 8;
    nd.thoiGian.forEach((t, i) => {
      chu(t[0] + ":", L, y + i * 6.5, { co: 11 });
      chu(t[1], L + 38, y + i * 6.5, { co: 11, kieu: "italic" });
    });
    const xk = 160;
    if (nd.ky.ngay) chu(nd.ky.ngay, xk, y, { co: 11, kieu: "italic", canh: "center" });
    chu(nd.ky.chucDanh, xk, y + 6.5, { co: 11, kieu: "bold", canh: "center" });
    if (nd.ky.ten) chu(nd.ky.ten, xk, y + 28, { co: 11, kieu: "bold", canh: "center" });
    const tong = doc.getNumberOfPages();
    for (let t = 1; t <= tong; t++) {
      doc.setPage(t);
      doc.setDrawColor(...KE);
      doc.line(L, 287, R, 287);
      chu(nd.chanTrang, L, 291.5, { co: 8.5, kieu: "italic", mau: XAM });
      chu(`${t}/${tong}`, R, 291.5, { co: 8.5, mau: XAM, canh: "right" });
    }
    const ten = tenTepPdf(nguoi, phieu);
    const tep = new File([doc.output("blob")], ten, { type: "application/pdf" });
    const laIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    if (laIos && navigator.canShare && navigator.canShare({ files: [tep] })) {
      try {
        await navigator.share({ files: [tep], title: ten });
      } catch (e) {
        if (e && e.name !== "AbortError") throw e;
      }
      return;
    }
    const url = URL.createObjectURL(tep), a = document.createElement("a");
    a.href = url;
    a.download = ten;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3e4);
    toast("Đã tải " + ten);
  }

  // src/khung/giao_dien.js
  var BAN = window.XN_CAU_HINH.BAN;
  var _luot = 0;
  var _the = null;
  var _dem = 0;
  var _ngan = [];
  var MAN = {
    lich_cua_toi: () => veLichCuaToi(),
    dat_lich: () => veDatLich(),
    ho_so: () => veHoSo(),
    ket_qua: () => veKetQua(),
    viec: () => veViec(),
    thu_tien: () => veThuTien(),
    tu_van: () => veTuVan(),
    bao_cao: () => veBaoCao(),
    quan_tri: () => veQuanTri(),
    thong_bao: () => veThongBao()
  };
  window.XNAPP = {
    luot: () => _luot,
    // Vẽ màn con và ghi một bước lịch sử, để phím Back quay về đúng màn trước (0.6.0: về màn con trước đó, không về thẳng đầu thẻ).
    moMan(f) {
      _luot++;
      _ngan.push(f);
      history.pushState({ the: _the, con: true, buoc: _ngan.length }, "");
      window.scrollTo(0, 0);
      return f();
    },
    quayLai() {
      history.back();
    },
    moThe: (ma) => moThe(ma),
    moLich: (id) => window.XNAPP.moMan(() => veChiTiet(id)),
    moHoSoTuVan: (id) => window.XNAPP.moMan(() => veHoSo2(id)),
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
  window.addEventListener("popstate", (e) => {
    _luot++;
    if (!_the) return;
    const buoc = e.state && e.state.the === _the && e.state.buoc;
    if (buoc && _ngan[buoc - 1]) {
      _ngan.length = buoc;
      veLai(_ngan[buoc - 1]);
    } else {
      _ngan = [];
      veMan();
    }
  });
  function dungKhung() {
    $("#app").innerHTML = `<header><div class="hdr-top"><img class="lg" src="logo.png" alt=""><div class="ten" id="tieu"></div><small>v${esc(BAN)}</small></div></header>
    <main id="nd" tabindex="-1"></main><nav id="nav" aria-label="Các mục chính"></nav>`;
  }
  function veDau() {
    const ten = tenHienThi();
    $("#tieu").innerHTML = `Xét nghiệm tại nhà<small>Bệnh viện đa khoa Cao su Dầu Tiếng${ten ? " · " + esc(ten) : ""}</small>`;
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
    _ngan = [];
    history.replaceState({ the: ma }, "");
    veNav();
    window.scrollTo(0, 0);
    veMan();
  }
  function veMan() {
    const f = MAN[_the];
    if (f) veLai(f);
  }
  function veLai(f) {
    Promise.resolve(f()).catch((e) => {
      ghiLoi2(_the, e);
      if (khung()) khung().innerHTML = baoLoi(e);
    });
  }
  var KHOA_KIEU = "xn_kieu_dang_nhap";
  function veDangNhap(kieu = "khach", thongDiep = "") {
    const laNv = kieu === "nv";
    try {
      localStorage.setItem(KHOA_KIEU, laNv ? "nv" : "khach");
    } catch (_) {
    }
    $("#app").innerHTML = `<div class="dn">
    <div class="dn-dau"><img src="logo.png" alt="" width="64" height="64"><h1>Xét nghiệm tại nhà</h1><p>Bệnh viện đa khoa Cao su Dầu Tiếng</p></div>
    ${thongDiep ? `<div class="uk-alert loi" role="alert">${esc(thongDiep)}</div>` : ""}
    <div class="dn-the card">
      <h2 class="dn-tieu">${laNv ? "Đăng nhập nhân viên" : "Đăng nhập"}</h2>
      <div id="dn-than"></div>
    </div>
    <p class="dn-doi">${laNv ? '<button class="lk" data-k="khach">Khách hàng</button>' : '<button class="lk" data-k="nv">Nhân viên bệnh viện đăng nhập</button>'}</p>
    ${cheDoThu() ? `<div class="dn-thu card"><b>Bản thử</b>
      <div class="chips">${VAI_THU.map(([v, c]) => `<button class="chip" data-v="${v}">${esc(c)}</button>`).join("")}</div></div>` : ""}
    <p class="dn-chan mut">Phiên bản ${esc(BAN)}</p></div><div id="toast" role="status"></div>`;
    $$("[data-k]").forEach((b) => b.onclick = () => veDangNhap(b.dataset.k));
    $$("[data-v]").forEach((b) => b.onclick = () => choNut(b, async () => {
      try {
        await vaoThu(b.dataset.v);
        vaoApp();
      } catch (e) {
        toast(e.message);
      }
    }));
    if (laNv) veDangNhapNhanVien();
    else veBuocSdt();
  }
  function veDangNhapNhanVien() {
    $("#dn-than").innerHTML = `<form id="f4"><label>Số điện thoại<input name="sdt" type="tel" inputmode="tel" autocomplete="username" placeholder="09xx xxx xxx" required></label>
    <label>Mật khẩu<input name="mk" type="password" autocomplete="current-password" required></label>
    <div id="loi"></div><button class="full">Đăng nhập</button></form>`;
    $("#f4").onsubmit = (ev) => {
      ev.preventDefault();
      const sdt = ev.target.sdt.value, mk = ev.target.mk.value;
      choNut($("#f4 button"), async () => {
        try {
          await dangNhapNhanVien(sdt, mk);
          vaoApp(true);
        } catch (e) {
          if ($("#f4")) {
            $("#f4").mk.value = "";
            $("#loi").innerHTML = baoLoi(e);
          }
        }
      });
    };
  }
  function veBuocSdt() {
    $("#dn-than").innerHTML = `<form id="f1"><label>Số điện thoại<input name="sdt" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xx xxx xxx" required></label>
    <div id="loi"></div><button class="full">Tiếp tục</button></form>`;
    $("#f1").onsubmit = (ev) => {
      ev.preventDefault();
      const nut = $("#f1 button"), sdt = $("#f1 [name=sdt]").value;
      choNut(nut, async () => {
        try {
          const r = await tiepTuc(sdt);
          if (r.daVao) vaoApp();
          else veBuocMa(r);
        } catch (e) {
          $("#loi").innerHTML = baoLoi(e);
        }
      });
    };
  }
  function veBuocMa({ sdt, kenh, maThu }) {
    $("#dn-than").innerHTML = `<form id="f2"><p>Mã đã gửi ${kenh === "zalo" ? "qua Zalo" : ""} tới <b>${esc(sdt)}</b>.</p>
    ${maThu ? `<div class="uk-alert">Mã thử: <b>${esc(maThu)}</b></div>` : ""}
    <label>Mã xác nhận<input name="ma" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 số" required></label>
    <div id="loi"></div><button class="full">Xác nhận</button><button type="button" class="full sec" id="doiso">Đổi số điện thoại</button></form>`;
    $("#doiso").onclick = veBuocSdt;
    $("#f2").onsubmit = (ev) => {
      ev.preventDefault();
      choNut($("#f2 button"), async () => {
        try {
          await xacNhanMa(sdt, $("#f2 [name=ma]").value);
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
    khung().innerHTML = `<div class="muc"><b>Thông báo</b><span>${chuaDoc ? chuaDoc + " chưa đọc" : ""}</span></div>` + (ds4.length ? '<div class="ds">' + ds4.map((t) => `<div class="vr ${t.da_doc ? "da_dong" : "moi"}" data-tb="${t.id}" data-l="${t.lich_dat_id || ""}" data-tv="${t.tu_van_id || ""}" data-kq="${t.phieu_ket_qua_id ? 1 : ""}">
      <i></i><div class="n"><h3>${esc(t.tieu_de)}</h3><span class="mut">${esc(t.noi_dung)}</span></div><div class="p"><span>${gioVN(t.tao_luc)}</span></div></div>`).join("") + "</div>" : trong("Chưa có thông báo"));
    $$("[data-tb]").forEach((r) => r.onclick = async () => {
      if (r.classList.contains("moi")) {
        try {
          await daDoc(r.dataset.tb);
          window.XNAPP.datDem(Math.max(0, _dem - 1));
        } catch (_) {
        }
      }
      if (r.dataset.kq) window.XNAPP.moThe("ket_qua");
      else if (r.dataset.tv) window.XNAPP.moHoSoTuVan(r.dataset.tv);
      else if (r.dataset.l) window.XNAPP.moLich(r.dataset.l);
      else r.className = "vr da_dong";
    });
  }
  function vaoApp(vuaKiemVai = false) {
    dungKhung();
    veDau();
    const dauTrang = document.createElement("div");
    dauTrang.id = "toast";
    dauTrang.setAttribute("role", "status");
    if (!$("#toast")) document.body.append(dauTrang);
    _the = theDau();
    _ngan = [];
    veNav();
    veMan();
    $(".hdr-top").insertAdjacentHTML("beforeend", `<button class="thoat" id="thoat" aria-label="Đăng xuất">${hinh("thoat")}</button>`);
    $("#thoat").onclick = async () => {
      if (!confirm("Đăng xuất khỏi app?")) return;
      const laNv = laNhanVien();
      await thoat();
      _the = null;
      veDangNhap(laNv ? "nv" : "khach");
    };
    moThongBao().then((r) => window.XNAPP.datDem(r.chuaDoc)).catch(() => {
    });
    if (!vuaKiemVai) kiemLaiNhanVien2().then((r) => {
      if (!r.conQuyen) {
        _the = null;
        veDangNhap("nv", r.thongDiep);
      } else if (r.doiVai) {
        veDau();
        _the = theDau();
        veNav();
        veMan();
      }
    }).catch(() => {
    });
  }
  window.addEventListener("error", (e) => ghiLoi2("window", e.error || e.message));
  window.addEventListener("unhandledrejection", (e) => ghiLoi2("promise", e.reason));
  document.addEventListener("DOMContentLoaded", async () => {
    try {
      const { daDangNhap } = await khoiDong(window.XN_CAU_HINH);
      let kieuCu = null;
      try {
        kieuCu = localStorage.getItem(KHOA_KIEU);
      } catch (_) {
      }
      if (daDangNhap) vaoApp();
      else veDangNhap(kieuCu === "nv" ? "nv" : "khach");
    } catch (e) {
      $("#app").innerHTML = baoLoi(e);
    }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {
    });
  });
})();
