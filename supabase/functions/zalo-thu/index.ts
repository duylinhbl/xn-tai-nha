// Gửi thử một mã OTP qua Zalo ZNS tới một số điện thoại, để kiểm khoá Zalo vừa nạp. Không ghi bảng otp_ma, không đăng nhập được bằng mã này.
// Chỉ gọi được bằng khoá service_role (nap-zalo.sh gọi từ trong máy chủ); app và khách không gọi được.
import { phucVu, traLoi, traLoi_loi, mayChuQuanTri, chuanHoaSdt } from "../_chung/may_chu.ts";
import { chonKenh } from "../_chung/otp_kenh.ts";

phucVu(async (than, req) => {
  const khoa = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!khoa || khoa !== Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return traLoi_loi("Không có quyền", 403);
  const sdt = chuanHoaSdt(than.so_dien_thoai);
  if (!sdt) return traLoi_loi("Số điện thoại không hợp lệ");
  const ma = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  const ket = await chonKenh("zalo", mayChuQuanTri()).gui(sdt, ma);
  const { data } = await mayChuQuanTri().from("zalo_ma_truy_cap").select("het_han_luc, loi_cuoi").eq("id", 1).maybeSingle();
  return traLoi({ ...ket, ma_gui_thu: ket.thanh_cong ? ma : null, ma_truy_cap_het_han: data?.het_han_luc ?? null, loi_lam_moi: data?.loi_cuoi ?? null });
});
