// Gửi mã OTP 6 số khi khách đăng ký lần đầu. Mỗi số tối đa 3 lần / 10 phút; mã sống 5 phút.
import { phucVu, traLoi, traLoi_loi, mayChuQuanTri, chuanHoaSdt, bam, docCauHinh } from "../_chung/may_chu.ts";
import { chonKenh } from "../_chung/otp_kenh.ts";

phucVu(async (than) => {
  const sdt = chuanHoaSdt(than.so_dien_thoai);
  if (!sdt) return traLoi_loi("Số điện thoại không hợp lệ");
  const quanTri = mayChuQuanTri();
  const muoiPhutTruoc = new Date(Date.now() - 10 * 60_000).toISOString();
  const { count } = await quanTri.from("otp_ma").select("id", { count: "exact", head: true }).eq("so_dien_thoai", sdt).gte("tao_luc", muoiPhutTruoc);
  if ((count ?? 0) >= 3) return traLoi_loi("Đã xin mã 3 lần, thử lại sau 10 phút", 429);

  const ma = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  const cauHinh = await docCauHinh(quanTri);
  const kenh = chonKenh(cauHinh.otpKenh, quanTri);
  const ket = await kenh.gui(sdt, ma);
  if (!ket.thanh_cong) {
    console.error("Gửi OTP hỏng", ket.kenh, ket.loi);
    return traLoi_loi(ket.kenh === "zalo" ? "Không gửi được mã qua Zalo" : "Chưa gửi được mã, thử lại sau", 502);
  }

  const { error } = await quanTri.from("otp_ma").insert({
    so_dien_thoai: sdt, ma_bam: await bam(sdt + ":" + ma), kenh: ket.kenh,
    het_han_luc: new Date(Date.now() + 5 * 60_000).toISOString(),
  });
  if (error) throw error;
  return traLoi({ da_gui: true, kenh: ket.kenh, ...(cauHinh.cheDoThu && ket.ma_hien_thi ? { ma_thu: ket.ma_hien_thi } : {}) });
});
