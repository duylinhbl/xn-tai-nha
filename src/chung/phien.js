// Người đang dùng app (hồ sơ + vai trò), khung gắn một lần sau khi đăng nhập. Lớp nghiệp vụ đọc qua toi().
let _toi = null;
export const datToi = t => { _toi = t; };
export const toi = () => _toi || { id: null, vai_tro: [], nhan_vien: null, khach_hang: null };
export const coVaiTro = (...vt) => toi().vai_tro.some(v => vt.includes(v));
export const laKhach = () => !toi().nhan_vien;
