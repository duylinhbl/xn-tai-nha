// Danh sách nhân sự QLHC cho màn Quản trị của app XN: chọn người để cấp/bỏ vai trong app (nhận mẫu, bác sĩ, quản trị).
// Chỉ quản trị XN gọi được. Ghép: dòng nhân sự QLHC (view nhan_su_xn hoặc bảng thử) + vai đang có, lịch sử cấp vai, đã có tài khoản XN chưa.
import { phucVu, traLoi, traLoi_loi, mayChuQuanTri, docCauHinh } from "../_chung/may_chu.ts";
import { chonNguonNhanSu, LoiCauHinh } from "../_chung/nguon_nhan_su.ts";

phucVu(async (_than, req) => {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return traLoi_loi("Chưa đăng nhập", 401);
  const quanTri = mayChuQuanTri();
  const { data: nguoi, error } = await quanTri.auth.getUser(jwt);
  if (error || !nguoi.user) return traLoi_loi("Chưa đăng nhập", 401);
  const { data: laQt } = await quanTri.from("nhan_vien_vai_tro").select("nhan_vien_id, nhan_vien!inner(hoat_dong)")
    .eq("nhan_vien_id", nguoi.user.id).eq("vai_tro", "quan_tri").eq("nhan_vien.hoat_dong", true).maybeSingle();
  if (!laQt) return traLoi_loi("Chỉ quản trị app xem được danh sách nhân sự", 403);

  let nguon;
  try { nguon = chonNguonNhanSu(quanTri, await docCauHinh(quanTri)); }
  catch (e) {
    if (e instanceof LoiCauHinh) { console.error(e.message); return traLoi_loi("Chưa nối được danh sách nhân sự Quản lý hành chính. Đề nghị báo quản trị máy chủ.", 503); }
    throw e;
  }
  const [nhanSu, vai, taiKhoan] = await Promise.all([
    nguon.dsTatCa(),
    quanTri.from("vai_noi_bo").select("nguon_id, vai_tro, cap_luc, nguoi_cap, ket_thuc_luc, nguoi_ket_thuc").order("cap_luc", { ascending: false }),
    quanTri.from("nhan_vien").select("id, ho_ten, nguon_id, hoat_dong").not("nguon_id", "is", null),
  ]);
  if (vai.error) throw vai.error;
  if (taiKhoan.error) throw taiKhoan.error;
  const tenNv = new Map((taiKhoan.data ?? []).map((n) => [n.id, n.ho_ten]));
  // Người cấp có thể là nhân viên không lấy từ QLHC (tài khoản thử): hỏi thêm tên
  const thieu = [...new Set((vai.data ?? []).flatMap((v) => [v.nguoi_cap, v.nguoi_ket_thuc]).filter((x) => x && !tenNv.has(x)))];
  if (thieu.length) {
    const { data } = await quanTri.from("nhan_vien").select("id, ho_ten").in("id", thieu);
    for (const n of data ?? []) tenNv.set(n.id, n.ho_ten);
  }
  const theoNguoi = new Map<string, typeof vai.data>();
  for (const v of vai.data ?? []) theoNguoi.set(v.nguon_id, [...(theoNguoi.get(v.nguon_id) ?? []), v]);
  const coTaiKhoan = new Map((taiKhoan.data ?? []).map((n) => [n.nguon_id, n.hoat_dong]));
  return traLoi({
    nguon: nguon.ten,
    // QLHC 2.11.0 trở lên có cột nghề nghiệp; QLHC 2.10.0 thì không (màn Quản trị tắt lọc theo nghề)
    co_cot_nghe: nhanSu.some((d) => d.co_cot_nghe),
    nhan_su: nhanSu.map((d) => {
      const ds = theoNguoi.get(d.nguoi_dung_id) ?? [];
      return {
        nguoi_dung_id: d.nguoi_dung_id, ho_ten: d.ho_ten, so_dien_thoai: d.so_dien_thoai, ten_khoa_phong: d.ten_khoa_phong,
        dang_lam: d.dang_lam, co_tai_khoan_qlhc: !!d.auth_id, vai_qlhc: d.vai ?? [],
        nghe_nghiep_ma: d.nghe_nghiep_ma, ten_nghe_nghiep: d.ten_nghe_nghiep,
        vai_xn: ds.filter((v) => !v.ket_thuc_luc).map((v) => v.vai_tro),
        lich_su: ds.map((v) => ({ vai_tro: v.vai_tro, cap_luc: v.cap_luc, nguoi_cap: tenNv.get(v.nguoi_cap) ?? null,
          ket_thuc_luc: v.ket_thuc_luc, nguoi_ket_thuc: tenNv.get(v.nguoi_ket_thuc) ?? null })),
        da_vao_xn: coTaiKhoan.has(d.nguoi_dung_id), dang_vao_duoc: coTaiKhoan.get(d.nguoi_dung_id) === true,
      };
    }),
  });
});
