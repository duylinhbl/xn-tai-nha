// Lớp nghiệp vụ màn Thu tiền: chia khoản chờ / đã xác nhận, cộng tổng.
import * as DL from './du_lieu.js';
export async function moDs() {
  const ds = await DL.ds();
  const cho = ds.filter(t => t.trang_thai === 'cho_xac_nhan'), xong = ds.filter(t => t.trang_thai !== 'cho_xac_nhan');
  return { cho, xong, tongCho: cho.reduce((s, t) => s + Number(t.so_tien), 0) };
}
export const xacNhan = id => DL.xacNhan(id);
