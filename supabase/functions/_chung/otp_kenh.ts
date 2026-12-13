// Lớp gửi OTP đổi được kênh. Kênh chọn ở bảng cau_hinh_he_thong (otp_kenh): "gia" (chế độ thử) | "zalo" (Zalo ZNS).
// Thêm kênh SMS sau này: viết một hàm cùng dạng GuiOtp và thêm vào CAC_KENH.
import { sdtSangDang84 } from "./may_chu.ts";

export type KetQuaGui = { thanh_cong: boolean; kenh: string; ma_hien_thi?: string; loi?: string };
type GuiOtp = (sdt: string, ma: string) => Promise<KetQuaGui>;

// Kênh giả: không gửi gì; chế độ thử trả mã về màn hình để bấm thử.
const guiGia: GuiOtp = async (_sdt, ma) => ({ thanh_cong: true, kenh: "gia", ma_hien_thi: ma });

// Zalo ZNS: cần OA đã xác thực, mẫu ZNS loại OTP đã duyệt, access token của OA.
// Mẫu ZNS phải có tham số tên "otp" (đổi qua ZALO_ZNS_TEN_THAM_SO nếu mẫu đặt tên khác).
const guiZalo: GuiOtp = async (sdt, ma) => {
  const maTruyCap = Deno.env.get("ZALO_OA_ACCESS_TOKEN");
  const maMau = Deno.env.get("ZALO_ZNS_TEMPLATE_OTP");
  if (!maTruyCap || !maMau) return { thanh_cong: false, kenh: "zalo", loi: "Chưa cấu hình Zalo ZNS" };
  const tenThamSo = Deno.env.get("ZALO_ZNS_TEN_THAM_SO") ?? "otp";
  const phanHoi = await fetch("https://business.openapi.zalo.me/message/template", {
    method: "POST",
    headers: { "Content-Type": "application/json", access_token: maTruyCap },
    body: JSON.stringify({ phone: sdtSangDang84(sdt), template_id: maMau, template_data: { [tenThamSo]: ma }, tracking_id: crypto.randomUUID() }),
  });
  const ket = await phanHoi.json().catch(() => ({}));
  if (ket.error === 0) return { thanh_cong: true, kenh: "zalo" };
  console.error("ZNS lỗi", ket.error, ket.message);
  return { thanh_cong: false, kenh: "zalo", loi: `ZNS ${ket.error ?? phanHoi.status}` };
};

const CAC_KENH: Record<string, GuiOtp> = { gia: guiGia, zalo: guiZalo };

export function chonKenh(ten: string): { ten: string; gui: GuiOtp } {
  if (!CAC_KENH[ten]) throw new Error("Kênh OTP không có: " + ten);
  return { ten, gui: CAC_KENH[ten] };
}
