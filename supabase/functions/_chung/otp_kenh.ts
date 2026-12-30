// Lớp gửi OTP đổi được kênh. Kênh chọn ở bảng cau_hinh_he_thong (otp_kenh): "gia" (chế độ thử) | "zalo" (Zalo ZNS).
// Thêm kênh SMS sau này: viết một hàm cùng dạng GuiOtp và thêm vào CAC_KENH.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { sdtSangDang84, bam } from "./may_chu.ts";
import { layMaTruyCap, LOI_MA_HONG, type Cong } from "./zalo_ma.ts";

export type KetQuaGui = { thanh_cong: boolean; kenh: string; ma_hien_thi?: string; loi?: string };
type GuiOtp = (sdt: string, ma: string) => Promise<KetQuaGui>;

// Kênh giả: không gửi gì; chế độ thử trả mã về màn hình để bấm thử.
const guiGia = (): GuiOtp => async (_sdt, ma) => ({ thanh_cong: true, kenh: "gia", ma_hien_thi: ma });

// Khoá Zalo đặt ở /srv/xn/bi-mat-functions.env (nạp bằng nap-zalo.sh trên máy chủ, không qua chat):
//   ZALO_APP_ID, ZALO_APP_SECRET   ứng dụng Zalo đã liên kết OA
//   ZALO_OA_REFRESH_TOKEN          mã làm mới cấp lần đầu (sau đó máy chủ tự xoay, giữ ở bảng zalo_ma_truy_cap)
//   ZALO_ZNS_TEMPLATE_OTP          mã mẫu ZNS loại OTP đã duyệt; ZALO_ZNS_TEN_THAM_SO tên tham số (mặc định "otp")
//   ZALO_ZNS_CHE_DO=development    gửi thử, chỉ tới quản trị viên OA (bỏ trống khi chạy thật)
const URL_LAM_MOI = "https://oauth.zaloapp.com/v4/oa/access_token";
const URL_ZNS = "https://business.openapi.zalo.me/message/template";

function congZalo(quanTri: SupabaseClient): Cong {
  const bang = () => quanTri.from("zalo_ma_truy_cap");
  const nay = () => new Date().toISOString();
  return {
    doc: async () => (await bang().select("ma_truy_cap, ma_lam_moi, het_han_luc, hat_giong").eq("id", 1).maybeSingle()).data,
    giu: async (truocLuc) => {
      const { data } = await bang().update({ dang_lam_moi_luc: nay() }).eq("id", 1)
        .or(`dang_lam_moi_luc.is.null,dang_lam_moi_luc.lt."${truocLuc}"`).select("id");
      return !!data && data.length > 0;
    },
    ghi: async (dong) => { await bang().update({ ...dong, dang_lam_moi_luc: null, cap_nhat_luc: nay() }).eq("id", 1); },
    nha: async (loi) => { console.error("Zalo làm mới:", loi); await bang().update({ dang_lam_moi_luc: null, loi_cuoi: loi, cap_nhat_luc: nay() }).eq("id", 1); },
    lamMoi: async (maLamMoi) => {
      const r = await fetch(URL_LAM_MOI, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", secret_key: Deno.env.get("ZALO_APP_SECRET") ?? "" },
        body: new URLSearchParams({ refresh_token: maLamMoi, app_id: Deno.env.get("ZALO_APP_ID") ?? "", grant_type: "refresh_token" }),
      });
      return await r.json().catch(() => ({ error: r.status }));
    },
    bam,
    maNapTay: Deno.env.get("ZALO_OA_REFRESH_TOKEN") || null,
    bayGio: () => Date.now(),
    cho: (ms) => new Promise((x) => setTimeout(x, ms)),
  };
}

const guiZalo = (quanTri: SupabaseClient): GuiOtp => async (sdt, ma) => {
  const maMau = Deno.env.get("ZALO_ZNS_TEMPLATE_OTP");
  if (!maMau || !Deno.env.get("ZALO_APP_ID") || !Deno.env.get("ZALO_APP_SECRET")) return { thanh_cong: false, kenh: "zalo", loi: "Chưa cấu hình Zalo ZNS" };
  const cong = congZalo(quanTri);
  const tenThamSo = Deno.env.get("ZALO_ZNS_TEN_THAM_SO") || "otp";
  const than = {
    phone: sdtSangDang84(sdt), template_id: maMau, template_data: { [tenThamSo]: ma }, tracking_id: crypto.randomUUID(),
    ...(Deno.env.get("ZALO_ZNS_CHE_DO") === "development" ? { mode: "development" } : {}),
  };
  const gui = async (maTruyCap: string) => {
    const r = await fetch(URL_ZNS, { method: "POST", headers: { "Content-Type": "application/json", access_token: maTruyCap }, body: JSON.stringify(than) });
    return { trangThai: r.status, ket: await r.json().catch(() => ({})) };
  };
  let maTruyCap = await layMaTruyCap(cong);
  if (!maTruyCap) return { thanh_cong: false, kenh: "zalo", loi: "Không có mã truy cập Zalo OA" };
  let { trangThai, ket } = await gui(maTruyCap);
  if (LOI_MA_HONG.has(Number(ket.error))) {                       // mã hỏng sớm: làm mới rồi gửi lại một lần
    maTruyCap = await layMaTruyCap(cong, true);
    if (maTruyCap) ({ trangThai, ket } = await gui(maTruyCap));
  }
  if (ket.error === 0) return { thanh_cong: true, kenh: "zalo" };
  console.error("ZNS lỗi", ket.error, ket.message);
  return { thanh_cong: false, kenh: "zalo", loi: `ZNS ${ket.error ?? trangThai}` };
};

const CAC_KENH: Record<string, (quanTri: SupabaseClient) => GuiOtp> = { gia: guiGia, zalo: guiZalo };

export function chonKenh(ten: string, quanTri: SupabaseClient): { ten: string; gui: GuiOtp } {
  if (!CAC_KENH[ten]) throw new Error("Kênh OTP không có: " + ten);
  return { ten, gui: CAC_KENH[ten](quanTri) };
}
