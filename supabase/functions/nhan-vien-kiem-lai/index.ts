// Kiểm lại vai của nhân viên đang có phiên XN (app gọi mỗi lần mở). QLHC đã thu vai hoặc người đã nghỉ thì tắt ngay,
// thu hồi mọi phiên XN của người đó; không phải chờ đồng bộ đêm. Tài khoản không lấy từ QLHC (thử, nội bộ) thì bỏ qua.
import { phucVu, traLoi, traLoi_loi, mayChuQuanTri, docCauHinh } from "../_chung/may_chu.ts";
import { chonNguonNhanSu, LoiCauHinh } from "../_chung/nguon_nhan_su.ts";
import { dongBoNhanVien, CAU_TU_CHOI } from "../_chung/nhan_vien.ts";

phucVu(async (_than, req) => {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return traLoi_loi("Chưa đăng nhập", 401);
  const quanTri = mayChuQuanTri();
  const { data: nguoi, error } = await quanTri.auth.getUser(jwt);
  if (error || !nguoi.user) return traLoi_loi("Chưa đăng nhập", 401);

  const { data: nv } = await quanTri.from("nhan_vien").select("id, nguon_id").eq("id", nguoi.user.id).maybeSingle();
  if (!nv?.nguon_id) return traLoi({ con_quyen: true, bo_qua: true });

  let nguon;
  try { nguon = chonNguonNhanSu(quanTri, await docCauHinh(quanTri)); }
  catch (e) {
    // Chưa cấu hình (vd đổi nguồn giữa chừng): không tắt ai vì lỗi cấu hình, chỉ ghi lại.
    if (e instanceof LoiCauHinh) { console.error(e.message); return traLoi({ con_quyen: true, bo_qua: true }); }
    throw e;
  }

  const dong = await nguon.timTheoNguoiDungId(nv.nguon_id);
  const kq = await dongBoNhanVien(quanTri, nv.nguon_id, dong, "kiem_lai");
  if (!kq.duoc_vao) {
    await quanTri.auth.admin.signOut(jwt, "global").catch((e) => console.error("Thu hồi phiên lỗi", e));
    return traLoi({ con_quyen: false, thong_diep: CAU_TU_CHOI[kq.ly_do ?? "chua_cap_vai"] });
  }
  return traLoi({ con_quyen: true, vai: kq.vai ?? [] });
});
