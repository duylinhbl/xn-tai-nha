// Dùng chung cho các edge function: trả lời JSON, khoá service, tạo phiên đăng nhập không cần mật khẩu.
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";


const DAU_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function traLoi(duLieu: unknown, maTrangThai = 200): Response {
  return new Response(JSON.stringify(duLieu), { status: maTrangThai, headers: { ...DAU_CORS, "Content-Type": "application/json" } });
}
export function traLoi_loi(thongDiep: string, maTrangThai = 400): Response {
  return traLoi({ loi: thongDiep }, maTrangThai);
}

// Bọc handler: CORS, chỉ POST, đọc JSON, bắt lỗi chung.
export function phucVu(xuLy: (than: Record<string, unknown>, req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: DAU_CORS });
    if (req.method !== "POST") return traLoi_loi("Chỉ nhận POST", 405);
    try {
      const than = await req.json().catch(() => ({}));
      return await xuLy(than, req);
    } catch (e) {
      console.error(e);
      return traLoi_loi("Máy chủ gặp lỗi, anh/chị thử lại sau", 500);
    }
  });
}

export function mayChuQuanTri(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
}

// 0912345678 / +84912345678 / 84912345678 → 0912345678. Sai dạng → null.
export function chuanHoaSdt(vao: unknown): string | null {
  const so = String(vao ?? "").replace(/[\s.\-()]/g, "").replace(/^\+?84/, "0");
  return /^0[35789]\d{8}$/.test(so) ? so : null;
}
export const sdtSangDang84 = (sdt: string) => "84" + sdt.slice(1);
export const emailKhach = (sdt: string) => `${sdtSangDang84(sdt)}@khach.xn.local`;

export async function bam(chuoi: string): Promise<string> {
  const so = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chuoi));
  return Array.from(new Uint8Array(so)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Tạo phiên cho một email đã có tài khoản: sinh liên kết magic phía máy chủ rồi đổi lấy phiên. Không gửi thư nào.
export async function taoPhien(quanTri: SupabaseClient, email: string) {
  const { data: lienKet, error: loiLienKet } = await quanTri.auth.admin.generateLink({ type: "magiclink", email });
  if (loiLienKet) throw loiLienKet;
  const anDanh = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
  const { data, error } = await anDanh.auth.verifyOtp({ type: "magiclink", token_hash: lienKet.properties.hashed_token });
  if (error || !data.session) throw error ?? new Error("Không tạo được phiên");
  return { access_token: data.session.access_token, refresh_token: data.session.refresh_token };
}

// Ghi lại phiên vừa mở bằng OTP (0.6.0): chỉ phiên này mới xem được kết quả xét nghiệm của các mã BN gắn SĐT đó.
// session_id lấy từ mã truy cập vừa cấp; làm mới phiên vẫn giữ session_id nên đăng xuất mới mất.
// Ghi không được thì vẫn cho đăng nhập (màn Kết quả sẽ hỏi lại mã), chỉ ghi lỗi ra nhật ký máy chủ.
export async function ghiPhienOtp(quanTri: SupabaseClient, phien: { access_token: string }, sdt: string): Promise<boolean> {
  try {
    await ghiPhienOtpThat(quanTri, phien, sdt);
    return true;
  } catch (e) {
    console.error("ghiPhienOtp", e);
    return false;
  }
}
async function ghiPhienOtpThat(quanTri: SupabaseClient, phien: { access_token: string }, sdt: string) {
  const phan = phien.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const noiDung = JSON.parse(atob(phan + "=".repeat((4 - phan.length % 4) % 4)));
  if (!noiDung.session_id || !noiDung.sub) throw new Error("Mã truy cập không có session_id");
  const { error } = await quanTri.from("otp_phien").insert({ session_id: noiDung.session_id, nguoi: noiDung.sub, so_dien_thoai: sdt });
  if (error) throw error;
}

// Tìm tài khoản khách theo SĐT; chưa có thì tạo (chỉ sau khi OTP đúng).
export async function layHoacTaoTaiKhoanKhach(quanTri: SupabaseClient, sdt: string): Promise<string> {
  const email = emailKhach(sdt);
  const { data: daCo } = await quanTri.from("khach_hang").select("id").eq("so_dien_thoai", sdt).maybeSingle();
  if (daCo) return email;
  const { error } = await quanTri.auth.admin.createUser({ email, email_confirm: true, user_metadata: { so_dien_thoai: sdt } });
  if (error && !/already/i.test(error.message)) throw error;
  return email;
}

export type CauHinh = { cheDoThu: boolean; otpKenh: string; nguonNhanSu: string; nvXacThucUrl: string; nvXacThucKey: string };

// Đọc cấu hình hệ thống (bảng cau_hinh_he_thong): che_do_thu, otp_kenh, nguon_nhan_su, nv_xac_thuc_url, nv_xac_thuc_key.
export async function docCauHinh(quanTri: SupabaseClient): Promise<CauHinh> {
  const { data, error } = await quanTri.from("cau_hinh_he_thong").select("khoa, gia_tri");
  if (error) throw error;
  const bang = Object.fromEntries((data ?? []).map((d) => [d.khoa, d.gia_tri]));
  return {
    cheDoThu: bang.che_do_thu === "1",
    otpKenh: bang.otp_kenh ?? "gia",
    nguonNhanSu: bang.nguon_nhan_su ?? "thu",
    nvXacThucUrl: bang.nv_xac_thuc_url ?? "",
    nvXacThucKey: bang.nv_xac_thuc_key ?? "",
  };
}
