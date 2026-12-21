// Nguồn nhân sự cho đăng nhập nhân viên: nơi giữ mật khẩu (xác thực) và nơi đọc "người này có làm XN không" (dòng nhân sự).
// Đổi nguồn bằng cấu hình, không sửa hàm đăng nhập:
//   cau_hinh_he_thong.nguon_nhan_su = 'thu'  → bảng nguon_nhan_su_thu trong CSDL XN, xác thực bằng auth của chính XN (chỉ chế độ thử)
//   cau_hinh_he_thong.nguon_nhan_su = 'qlhc' → view giao_tiep.nhan_su_xn của QLHC (tài khoản xn_dong_bo), xác thực bằng auth QLHC
// Kết nối CSDL QLHC (QLHC 2.10.0): tài khoản xn_dong_bo, mật khẩu XN_DONG_BO_MK trong /srv/xn/bi-mat-dong-bo.env (chỉ root đọc),
// máy qlhc-db (tên của Postgres QLHC trên mạng docker riêng giao_tiep_xn). Không để trong CSDL hay kho mã.
// NV_QLHC_DB_URL (nếu đặt) thay cho cả chuỗi kết nối.
import postgres from "https://deno.land/x/postgresjs@v3.4.5/mod.js";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import type { CauHinh } from "./may_chu.ts";

// 8 cột của view giao_tiep.nhan_su_xn (QLHC 2.10.0, hàm giao_tiep.tinh_nhan_su_xn), cộng 2 cột nghề nghiệp của QLHC 2.11.0.
// Hai cột nghề có thể không có (QLHC 2.10.0) hoặc trống (người chưa được điền nghề): khi đó là null.
// co_cot_nghe: nguồn có 2 cột nghề hay không (để màn Quản trị biết lọc theo nghề được không).
export type DongNhanSu = {
  nguoi_dung_id: string;
  auth_id: string | null;
  ho_ten: string;
  so_dien_thoai: string | null;
  ten_khoa_phong: string | null;
  dang_lam: boolean;
  vai: string[];
  con_lam_xn: boolean;
  nghe_nghiep_ma: string | null;
  ten_nghe_nghiep: string | null;
  co_cot_nghe: boolean;
};
// Đọc cả dòng (select * / to_jsonb) rồi lấy đúng các trường: view thêm hay thiếu cột cũng không lỗi.
// deno-lint-ignore no-explicit-any
export function chuanHoaDong(d: any): DongNhanSu | null {
  if (!d) return null;
  const coNghe = Object.prototype.hasOwnProperty.call(d, "nghe_nghiep_ma");
  return {
    nguoi_dung_id: String(d.nguoi_dung_id), auth_id: d.auth_id ? String(d.auth_id) : null,
    ho_ten: d.ho_ten, so_dien_thoai: d.so_dien_thoai ?? null, ten_khoa_phong: d.ten_khoa_phong ?? null,
    dang_lam: d.dang_lam === true, vai: Array.isArray(d.vai) ? d.vai : [], con_lam_xn: d.con_lam_xn === true,
    nghe_nghiep_ma: coNghe ? (d.nghe_nghiep_ma || null) : null, ten_nghe_nghiep: coNghe ? (d.ten_nghe_nghiep || null) : null,
    co_cot_nghe: coNghe,
  };
}

export type NguonNhanSu = {
  ten: "thu" | "qlhc";
  // Phiên của máy chủ giữ mật khẩu → auth_id. Phiên sai, hết hạn, đã đăng xuất → null.
  xacThuc(maTruyCap: string): Promise<string | null>;
  timTheoAuthId(authId: string): Promise<DongNhanSu | null>;
  timTheoNguoiDungId(nguoiDungId: string): Promise<DongNhanSu | null>;
  // Cả danh sách (màn Quản trị chọn người để cấp vai trong app)
  dsTatCa(): Promise<DongNhanSu[]>;
};

export class LoiCauHinh extends Error {}

// Hỏi máy chủ auth (GoTrue) phiên này của ai. Cùng cách app QLHC dùng: /auth/v1/user với khoá công khai.
async function hoiAuth(url: string, khoaCongKhai: string, maTruyCap: string): Promise<string | null> {
  const phanHoi = await fetch(url.replace(/\/+$/, "") + "/auth/v1/user", {
    headers: { apikey: khoaCongKhai, Authorization: "Bearer " + maTruyCap },
    signal: AbortSignal.timeout(8000),
  });
  if (phanHoi.status === 401 || phanHoi.status === 403) return null;
  if (!phanHoi.ok) throw new Error(`Máy chủ xác thực trả ${phanHoi.status}`);
  const nguoi = await phanHoi.json().catch(() => null);
  return typeof nguoi?.id === "string" ? nguoi.id : null;
}

function nguonThu(quanTri: SupabaseClient): NguonNhanSu {
  const tim = async (cot: string, giaTri: string) => {
    const { data, error } = await quanTri.from("nguon_nhan_su_thu").select("*").eq(cot, giaTri).maybeSingle();
    if (error) throw error;
    return chuanHoaDong(data);
  };
  const dsTatCa = async () => {
    const { data, error } = await quanTri.from("nguon_nhan_su_thu").select("*").order("ho_ten");
    if (error) throw error;
    return (data ?? []).map(chuanHoaDong) as DongNhanSu[];
  };
  return {
    ten: "thu",
    xacThuc: (ma) => hoiAuth(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, ma),
    timTheoAuthId: (id) => tim("auth_id", id),
    timTheoNguoiDungId: (id) => tim("nguoi_dung_id", id),
    dsTatCa,
  };
}

// Chuỗi kết nối tới CSDL QLHC. Trống khi chưa có mật khẩu.
export function chuoiKetNoiQlhc(): string | null {
  const day = Deno.env.get("NV_QLHC_DB_URL");
  if (day) return day;
  const matKhau = Deno.env.get("XN_DONG_BO_MK");
  if (!matKhau) return null;
  const may = Deno.env.get("NV_QLHC_DB_HOST") || "qlhc-db";
  return `postgres://xn_dong_bo:${encodeURIComponent(matKhau)}@${may}:5432/postgres`;
}

function nguonQlhc(cauHinh: CauHinh): NguonNhanSu {
  // Địa chỉ gọi từ trong máy chủ có thể khác địa chỉ trình duyệt dùng (vd http://qlhc-cong:8000); không đặt thì dùng địa chỉ công khai.
  const url = Deno.env.get("NV_XAC_THUC_URL") || cauHinh.nvXacThucUrl;
  const khoa = cauHinh.nvXacThucKey;
  const dbUrl = chuoiKetNoiQlhc();
  if (!url || !khoa) throw new LoiCauHinh("Chưa cấu hình máy chủ xác thực QLHC (nv_xac_thuc_url, nv_xac_thuc_key)");
  if (!dbUrl) throw new LoiCauHinh("Chưa có mật khẩu xn_dong_bo (XN_DONG_BO_MK trong /srv/xn/bi-mat-dong-bo.env)");
  // Mỗi lượt một kết nối ngắn: xn_dong_bo bị giới hạn 3 kết nối, 10 giây mỗi lệnh.
  const hoi = async <T>(viec: (sql: ReturnType<typeof postgres>) => Promise<T>): Promise<T> => {
    const sql = postgres(dbUrl, { max: 1, idle_timeout: 2, connect_timeout: 5, prepare: false });
    try { return await viec(sql); } finally { await sql.end({ timeout: 2 }); }
  };
  const tim = (cot: "auth_id" | "nguoi_dung_id", giaTri: string) => hoi(async (sql) => {
    const dong = cot === "auth_id"
      ? await sql`select to_jsonb(v) as d from giao_tiep.nhan_su_xn v where v.auth_id = ${giaTri}::uuid`
      : await sql`select to_jsonb(v) as d from giao_tiep.nhan_su_xn v where v.nguoi_dung_id = ${giaTri}::uuid`;
    return chuanHoaDong(dong[0]?.d);
  });
  const dsTatCa = () => hoi(async (sql) =>
    (await sql`select to_jsonb(v) as d from giao_tiep.nhan_su_xn v order by v.ho_ten`).map((r) => chuanHoaDong(r.d)) as DongNhanSu[]);
  return {
    ten: "qlhc",
    xacThuc: (ma) => hoiAuth(url, khoa, ma),
    timTheoAuthId: (id) => tim("auth_id", id),
    timTheoNguoiDungId: (id) => tim("nguoi_dung_id", id),
    dsTatCa,
  };
}

export function chonNguonNhanSu(quanTri: SupabaseClient, cauHinh: CauHinh): NguonNhanSu {
  if (cauHinh.nguonNhanSu === "qlhc") return nguonQlhc(cauHinh);
  if (cauHinh.nguonNhanSu === "thu") {
    if (!cauHinh.cheDoThu) throw new LoiCauHinh("Nguồn nhân sự thử chỉ dùng khi bật chế độ thử");
    return nguonThu(quanTri);
  }
  throw new LoiCauHinh("Nguồn nhân sự không có: " + cauHinh.nguonNhanSu);
}
