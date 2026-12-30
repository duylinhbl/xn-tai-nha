// Lấy mã truy cập Zalo OA, tự làm mới khi sắp hết hạn. Tệp thuần (không gọi Deno, không gọi mạng trực tiếp):
// mọi việc đọc ghi CSDL và gọi Zalo đều truyền vào qua "cong", để kiểm thử chạy được không cần mạng.
export type DongMa = { ma_truy_cap: string | null; ma_lam_moi: string | null; het_han_luc: string | null; hat_giong: string | null };
export type KetLamMoi = { access_token?: string; refresh_token?: string; expires_in?: string | number; error?: number | string; error_name?: string };
export type Cong = {
  doc: () => Promise<DongMa | null>;
  giu: (truocLuc: string) => Promise<boolean>;            // giữ khoá làm mới; false nếu lượt khác đang giữ
  ghi: (dong: Partial<DongMa> & { loi_cuoi: string | null }) => Promise<void>;  // ghi và nhả khoá
  nha: (loi: string) => Promise<void>;                    // nhả khoá khi làm mới hỏng
  lamMoi: (maLamMoi: string) => Promise<KetLamMoi>;       // gọi Zalo
  bam: (s: string) => Promise<string>;
  maNapTay: string | null;                                // ZALO_OA_REFRESH_TOKEN
  bayGio: () => number;
  cho: (ms: number) => Promise<void>;
};

export const SOM_PHUT = 30;      // làm mới trước khi hết hạn 30 phút
const KHOA_GIAY = 60;

export async function layMaTruyCap(c: Cong, batBuoc = false): Promise<string | null> {
  const dong = await c.doc();
  const hatMoi = c.maNapTay ? await c.bam(c.maNapTay) : null;
  const napLai = !!hatMoi && hatMoi !== (dong?.hat_giong ?? null);
  const conHan = (d: DongMa | null) =>
    !!d && !!d.ma_truy_cap && !!d.het_han_luc && Date.parse(d.het_han_luc) - c.bayGio() > SOM_PHUT * 60_000;
  if (!batBuoc && !napLai && conHan(dong)) return dong!.ma_truy_cap;

  const maDung = napLai ? c.maNapTay : dong?.ma_lam_moi ?? null;
  if (!maDung) return null;
  if (!(await c.giu(new Date(c.bayGio() - KHOA_GIAY * 1000).toISOString()))) {
    await c.cho(1500);                                     // lượt khác đang làm mới: chờ rồi đọc lại
    const sau = await c.doc();
    return sau && sau.ma_truy_cap && sau.het_han_luc && Date.parse(sau.het_han_luc) > c.bayGio() ? sau.ma_truy_cap : null;
  }
  let kq: KetLamMoi;
  const conSong = () => (dong && dong.ma_truy_cap && dong.het_han_luc && Date.parse(dong.het_han_luc) > c.bayGio() ? dong.ma_truy_cap : null);
  try { kq = await c.lamMoi(maDung); } catch (e) { await c.nha("Không gọi được Zalo: " + String(e)); return conSong(); }
  if (!kq.access_token || !kq.refresh_token) {
    await c.nha(`Zalo từ chối làm mới: ${kq.error ?? ""} ${kq.error_name ?? ""}`.trim());
    return conSong();                                      // mã cũ còn sống thì vẫn dùng tạm
  }
  const giay = Number(kq.expires_in) > 0 ? Number(kq.expires_in) : 25 * 3600;
  await c.ghi({
    ma_truy_cap: kq.access_token, ma_lam_moi: kq.refresh_token,
    het_han_luc: new Date(c.bayGio() + giay * 1000).toISOString(),
    hat_giong: napLai ? hatMoi : dong?.hat_giong ?? null, loi_cuoi: null,
  });
  return kq.access_token;
}

// Lỗi ZNS báo mã truy cập hỏng hoặc hết hạn: làm mới rồi gửi lại một lần.
export const LOI_MA_HONG = new Set([-124, -216, -14002]);
