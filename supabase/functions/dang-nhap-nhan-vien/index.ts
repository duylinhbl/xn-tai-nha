// Nhân viên đăng nhập XN bằng tài khoản QLHC. Trình duyệt đã đăng nhập ở máy chủ giữ mật khẩu (QLHC, hoặc chính XN ở chế độ thử)
// và gửi phiên vừa nhận lên đây. Mật khẩu KHÔNG qua hàm này. Hàm: hỏi lại máy chủ đó phiên này của ai → đọc dòng nhân sự
// → đối chiếu vai (nhan_vien_dong_bo) → cấp phiên XN. Trình duyệt đăng xuất phiên QLHC ngay sau đó.
import { phucVu, traLoi, traLoi_loi, mayChuQuanTri, taoPhien, docCauHinh } from "../_chung/may_chu.ts";
import { chonNguonNhanSu, LoiCauHinh } from "../_chung/nguon_nhan_su.ts";
import { dongBoNhanVien, emailCuaTaiKhoan, CAU_TU_CHOI } from "../_chung/nhan_vien.ts";

phucVu(async (than) => {
  const maTruyCap = String(than.phien_nguon ?? "");
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(maTruyCap)) return traLoi_loi("Thiếu phiên đăng nhập");
  const quanTri = mayChuQuanTri();

  let nguon;
  try { nguon = chonNguonNhanSu(quanTri, await docCauHinh(quanTri)); }
  catch (e) {
    if (e instanceof LoiCauHinh) { console.error(e.message); return traLoi_loi("Chức năng đăng nhập nhân viên chưa được cấu hình. Đề nghị báo quản trị.", 503); }
    throw e;
  }

  const authId = await nguon.xacThuc(maTruyCap);
  if (!authId) return traLoi_loi("Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Đề nghị đăng nhập lại.", 401);

  const dong = await nguon.timTheoAuthId(authId);
  if (!dong) return traLoi_loi(CAU_TU_CHOI.chua_cap_vai, 403);

  const kq = await dongBoNhanVien(quanTri, dong.nguoi_dung_id, dong, "dang_nhap");
  if (!kq.duoc_vao || !kq.nhan_vien_id) return traLoi_loi(CAU_TU_CHOI[kq.ly_do ?? "chua_cap_vai"], 403);

  return traLoi({ phien: await taoPhien(quanTri, await emailCuaTaiKhoan(quanTri, kq.nhan_vien_id)), vai: kq.vai ?? [] });
});
