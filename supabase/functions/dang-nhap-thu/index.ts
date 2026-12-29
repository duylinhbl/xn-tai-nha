// CHỈ CHẾ ĐỘ THỬ (cau_hinh_he_thong.che_do_thu = 1): đăng nhập nhanh bằng vai trò, dùng tài khoản giả. Tắt là hàm từ chối.
import { phucVu, traLoi, traLoi_loi, mayChuQuanTri, taoPhien, docCauHinh, ghiPhienOtp } from "../_chung/may_chu.ts";

const TAI_KHOAN_THU: Record<string, string> = {
  khach: "84900000001@khach.xn.local",
  cham_soc: "cham_soc@thu.xn.local",
  to_truong: "to_truong@thu.xn.local",
  lay_mau: "lay_mau@thu.xn.local",
  lay_mau_2: "lay_mau_2@thu.xn.local",
  nhan_mau: "nhan_mau@thu.xn.local",
  ke_toan: "ke_toan@thu.xn.local",
  bac_si: "bac_si@thu.xn.local",
  quan_tri: "quan_tri@thu.xn.local",
};

phucVu(async (than) => {
  const quanTri = mayChuQuanTri();
  if (!(await docCauHinh(quanTri)).cheDoThu) return traLoi_loi("Không có ở bản chính thức", 404);
  const email = TAI_KHOAN_THU[String(than.vai_tro ?? "")];
  if (!email) return traLoi_loi("Vai trò không có");
  const phien = await taoPhien(quanTri, email);
  if (than.vai_tro === "khach") await ghiPhienOtp(quanTri, phien, "0900000001");   // khách thử xem được kết quả giả (0.6.0)
  return traLoi({ phien });
});
