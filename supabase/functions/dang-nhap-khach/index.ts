// Khách vào lại trên máy quen (0.6.1): SĐT + mã máy cấp lúc nhập đúng OTP. Không còn đăng nhập bằng ngày sinh (anh Linh bỏ 29/12).
// Sai 5 lần trong 15 phút thì khoá 15 phút. Máy lạ, mã sai hoặc hết hạn: app chuyển sang gửi OTP.
import { phucVu, traLoi, traLoi_loi, mayChuQuanTri, chuanHoaSdt, taoPhien, emailKhach, kiemMaMay } from "../_chung/may_chu.ts";

phucVu(async (than) => {
  const sdt = chuanHoaSdt(than.so_dien_thoai);
  const maMay = String(than.ma_may ?? "");
  if (!sdt || !maMay) return traLoi_loi("Nhập số điện thoại");
  const quanTri = mayChuQuanTri();
  const muoiLamPhutTruoc = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await quanTri.from("dang_nhap_log").select("id", { count: "exact", head: true })
    .eq("so_dien_thoai", sdt).eq("thanh_cong", false).gte("luc", muoiLamPhutTruoc);
  if ((count ?? 0) >= 5) return traLoi_loi("Sai quá 5 lần, anh/chị đợi 15 phút rồi thử lại", 429);
  const dung = await kiemMaMay(quanTri, sdt, maMay);
  await quanTri.from("dang_nhap_log").insert({ so_dien_thoai: sdt, thanh_cong: dung });
  if (!dung) return traLoi_loi("Máy chưa xác nhận", 401);
  return traLoi({ phien: await taoPhien(quanTri, emailKhach(sdt)) });
});
