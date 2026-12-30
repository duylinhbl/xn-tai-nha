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
// Mất mạng, máy chủ chặn hoặc không trả lời: trình duyệt chỉ báo câu kỹ thuật (Failed to fetch…), đổi thành một câu chung.
const LOI_MANG = /failed to fetch|networkerror|load failed|network request failed|failed to send a request|fetch failed/i;
export const cauLoi = m => (LOI_MANG.test(String(m || '')) ? 'Không kết nối được máy chủ' : m);
const loiMoi = (m, ma) => { const e = new Error(cauLoi(m)); if (e.message !== m) e.goc = m; if (ma) e.ma = ma; return e; };
export const lay = r => {
  if (r && r.error) throw loiMoi(r.error.message || String(r.error), r.error.code);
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
    throw loiMoi(tb);
  }
  return r.data;
}
