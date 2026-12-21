// Điểm DUY NHẤT lấy kết nối máy chủ. Chỉ các tệp du_lieu.js được import tệp này (tests/lop.test.js chặn chỗ khác).
let _sb = null;
export const datMayChu = sb => { _sb = sb; };              // kiểm thử gắn máy chủ giả
export const ketNoi = cfg => {
  _sb = globalThis.supabase.createClient(cfg.URL, cfg.KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'xn_phien' } });
  return _sb;
};
export const mayChu = () => _sb;

// Kết nối tạm tới máy chủ giữ mật khẩu nhân viên (QLHC; chế độ thử là chính XN). Không lưu phiên lên máy, không tự làm mới:
// chỉ dùng đúng một lần để lấy phiên đưa cho máy chủ XN đổi, rồi đăng xuất ngay.
let _sbNguon = null;
export const moMayChuNguon = cfg => {
  _sbNguon = globalThis.supabase.createClient(cfg.URL, cfg.KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'xn_phien_nguon' } });
  return _sbNguon;
};
export const mayChuNguon = () => _sbNguon;
// Lỗi máy chủ → ném ra một kiểu Error, để lớp trên xử lý giống nhau.
export const lay = r => {
  if (r && r.error) { const e = new Error(r.error.message || String(r.error)); e.ma = r.error.code; throw e; }
  return r ? r.data : null;
};
// Gọi hàm trong CSDL. Tham số đặt tên p_… đúng như khai báo SQL.
export const goiHam = async (ten, thamSo = {}) => lay(await mayChu().rpc(ten, thamSo));
// Gọi hàm máy chủ (edge function). Hàm trả lỗi dạng { loi: '…' } thì lấy đúng câu đó.
export async function goiDichVu(ten, than) {
  const r = await mayChu().functions.invoke(ten, { body: than });
  if (r.error) {
    let tb = r.error.message;
    try { const j = await r.error.context.json(); if (j && j.loi) tb = j.loi; } catch (_) { /* giữ câu gốc */ }
    throw new Error(tb);
  }
  return r.data;
}
