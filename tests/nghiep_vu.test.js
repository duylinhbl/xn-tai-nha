// Kiểm lớp nghiệp vụ bằng máy chủ giả (không cần mạng): chuẩn hoá SĐT, kiểm hồ sơ, phiếu đặt lịch, ai bấm được bước nào, ngày giờ, tiền.
import { kiem, ket, nem } from './lib.js';
import { datMayChu } from '../src/chung/may_chu.js';
import { datToi } from '../src/chung/phien.js';
import * as NG from '../src/chung/ngay.js';
import * as KHUNG from '../src/khung/nghiep_vu.js';
import * as KHACH from '../src/khach/nghiep_vu.js';
import * as LICH from '../src/lich_dat/nghiep_vu.js';
import * as BC from '../src/bao_cao/nghiep_vu.js';
import * as QT from '../src/quan_tri/nghiep_vu.js';
import { VAI_XEM_BAO_CAO } from '../src/chung/nhan.js';
import { readFileSync, readdirSync } from 'node:fs';

// Máy chủ giả: ghi lại lời gọi rpc
const goi = [];
datMayChu({ rpc: async (ten, ts) => { goi.push([ten, ts]); return { data: ten === 'lich_dat_ds' ? [] : {}, error: null }; } });

console.log('Ngày, tiền');
kiem(NG.docNgayVN('15/03/1985') === '1985-03-15', 'đọc ngày 15/03/1985');
kiem(NG.docNgayVN('5-3-1985') === '1985-03-05', 'đọc ngày 5-3-1985');
kiem(NG.docNgayVN('31/02/1985') === null, 'ngày 31/02 sai');
kiem(NG.ngayVN('2026-12-13') === '13/12/2026', 'ghi ngày VN');
kiem(NG.dauThang('2026-01-20', -1) === '2025-12-01', 'lùi tháng qua năm');
kiem(NG.tuoi('1985-12-14', '2026-12-13') === 40 && NG.tuoi('1985-12-13', '2026-12-13') === 41, 'tính tuổi đúng ngày sinh nhật');
kiem(NG.tien(102804).replace(/\s/g, ' ') === '102.804 đ', 'ghi tiền 102.804 đ');
kiem(NG.homNay(new Date('2026-12-13T18:00:00Z')) === '2026-12-14', 'hôm nay theo giờ VN (UTC+7)');

console.log('Số điện thoại');
kiem(KHUNG.chuanSdt('0912 000 111') === '0912000111', 'bỏ khoảng trắng');
kiem(KHUNG.chuanSdt('+84912000111') === '0912000111', '+84 → 0');
kiem(KHUNG.chuanSdt('84912000111') === '0912000111', '84 → 0');
kiem(KHUNG.chuanSdt('0212000111') === null, 'đầu số 02 không phải di động');
kiem(KHUNG.chuanSdt('091200011') === null, 'thiếu số');

console.log('Hồ sơ khách');
const hs = { ho_ten: ' Nguyễn  Thị Thử ', ngay_sinh: '15/03/1985', gioi_tinh: 'nu', so_cccd: '079 185 000 001', dia_chi: 'Dầu Tiếng, Bình Dương', dong_y: ['1'] };
const r = KHACH.kiemHoSo(hs, 1);
kiem(r.ho_ten === 'Nguyễn Thị Thử' && r.ngay_sinh === '1985-03-15' && r.so_cccd === '079185000001', 'chuẩn hoá họ tên, ngày sinh, CCCD');
kiem(/12 chữ số/.test(await nem(() => KHACH.kiemHoSo({ ...hs, so_cccd: '123' }, 1))), 'CCCD thiếu số bị chặn');
kiem(/đồng ý/.test(await nem(() => KHACH.kiemHoSo({ ...hs, dong_y: [] }, 1))), 'chưa đồng ý điều khoản bị chặn');
kiem(/Ngày sinh/.test(await nem(() => KHACH.kiemHoSo({ ...hs, ngay_sinh: '1985' }, 1))), 'ngày sinh sai dạng bị chặn');

console.log('Phiếu đặt lịch');
const dm = { cau_hoi: [
  { id: 1, thu_tu: 1, kieu: 'co_khong', la_bat_buoc: true }, { id: 3, thu_tu: 3, kieu: 'chon_nhieu', la_bat_buoc: true },
  { id: 5, thu_tu: 5, kieu: 'chon_mot', la_bat_buoc: true }, { id: 6, thu_tu: 6, kieu: 'nhap_chu', la_bat_buoc: false }] };
const phieu = { dia_chi_lay_mau: 'Khu phố 1, Dầu Tiếng', ngay_hen: NG.congNgay(NG.homNay(), 1), buoi_hen: 'sang', ch_1: 'khong', ch_3: ['Không có'], ch_5: 'Khác', ch_6: '', dich_vu: ['1', '6'] };
const l = KHACH.kiemDatLich(phieu, dm);
kiem(l.tra_loi.length === 3 && l.tra_loi[0].tra_loi === 'khong', 'gom câu trả lời, bỏ câu không bắt buộc để trống');
kiem(JSON.stringify(l.dich_vu_ids) === '[1,6]', 'dịch vụ chuyển sang số');
kiem(/câu 1/.test(await nem(() => KHACH.kiemDatLich({ ...phieu, ch_1: undefined }, dm))), 'thiếu câu bắt buộc bị chặn');
kiem(/Không có/.test(await nem(() => KHACH.kiemDatLich({ ...phieu, ch_3: ['Không có', 'Bệnh gan'] }, dm))), '"Không có" đi kèm lựa chọn khác bị chặn');
kiem(/ngày hẹn/i.test(await nem(() => KHACH.kiemDatLich({ ...phieu, ngay_hen: NG.congNgay(NG.homNay(), -1) }, dm))), 'ngày hẹn đã qua bị chặn');
kiem(KHACH.tamTinh([1, 6], [{ id: 1, don_gia: 55000 }, { id: 6, don_gia: 30670 }, { id: 9, don_gia: 1 }]) === 85670, 'tạm tính 85.670');

console.log('Ai bấm được bước nào');
const ct = (tt, them = {}) => ({ trang_thai: tt, la_cua_toi: false, la_viec_toi: false, dich_vu: [], tu_van: [], ...them });
const NVien = vt => ({ nhan_vien: { ho_ten: 'x' }, vai_tro: vt });
kiem(LICH.buocDuocLam(ct('cho_goi'), NVien(['cham_soc'])).join() === 'xac_nhan,huy', 'chăm sóc: xác nhận + hủy lịch chờ gọi');
kiem(LICH.buocDuocLam(ct('cho_goi'), NVien(['lay_mau'])).length === 0, 'người lấy mẫu không làm gì được lịch chờ gọi');
kiem(LICH.buocDuocLam(ct('da_xac_nhan'), NVien(['to_truong'])).includes('phan_viec'), 'tổ trưởng phân việc');
kiem(LICH.buocDuocLam(ct('da_phan_viec', { la_viec_toi: true }), NVien(['lay_mau'])).join() === 'nhan_viec', 'người được giao: nhận việc');
kiem(LICH.buocDuocLam(ct('da_phan_viec'), NVien(['lay_mau'])).length === 0, 'người lấy mẫu khác: không nhận được');
const daChot = { dich_vu: [{ giai_doan: 'chot', don_gia: 1 }] };
kiem(LICH.buocDuocLam(ct('da_nhan_viec', { la_viec_toi: true }), NVien(['lay_mau'])).join() === 'chot_dv', 'chưa chốt: chỉ có nút chốt');
kiem(LICH.buocDuocLam(ct('da_nhan_viec', { la_viec_toi: true, ...daChot }), NVien(['lay_mau'])).join() === 'chot_dv,ky_tren_may_nv', 'đã chốt: thêm nút khách ký');
kiem(LICH.buocDuocLam(ct('da_nhan_viec', { la_cua_toi: true, ...daChot }), { vai_tro: [] }).join() === 'khach_xac_nhan,huy', 'khách: xác nhận dịch vụ + hủy');
kiem(LICH.buocDuocLam(ct('da_chot_dv', { la_viec_toi: true }), NVien(['lay_mau'])).join() === 'thu_tien', 'đã chốt → thu tiền (chưa lấy mẫu được)');
kiem(!LICH.buocDuocLam(ct('da_chot_dv', { la_viec_toi: true }), NVien(['lay_mau'])).includes('lay_mau'), 'chưa thu tiền thì không có nút lấy mẫu');
kiem(LICH.buocDuocLam(ct('da_chot_dv'), NVien(['to_truong'])).includes('mo_khoa_dv'), 'tổ trưởng mở khoá dịch vụ');
kiem(LICH.buocDuocLam(ct('da_thu_tien', { la_viec_toi: true }), NVien(['lay_mau'])).join() === 'lay_mau', 'đã thu tiền → lấy mẫu, không hủy được nữa');
kiem(LICH.buocDuocLam(ct('da_giao_mau'), NVien(['nhan_mau'])).join() === 'nhan_mau', 'lab nhận mẫu');
kiem(LICH.buocDuocLam(ct('da_lay_mau', { la_cua_toi: true }), { vai_tro: [] }).join() === 'tu_van', 'khách nhờ tư vấn sau khi lấy mẫu');
kiem(LICH.buocDuocLam(ct('da_lay_mau', { la_cua_toi: true, tu_van: [{ goi_luc: null }] }), { vai_tro: [] }).length === 0, 'đang chờ bác sĩ gọi thì không nhờ thêm');
kiem(LICH.buocDuocLam(ct('da_nhan_mau', { la_cua_toi: true, tu_van: [{ goi_luc: 'x', phan_hoi: null }] }), { vai_tro: [] }).join() === 'tu_van,phan_hoi', 'đã gọi chưa đánh giá: có nút đánh giá');
kiem(LICH.tienDo(ct('da_thu_tien')).xong === 6 && LICH.tienDo(ct('huy')).huy, 'tiến độ');

console.log('Gửi máy chủ đúng tên hàm, đúng tham số');
goi.length = 0;
await LICH.chotDichVu('L1', ['3', '4']);
kiem(goi[0][0] === 'lich_dat_chot_dv' && JSON.stringify(goi[0][1]) === '{"p_lich_dat_id":"L1","p_dich_vu_ids":[3,4]}', 'chốt dịch vụ: lich_dat_chot_dv(p_lich_dat_id, p_dich_vu_ids số)');
kiem(/lý do/i.test(await nem(() => LICH.huy('L1', ' '))), 'hủy không lý do bị chặn trước khi gửi');
kiem(/mã bệnh nhân/i.test(await nem(() => LICH.nhanMau('L1', ''))), 'nhận mẫu thiếu mã BN bị chặn');
await LICH.nhanMau('L1', ' bn123 ');
kiem(goi.at(-1)[1].p_ma_bn_his === 'BN123', 'mã BN viết hoa, bỏ khoảng trắng');
datToi({ id: 'K1', vai_tro: [], nhan_vien: null, khach_hang: null });
kiem(KHUNG.dsThe()[0].ma === 'ho_so' && KHUNG.dsThe().length === 1, 'khách chưa có hồ sơ: chỉ thấy Hồ sơ');
datToi({ id: 'N1', vai_tro: ['to_truong', 'lay_mau'], nhan_vien: { ho_ten: 'Tâm' } });
kiem(KHUNG.dsThe().map(t => t.ma).join() === 'viec,bao_cao,thong_bao', 'tổ trưởng: Việc, Báo cáo, Thông báo');
kiem(LICH.dsLoai().map(x => x.loai).join() === 'phan_viec,viec_toi,tat_ca', 'tổ trưởng kiêm lấy mẫu thấy 3 danh sách');

console.log('Báo cáo, quản trị');
const t = BC.tongTheoVai([{ vai: 'thuc_hien', so_tien: 11994 }, { vai: 'bac_si', so_tien: 5140 }, { vai: 'thuc_hien', so_tien: 6 }]);
kiem(t.thuc_hien === 12000 && t.bac_si === 5140 && t.benh_vien === 0, 'cộng theo vai');
datToi({ id: 'N2', vai_tro: ['ke_toan'], nhan_vien: { ho_ten: 'Trang' } });
kiem(BC.khoaDuoc({ da_khoa: false }, BC.doiThang(BC.thangMacDinh(), -1)) && !BC.khoaDuoc({ da_khoa: false }, BC.thangMacDinh()), 'kế toán chỉ khoá được tháng đã qua');
kiem(QT.kiemDichVu({ ten: 'Glucose', ma_his: 'glu', don_gia: '30.670', nhom: 'thuong_quy', hoat_dong: ['1'] }).don_gia === 30670, 'đơn giá có dấu chấm đọc đúng');
kiem(/Đơn giá/.test(await nem(() => QT.kiemDichVu({ ten: 'Thử', ma_his: 'X', don_gia: '-5', nhom: 'thuong_quy' }))), 'đơn giá âm bị chặn');

console.log('Thẻ Báo cáo khớp phân quyền CSDL (0.3.1)');
// Lấy danh sách vai trong bản mới nhất của hàm bao_cao_mo trên các tệp SQL
const thuMucSql = new URL('../supabase/sql/', import.meta.url);
const vaiCsdl = readdirSync(thuMucSql).filter(f => f.endsWith('.sql')).sort()
  .map(f => readFileSync(new URL(f, thuMucSql), 'utf8'))
  .map(sql => (sql.match(/function bao_cao_mo[\s\S]*?co_vai_tro\(array\[([^\]]+)\]\)/) || [])[1]).filter(Boolean).pop();
const dsVaiCsdl = (vaiCsdl || '').match(/'([a-z_]+)'/g).map(x => x.slice(1, -1)).sort();
kiem(dsVaiCsdl.join() === [...VAI_XEM_BAO_CAO].sort().join(), 'VAI_XEM_BAO_CAO trùng danh sách vai trong bao_cao_mo: ' + dsVaiCsdl.join());
for (const v of ['cham_soc', 'to_truong', 'lay_mau', 'nhan_mau', 'bac_si', 'ke_toan', 'quan_tri']) {
  datToi({ id: 'V-' + v, vai_tro: [v], nhan_vien: { ho_ten: 'Thử' } });
  const coThe = KHUNG.dsThe().some(t => t.ma === 'bao_cao');
  kiem(coThe === VAI_XEM_BAO_CAO.includes(v), `vai ${v}: ${coThe ? 'có' : 'không có'} thẻ Báo cáo`);
}
datToi({ id: 'V-ks', vai_tro: ['cham_soc', 'nhan_mau'], nhan_vien: { ho_ten: 'Thử' } });
kiem(KHUNG.dsThe().map(t => t.ma).join() === 'viec,thong_bao', 'chăm sóc kiêm nhận mẫu: Việc, Thông báo');

console.log('Độ tương phản đầu trang (0.3.1)');
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
const sang = h => { const c = h.replace('#', '').match(/../g).map(x => parseInt(x, 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const tuongPhan = (a, b) => { const [l1, l2] = [sang(a), sang(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
for (const [chon, ten] of [['header .thoat{', 'nút Đăng xuất'], ['header .hdr-top>small{', 'số phiên bản']]) {
  const quy = (css.split(chon)[1] || '').split('}')[0];
  const mau = (quy.match(/(?:^|;)color:(#[0-9A-Fa-f]{6})/) || [])[1], nen = (quy.match(/background:(#[0-9A-Fa-f]{6})/) || [])[1];
  kiem(mau && nen && tuongPhan(mau, nen) >= 4.5, `${ten}: có nền đặc riêng, tương phản ${mau && nen ? tuongPhan(mau, nen).toFixed(1) : '?'}:1 (cần ≥ 4.5) để không chìm vào hình trang trí`);
}
ket('Kiểm nghiệp vụ');
