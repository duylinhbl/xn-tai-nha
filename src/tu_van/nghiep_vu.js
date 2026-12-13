// Lớp nghiệp vụ màn Tư vấn: chia yêu cầu chờ gọi / đã gọi.
import * as DL from './du_lieu.js';
export async function moDs() {
  const ds = await DL.ds();
  return { cho: ds.filter(v => !v.goi_luc), daGoi: ds.filter(v => v.goi_luc) };
}
export const daGoi = id => DL.daGoi(id);
