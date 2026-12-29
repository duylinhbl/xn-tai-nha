// Kiểm mã OTP; đúng thì tạo (nếu chưa có) tài khoản khách và trả phiên đăng nhập. Sai 5 lần thì mã hỏng.
// Từ 0.6.0 ghi phiên vào otp_phien: phiên mở bằng OTP mới xem được kết quả xét nghiệm.
import { phucVu, traLoi, traLoi_loi, mayChuQuanTri, chuanHoaSdt, bam, taoPhien, layHoacTaoTaiKhoanKhach, ghiPhienOtp } from "../_chung/may_chu.ts";

phucVu(async (than) => {
  const sdt = chuanHoaSdt(than.so_dien_thoai);
  const ma = String(than.ma ?? "").trim();
  if (!sdt || !/^\d{6}$/.test(ma)) return traLoi_loi("Nhập đủ số điện thoại và mã 6 số");
  const quanTri = mayChuQuanTri();
  const { data: otp } = await quanTri.from("otp_ma").select("id, ma_bam, het_han_luc, so_lan_sai")
    .eq("so_dien_thoai", sdt).eq("da_dung", false).order("tao_luc", { ascending: false }).limit(1).maybeSingle();
  if (!otp || new Date(otp.het_han_luc) < new Date() || otp.so_lan_sai >= 5) return traLoi_loi("Mã đã hết hạn, anh/chị bấm Gửi lại mã");
  if (otp.ma_bam !== await bam(sdt + ":" + ma)) {
    await quanTri.from("otp_ma").update({ so_lan_sai: otp.so_lan_sai + 1 }).eq("id", otp.id);
    return traLoi_loi(`Mã chưa đúng, còn ${4 - otp.so_lan_sai} lần thử`);
  }
  await quanTri.from("otp_ma").update({ da_dung: true }).eq("id", otp.id);
  const email = await layHoacTaoTaiKhoanKhach(quanTri, sdt);
  const phien = await taoPhien(quanTri, email);
  await ghiPhienOtp(quanTri, phien, sdt);
  return traLoi({ phien });
});
