// Khách đăng nhập lại không cần OTP: (SĐT hoặc mã lịch) + ngày sinh. Sai 5 lần trong 15 phút thì khoá 15 phút.
import { phucVu, traLoi, traLoi_loi, mayChuQuanTri, chuanHoaSdt, taoPhien, emailKhach } from "../_chung/may_chu.ts";

phucVu(async (than) => {
  const dinhDanh = String(than.dinh_danh ?? "").trim().toUpperCase();
  const ngaySinh = String(than.ngay_sinh ?? "");
  if (!dinhDanh || !/^\d{4}-\d{2}-\d{2}$/.test(ngaySinh)) return traLoi_loi("Nhập số điện thoại hoặc mã lịch, và ngày sinh");
  const quanTri = mayChuQuanTri();

  let sdt = chuanHoaSdt(dinhDanh);
  if (!sdt) {   // là mã lịch
    const { data: lich } = await quanTri.from("lich_dat").select("khach_hang:khach_hang_id(so_dien_thoai)").eq("ma_lich", dinhDanh).maybeSingle();
    sdt = (lich?.khach_hang as { so_dien_thoai?: string } | null)?.so_dien_thoai ?? null;
  }
  const khoaKhoa = sdt ?? dinhDanh;
  const muoiLamPhutTruoc = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await quanTri.from("dang_nhap_log").select("id", { count: "exact", head: true })
    .eq("so_dien_thoai", khoaKhoa).eq("thanh_cong", false).gte("luc", muoiLamPhutTruoc);
  if ((count ?? 0) >= 5) return traLoi_loi("Sai quá 5 lần, anh/chị đợi 15 phút rồi thử lại", 429);

  const { data: khach } = sdt
    ? await quanTri.from("khach_hang").select("id, ngay_sinh").eq("so_dien_thoai", sdt).maybeSingle()
    : { data: null };
  const dung = !!khach && khach.ngay_sinh === ngaySinh;
  await quanTri.from("dang_nhap_log").insert({ so_dien_thoai: khoaKhoa, thanh_cong: dung });
  if (!dung) return traLoi_loi("Thông tin chưa khớp. Nếu chưa đăng ký, anh/chị chọn Đăng ký mới", 401);
  return traLoi({ phien: await taoPhien(quanTri, emailKhach(sdt!)) });
});
