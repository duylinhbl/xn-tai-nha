// Đối chiếu một nhân viên XN với dòng nhân sự QLHC rồi (nếu được vào) trả email tài khoản XN để tạo phiên.
// Luật nằm trong hàm SQL nhan_vien_dong_bo; tệp này chỉ thêm việc tạo tài khoản auth cho người lần đầu vào XN.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import type { DongNhanSu } from "./nguon_nhan_su.ts";

export type KetQuaDongBo = { duoc_vao: boolean; ly_do?: "chua_cap_vai" | "nghi_viec" | "khong_tim_thay" | null; nhan_vien_id?: string; vai?: string[] };

// Tài khoản XN của nhân viên lấy từ QLHC: id = nguoi_dung_id của QLHC, email <id>@nv.xn.local (không dùng SĐT vì SĐT đổi được).
export const emailNhanVienNguon = (nguoiDungId: string) => `${nguoiDungId}@nv.xn.local`;

async function taoTaiKhoan(quanTri: SupabaseClient, nguoiDungId: string): Promise<string> {
  const { data, error } = await quanTri.auth.admin.createUser({
    id: nguoiDungId, email: emailNhanVienNguon(nguoiDungId), email_confirm: true, app_metadata: { nguon_id: nguoiDungId },
  } as Parameters<typeof quanTri.auth.admin.createUser>[0]);
  if (!error && data.user) return data.user.id;
  // Lần trước tạo tài khoản xong nhưng chưa kịp ghi nhân viên: dùng lại.
  const { data: daCo } = await quanTri.auth.admin.getUserById(nguoiDungId);
  if (daCo?.user) return daCo.user.id;
  throw error ?? new Error("Không tạo được tài khoản nhân viên");
}

// dong = null: người không còn trong view nhân sự → tắt nếu đã có bên XN (lý do khong_tim_thay).
export async function dongBoNhanVien(
  quanTri: SupabaseClient, nguoiDungId: string, dong: DongNhanSu | null, nguonGoi: "dang_nhap" | "kiem_lai",
): Promise<KetQuaDongBo> {
  const pNguon = dong ?? { nguoi_dung_id: nguoiDungId, dang_lam: false, khong_tim_thay: true };
  const goi = async (taiKhoanMoi: string | null) => {
    const { data, error } = await quanTri.rpc("nhan_vien_dong_bo", { p_nguon: pNguon, p_tai_khoan_moi: taiKhoanMoi, p_nguon_goi: nguonGoi });
    if (error) throw error;
    return data as KetQuaDongBo & { can_tai_khoan?: boolean };
  };
  let kq = await goi(null);
  if (kq.can_tai_khoan) kq = await goi(await taoTaiKhoan(quanTri, nguoiDungId));
  return kq;
}

export async function emailCuaTaiKhoan(quanTri: SupabaseClient, id: string): Promise<string> {
  const { data, error } = await quanTri.auth.admin.getUserById(id);
  if (error || !data.user?.email) throw error ?? new Error("Tài khoản nhân viên không có email");
  return data.user.email;
}

export const CAU_TU_CHOI: Record<string, string> = {
  chua_cap_vai: "Tài khoản chưa được cấp vai trong app Xét nghiệm tại nhà. Đề nghị liên hệ quản trị app hoặc Phòng Tổ chức Hành chính.",
  nghi_viec: "Tài khoản đã ngừng hoạt động trên phần mềm Quản lý hành chính.",
  khong_tim_thay: "Không tìm thấy tài khoản trên phần mềm Quản lý hành chính. Đề nghị liên hệ Phòng Tổ chức Hành chính.",
};
