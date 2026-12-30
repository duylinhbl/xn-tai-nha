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
import * as TV from '../src/tu_van/nghiep_vu.js';
import * as KQ from '../src/ket_qua/nghiep_vu.js';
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
console.log('Ô ngày sinh: gõ 8 số liền (0.5.0)');
kiem(['1', '15', '150', '1503', '15031', '150319', '15031985', '150319851'].map(NG.dinhDangKhiGo).join('|') === '1|15|15/0|15/03|15/03/1|15/03/19|15/03/1985|15/03/1985', 'gõ số là tự chèn dấu /, tối đa 8 số');
kiem(NG.dinhDangKhiGo('15/0') === '15/0' && NG.dinhDangKhiGo('15/03/198') === '15/03/198', 'xoá lùi không vướng dấu /');
kiem(NG.dinhDangKhiGo('5-3-1985') === '5/3/1985' && NG.dinhDangKhiGo('5.3.1985') === '5/3/1985', 'tự gõ dấu - . thì đổi thành /');
kiem(NG.docNgayVN('15031985') === '1985-03-15' && NG.docNgayVN('15/03/1985') === '1985-03-15' && NG.docNgayVN('5/3/1985') === '1985-03-05', 'đọc được 8 số liền và có dấu');
kiem(NG.loiNgaySinh('15/03/1985', '2026-12-21') === '' && NG.loiNgaySinh('29/02/2024', '2026-12-21') === '', 'ngày đúng không báo lỗi (cả 29/02 năm nhuận)');
kiem(NG.loiNgaySinh('') === 'Chưa nhập ngày sinh' && /không hợp lệ/.test(NG.loiNgaySinh('15/03/19')), 'trống, thiếu số: báo lỗi ngắn');
kiem(['15/13/1985', '31/02/1985', '29/02/2023'].every(s => NG.loiNgaySinh(s) === 'Ngày sinh không hợp lệ'), 'tháng 13, 31/02, 29/02 năm thường: không hợp lệ');
kiem(/không hợp lệ/.test(NG.loiNgaySinh('01/01/2030', '2026-12-21')) && /không hợp lệ/.test(NG.loiNgaySinh('01/01/1850', '2026-12-21')), 'năm sinh tương lai hoặc quá xa bị chặn');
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
kiem(KHACH.kiemHoSo({ ...hs, ngay_sinh: '15031985' }, 1).ngay_sinh === '1985-03-15' && /không hợp lệ/.test(await nem(() => KHACH.kiemHoSo({ ...hs, ngay_sinh: '31021985' }, 1))), 'hồ sơ: gõ 8 số liền được, 31/02 bị chặn');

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
kiem(KHACH.tamTinh([1, 6], [{ id: 1, don_gia: 55000, gia: 66000 }, { id: 6, don_gia: 30670, gia: 37000 }, { id: 9, gia: 1000 }]) === 103000, 'tạm tính theo giá khách 103.000');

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
kiem(LICH.buocDuocLam(ct('da_lay_mau', { la_cua_toi: true }), { vai_tro: [] }).length === 0, 'lấy mẫu xong mà chưa có kết quả: chưa nhờ tư vấn được');
kiem(LICH.buocDuocLam(ct('da_nhan_mau', { la_cua_toi: true, co_ket_qua: true }), { vai_tro: [] }).join() === 'tu_van', 'có kết quả: khách nhờ tư vấn được');
kiem(LICH.buocDuocLam(ct('da_nhan_mau', { la_cua_toi: true, co_ket_qua: true, tu_van: [{ trang_thai: 'cho_goi' }] }), { vai_tro: [] }).length === 0, 'đang chờ bác sĩ gọi thì không nhờ thêm');
kiem(LICH.buocDuocLam(ct('da_nhan_mau', { la_cua_toi: true, co_ket_qua: true, tu_van: [{ trang_thai: 'da_tu_van', phan_hoi: null, han_phan_hoi: '2999-01-01T00:00:00Z' }] }), { vai_tro: [] }).join() === 'tu_van,phan_hoi', 'đã tư vấn chưa đánh giá: có nút đánh giá');
kiem(!LICH.buocDuocLam(ct('da_nhan_mau', { la_cua_toi: true, co_ket_qua: true, tu_van: [{ trang_thai: 'da_tu_van', phan_hoi: null, han_phan_hoi: '2000-01-01T00:00:00Z' }] }), { vai_tro: [] }).includes('phan_hoi'), 'quá 24 giờ: hết nút đánh giá');
kiem(LICH.buocDuocLam(ct('da_nhan_mau', { la_cua_toi: true, co_ket_qua: true, tu_van: [{ trang_thai: 'khong_lien_lac' }] }), { vai_tro: [] }).join() === 'tu_van', 'bác sĩ gọi không được: khách nhờ lại được');
kiem(LICH.buocDuocLam(ct('da_nhan_mau', { la_cua_toi: true, co_ket_qua: true, tu_van: [{ trang_thai: 'da_tu_van', phan_hoi: 'hai_long' }, { trang_thai: 'cho_thanh_toan' }] }), { vai_tro: [] }).join() === 'huy_goi_them', 'chờ trả tiền gọi thêm: chỉ có nút hủy gọi thêm');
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
kiem(KHUNG.dsThe().map(t => t.ma).join() === 'ket_qua,thong_bao,ho_so', 'khách chưa có hồ sơ: Kết quả, Thông báo, Hồ sơ (0.6.2)');
datToi({ id: 'K2', vai_tro: [], nhan_vien: null, khach_hang: { ho_ten: 'A' } });
kiem(KHUNG.dsThe().map(t => t.ma).join() === 'lich_cua_toi,dat_lich,ket_qua,thong_bao,ho_so', 'khách có hồ sơ: thêm thẻ Kết quả');
datToi({ id: 'N1', vai_tro: ['to_truong', 'lay_mau'], nhan_vien: { ho_ten: 'Tâm' } });
kiem(KHUNG.dsThe().map(t => t.ma).join() === 'viec,bao_cao,thong_bao', 'tổ trưởng: Việc, Báo cáo, Thông báo');
kiem(LICH.dsLoai().map(x => x.loai).join() === 'phan_viec,viec_toi,tat_ca', 'tổ trưởng kiêm lấy mẫu thấy 3 danh sách');

console.log('Báo cáo, quản trị');
const t = BC.tongTheoVai([{ vai: 'thuc_hien', so_tien: 11994 }, { vai: 'bac_si', so_tien: 5140 }, { vai: 'thuc_hien', so_tien: 6 }]);
kiem(t.thuc_hien === 12000 && t.bac_si === 5140 && t.benh_vien === 0, 'cộng theo vai');
datToi({ id: 'N2', vai_tro: ['ke_toan'], nhan_vien: { ho_ten: 'Trang' } });
kiem(BC.khoaDuoc({ da_khoa: false }, BC.doiThang(BC.thangMacDinh(), -1)) && !BC.khoaDuoc({ da_khoa: false }, BC.thangMacDinh()), 'kế toán chỉ khoá được tháng đã qua');
kiem(QT.kiemDichVu({ ten: 'Glucose', ma_his: 'glu', don_gia: '30.670', nhom: 'thuong_quy', hoat_dong: ['1'] }).don_gia === 30670, 'đơn giá có dấu chấm đọc đúng');
kiem(/Giá DV/.test(await nem(() => QT.kiemDichVu({ ten: 'Thử', ma_his: 'X', don_gia: '-5', nhom: 'thuong_quy' }))), 'đơn giá âm bị chặn');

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

console.log('Bác sĩ gọi lại tư vấn (0.5.0)');
kiem(TV.thoiGianCho('2026-12-19T10:00:00Z', new Date('2026-12-19T10:35:00Z')) === '35 phút' && TV.thoiGianCho('2026-12-19T10:00:00Z', new Date('2026-12-19T12:10:00Z')) === '2 giờ 10 phút', 'thời gian chờ ghi dễ đọc');
kiem(/kết quả/.test(await nem(() => TV.kiemLanGoi({}))), 'chưa chọn kết quả cuộc gọi bị chặn');
kiem(/ghi chú/.test(await nem(() => TV.kiemLanGoi({ ket_qua: 'da_tu_van', ghi_chu: ' ' }))), 'đã tư vấn phải có ghi chú');
kiem(TV.kiemLanGoi({ ket_qua: 'khong_lien_lac', ghi_chu: '' }).ketQua === 'khong_lien_lac', 'không liên lạc được: ghi chú không bắt buộc');
const goiTv = [];
datMayChu({ rpc: async (ten, ts) => { goiTv.push([ten, ts]); return { data: ten === 'tu_van_ds' ? [
  { id: 'a', trang_thai: 'cho_goi', la_cua_toi: true, la_ca_chung: false }, { id: 'b', trang_thai: 'cho_goi', la_cua_toi: false, la_ca_chung: true },
  { id: 'c', trang_thai: 'da_tu_van', la_cua_toi: true, la_ca_chung: false }, { id: 'd', trang_thai: 'khong_lien_lac', la_cua_toi: true, la_ca_chung: false }]
  : ten === 'gio_hanh_chinh' ? { trong_gio: false, mo_ta: 'Thứ 2 đến thứ 6' } : {}, error: null }; } });
const chia = await TV.moDs();
kiem(chia.cuaToi.map(v => v.id).join() === 'a' && chia.caChung.map(v => v.id).join() === 'b' && chia.daXong.map(v => v.id).join() === 'c,d' && chia.gio.trong_gio === false, 'chia ca của tôi / ca chung / đã xong, kèm giờ hành chính');
kiem(TV.lanGoiTiep({ so_lan_goi_toi_da: 3, lan_goi: [{ ket_qua: 'khong_lien_lac' }, { ket_qua: 'khong_lien_lac' }] }).thu === 3 && TV.lanGoiTiep({ so_lan_goi_toi_da: 3, lan_goi: [{ ket_qua: 'khong_lien_lac' }, { ket_qua: 'khong_lien_lac' }] }).laLanCuoi
  && !TV.lanGoiTiep({ so_lan_goi_toi_da: 3, lan_goi: [] }).laLanCuoi, 'đếm lần gọi, báo lần cuối trước khi đóng ca');
await TV.ghiLanGoi('a', { ket_qua: 'da_tu_van', ghi_chu: ' Giải thích đường huyết ' });
kiem(JSON.stringify(goiTv.at(-1)) === JSON.stringify(['tu_van_ghi_lan_goi', { p_tu_van_id: 'a', p_ket_qua: 'da_tu_van', p_ghi_chu: 'Giải thích đường huyết' }]), 'ghi lần gọi: đúng hàm, đúng tham số');
await LICH.nhoTuVan('L1', { bs: LICH.BAC_SI_NAO_CUNG_DUOC, hinh_thuc: 'goi', cau_hoi: '  ' });
kiem(goiTv.at(-1)[0] === 'tu_van_yeu_cau' && goiTv.at(-1)[1].p_bac_si === null && goiTv.at(-1)[1].p_cau_hoi === null && goiTv.at(-1)[1].p_hinh_thuc === 'goi', 'khách chọn "bác sĩ nào cũng được": gửi bác sĩ trống, câu hỏi trống');
await LICH.nhoTuVan('L1', { bs: 'BS1', hinh_thuc: 'video', cau_hoi: ' Đường huyết cao? ' }, true);
kiem(goiTv.at(-1)[1].p_bac_si === 'BS1' && goiTv.at(-1)[1].p_dong_y_tra_them === true && goiTv.at(-1)[1].p_hinh_thuc === 'video' && goiTv.at(-1)[1].p_cau_hoi === 'Đường huyết cao?', 'khách chọn bác sĩ, hình thức, câu hỏi: gửi đúng');
kiem(/liên hệ/.test(await nem(() => LICH.kiemNhoTuVan({ hinh_thuc: 'zalo' }))) && /tối đa/.test(await nem(() => LICH.kiemNhoTuVan({ hinh_thuc: 'goi', cau_hoi: 'x'.repeat(1001) }))), 'hình thức lạ, câu hỏi quá dài bị chặn');
kiem(LICH.trangThaiTuVan({ trang_thai: 'cho_goi' }) === 'Chờ bác sĩ gọi' && LICH.trangThaiTuVan({ trang_thai: 'khong_lien_lac' }) === 'Không liên lạc được', 'trạng thái tư vấn cho khách');
kiem(LICH.chuyenTuVanDuoc({ trang_thai: 'cho_goi' }, { vai_tro: ['to_truong'] }) && !LICH.chuyenTuVanDuoc({ trang_thai: 'cho_goi' }, { vai_tro: ['bac_si'] })
  && !LICH.chuyenTuVanDuoc({ trang_thai: 'da_tu_van' }, { vai_tro: ['to_truong'] }) && !LICH.chuyenTuVanDuoc({ trang_thai: 'cho_thanh_toan' }, { vai_tro: ['to_truong'] }), 'chỉ tổ trưởng chuyển được ca đang chờ bác sĩ');
kiem(LICH.khoanGoiThemCho({ thanh_toan: [{ la_goi_them_bac_si: false, trang_thai: 'cho_xac_nhan' }, { id: 'g', la_goi_them_bac_si: true, trang_thai: 'cho_xac_nhan' }] }).id === 'g', 'tìm khoản gọi thêm đang chờ chuyển khoản');

console.log('Quản trị cấp vai trong app (0.5.0)');
const nsGia = [
  { nguoi_dung_id: '1', ho_ten: 'Nguyễn Văn Đức', so_dien_thoai: '0911000001', dang_lam: true, co_tai_khoan_qlhc: true, vai_qlhc: [], vai_xn: ['bac_si'] },
  { nguoi_dung_id: '2', ho_ten: 'Lê Thị Chưa', so_dien_thoai: '0911000007', dang_lam: true, co_tai_khoan_qlhc: true, vai_qlhc: [], vai_xn: [] },
  { nguoi_dung_id: '3', ho_ten: 'Hồ Văn Nghỉ', so_dien_thoai: '0911000006', dang_lam: false, co_tai_khoan_qlhc: true, vai_qlhc: ['xn_lay_mau'], vai_xn: [] }];
kiem(QT.locNhanSu(nsGia, 'duc').map(n => n.nguoi_dung_id).join() === '1', 'tìm tên gõ không dấu ("duc" ra Đức)');
kiem(QT.locNhanSu(nsGia, '000007').map(n => n.nguoi_dung_id).join() === '2', 'tìm theo số điện thoại');
kiem(QT.locNhanSu(nsGia, '', 'co_vai').map(n => n.nguoi_dung_id).join() === '1,3', 'lọc người đang có vai');
kiem(/nghỉ/.test(QT.canhBaoNhanSu(nsGia[2])) && QT.canhBaoNhanSu(nsGia[1]) === 'Chưa có vai nào' && QT.canhBaoNhanSu(nsGia[0]) === '', 'cảnh báo người chưa vào được app');
kiem(QT.tenVaiQlhc('xn_tu_van') === 'Chăm sóc khách hàng', 'quyền QLHC xn_tu_van hiện là Chăm sóc khách hàng');
console.log('Nghề nghiệp từ QLHC 2.11.0 (0.5.0)');
const nsNghe = [
  { nguoi_dung_id: 'a', ho_ten: 'BS An', nghe_nghiep_ma: 'bac_si', ten_nghe_nghiep: 'Bác sĩ', vai_qlhc: [], vai_xn: [] },
  { nguoi_dung_id: 'b', ho_ten: 'ĐD Bình', nghe_nghiep_ma: 'dieu_duong', ten_nghe_nghiep: 'Điều dưỡng', vai_qlhc: [], vai_xn: [] },
  { nguoi_dung_id: 'c', ho_ten: 'Chưa Điền', nghe_nghiep_ma: null, ten_nghe_nghiep: null, vai_qlhc: [], vai_xn: [] }];
kiem(QT.locNhanSu(nsNghe, '', 'bac_si', true).map(n => n.nguoi_dung_id).join() === 'a', 'cấp vai Bác sĩ: mặc định chỉ hiện người có nghề bác sĩ');
kiem(QT.locNhanSu(nsNghe, '', 'tat_ca', true).length === 3, 'bỏ lọc nghề: hiện tất cả, kể cả người chưa điền nghề');
kiem(QT.locNhanSu(nsNghe, '', 'bac_si', false).length === 3, 'QLHC 2.10.0 chưa có cột nghề: không lọc, hiện tất cả');
kiem(QT.locNhanSu(nsGia, 'duc', 'bac_si', false).map(n => n.nguoi_dung_id).join() === '1', 'dữ liệu không có trường nghề (QLHC 2.10.0) vẫn tìm được');
kiem(QT.soChuaCoNghe(nsNghe) === 1 && QT.tenNghe(nsNghe[1]) === 'Điều dưỡng' && QT.tenNghe(nsGia[0]) === '', 'đếm người chưa điền nghề, tên nghề trống khi không có');
kiem(QT.nhacNgheBacSi(nsNghe[1]) === 'Nghề: Điều dưỡng' && QT.nhacNgheBacSi(nsNghe[0]) === '' && QT.nhacNgheBacSi(nsNghe[2]) === '' && QT.nhacNgheBacSi(nsGia[0]) === '', 'nhắc khi cấp Bác sĩ cho người khác nghề, không nhắc khi chưa có nghề');
kiem(/Vai không hợp lệ/.test(await nem(() => QT.kiemVaiNoiBo(['bac_si', 'to_truong']))), 'không cấp được vai của QLHC trong app');
kiem(QT.kiemVaiNoiBo(['quan_tri', 'bac_si', 'bac_si']).join() === 'bac_si,quan_tri', 'vai cấp trong app: bỏ trùng, sắp xếp');
kiem(/Bác sĩ tư vấn: cấp 19\/12\/2026 \(QT\), bỏ 20\/12\/2026 \(QT2\)/.test(QT.dongLichSu({ vai_tro: 'bac_si', cap_luc: '2026-12-19T03:00:00Z', nguoi_cap: 'QT', ket_thuc_luc: '2026-12-20T03:00:00Z', nguoi_ket_thuc: 'QT2' })), 'dòng lịch sử cấp/bỏ vai');

console.log('Đăng nhập nhân viên bằng tài khoản QLHC (0.5.0)');
// SĐT → email phải giống hệt app QLHC (emailTu = bỏ ký tự không phải số + '@bv.local'), nếu không sẽ không khớp tài khoản.
kiem(KHUNG.emailNhanVien('0912 345 678') === '0912345678@bv.local', 'SĐT có khoảng trắng → 0912345678@bv.local');
kiem(KHUNG.emailNhanVien('0912.345.678') === '0912345678@bv.local' && KHUNG.emailNhanVien('+84912345678') === '0912345678@bv.local', 'dấu chấm, +84 → cùng một tài khoản');
kiem(/10 chữ số/.test(await nem(() => KHUNG.emailNhanVien('12345'))), 'SĐT thiếu số bị chặn trước khi gửi');
// Máy chủ giả: kết nối chính (XN) và kết nối tạm tới máy chủ giữ mật khẩu (phân biệt bằng storageKey)
const dem = { dangNhap: [], doiPhien: [], datPhien: [], xuatNguon: [], xuatChinh: 0, toiMo: 0, kiemLai: 0 };
let cauHinhGia = [{ khoa: 'che_do_thu', gia_tri: '1' }, { khoa: 'nv_xac_thuc_url', gia_tri: '' }, { khoa: 'nv_xac_thuc_key', gia_tri: '' }];
let traDoiPhien = null, traKiemLai = null, toiGia = null, loiMang = false, taoNguon = [];
const loiHam = loi => ({ data: null, error: { message: 'Edge Function returned a non-2xx status code', context: { json: async () => ({ loi }) } } });
globalThis.supabase = { createClient: (url, key, tuyChon) => {
  if (tuyChon.auth.storageKey === 'xn_phien_nguon') {
    taoNguon.push({ url, key, luu: tuyChon.auth.persistSession, lamMoi: tuyChon.auth.autoRefreshToken });
    return { auth: {
      signInWithPassword: async ({ email, password }) => {
        if (loiMang) throw new TypeError('Failed to fetch');
        dem.dangNhap.push(email);
        return password === 'dung' ? { data: { session: { access_token: 'a.b.c' } }, error: null }
          : { data: null, error: { message: 'Invalid login credentials', code: 'invalid_credentials' } };
      },
      signOut: async tuy => { dem.xuatNguon.push(tuy); return { error: null }; } } };
  }
  return {
    from: () => ({ select: async () => ({ data: cauHinhGia, error: null }), insert: async () => ({ error: null }) }),
    auth: { getSession: async () => ({ data: { session: null }, error: null }),
      setSession: async p => { dem.datPhien.push(p); return { data: {}, error: null }; },
      signOut: async () => { dem.xuatChinh++; return { error: null }; } },
    functions: { invoke: async (ten, { body }) => {
      if (ten === 'dang-nhap-nhan-vien') { dem.doiPhien.push(body); return traDoiPhien; }
      if (ten === 'nhan-vien-kiem-lai') { dem.kiemLai++; if (traKiemLai instanceof Error) throw traKiemLai; return traKiemLai; }
      return { data: null, error: { message: 'không có hàm ' + ten } };
    } },
    rpc: async ten => { if (ten === 'toi_mo') { dem.toiMo++; return { data: toiGia, error: null }; } return { data: [], error: null }; }
  };
} };
const CFG = { URL: 'https://api-xn.vd', KEY: 'khoa-xn' };
await KHUNG.khoiDong(CFG);
kiem(JSON.stringify(KHUNG.mayChuXacThucNhanVien()) === JSON.stringify(CFG), 'chưa cấu hình QLHC: xác thực ở chính máy chủ XN (chế độ thử)');
cauHinhGia = [...cauHinhGia.slice(0, 1), { khoa: 'nv_xac_thuc_url', gia_tri: 'https://api-hanhchinh.vd' }, { khoa: 'nv_xac_thuc_key', gia_tri: 'khoa-qlhc' }];
await KHUNG.khoiDong(CFG);
kiem(KHUNG.mayChuXacThucNhanVien().URL === 'https://api-hanhchinh.vd' && KHUNG.mayChuXacThucNhanVien().KEY === 'khoa-qlhc', 'đổi sang QLHC chỉ bằng cấu hình nv_xac_thuc_url/key');

// đúng mật khẩu, được phân công
traDoiPhien = { data: { phien: { access_token: 'x.y.z', refresh_token: 'r' }, vai: ['to_truong'] }, error: null };
toiGia = { id: 'NV1', nhan_vien: { ho_ten: 'Võ Minh Tâm' }, vai_tro: ['to_truong'], khach_hang: null };
const toiNv = await KHUNG.dangNhapNhanVien('0911 000 002', 'dung');
kiem(toiNv.nhan_vien.ho_ten === 'Võ Minh Tâm' && KHUNG.laNhanVien(), 'đăng nhập đúng: vào app với hồ sơ nhân viên');
kiem(dem.dangNhap.join() === '0911000002@bv.local', 'mật khẩu chỉ gửi tới máy chủ QLHC, đúng email QLHC');
kiem(taoNguon.at(-1).url === 'https://api-hanhchinh.vd' && taoNguon.at(-1).luu === false && taoNguon.at(-1).lamMoi === false, 'kết nối QLHC tạm: đúng địa chỉ, không lưu phiên lên máy, không tự làm mới');
kiem(dem.doiPhien.length === 1 && dem.doiPhien[0].phien_nguon === 'a.b.c' && !JSON.stringify(dem.doiPhien[0]).includes('dung'), 'máy chủ XN chỉ nhận phiên QLHC, không nhận mật khẩu');
kiem(dem.datPhien.length === 1 && dem.datPhien[0].access_token === 'x.y.z', 'đặt phiên XN do máy chủ cấp');
kiem(dem.xuatNguon.length === 1 && dem.xuatNguon[0].scope === 'local', 'đăng xuất phiên QLHC vừa dùng, chỉ phiên này (không đá người dùng khỏi QLHC ở máy khác)');
kiem(dem.toiMo === 1, 'tổng cộng 1 lượt đọc hồ sơ sau khi vào');

// sai mật khẩu: không gọi máy chủ XN
const doiPhienTruoc = dem.doiPhien.length;
kiem((await nem(() => KHUNG.dangNhapNhanVien('0911000002', 'sai'))) === 'Số điện thoại hoặc mật khẩu không đúng', 'sai mật khẩu: báo rõ');
kiem(dem.doiPhien.length === doiPhienTruoc, 'sai mật khẩu: không gọi máy chủ XN');
kiem(/mật khẩu/.test(await nem(() => KHUNG.dangNhapNhanVien('0911000002', ''))), 'chưa nhập mật khẩu bị chặn');
loiMang = true;
kiem(/Không kết nối được máy chủ Quản lý hành chính/.test(await nem(() => KHUNG.dangNhapNhanVien('0911000002', 'dung'))), 'mất mạng tới QLHC: báo không kết nối được');
loiMang = false;

// đúng mật khẩu nhưng chưa có vai: máy chủ từ chối, vẫn đăng xuất phiên QLHC, không đặt phiên XN
traDoiPhien = loiHam('Tài khoản chưa được cấp vai trong app Xét nghiệm tại nhà. Đề nghị liên hệ quản trị app hoặc Phòng Tổ chức Hành chính.');
const [xuatTruoc, datTruoc] = [dem.xuatNguon.length, dem.datPhien.length];
kiem(/chưa được cấp vai/.test(await nem(() => KHUNG.dangNhapNhanVien('0911000007', 'dung'))), 'chưa có vai: hiện đúng câu của máy chủ');
kiem(dem.xuatNguon.length === xuatTruoc + 1 && dem.datPhien.length === datTruoc, 'bị từ chối: vẫn đăng xuất phiên QLHC, không có phiên XN');

// kiểm lại vai lúc mở app
datToi({ id: 'NV1', nhan_vien: { ho_ten: 'Võ Minh Tâm' }, vai_tro: ['lay_mau', 'to_truong'] });
traKiemLai = { data: { con_quyen: true, vai: ['to_truong', 'lay_mau'] }, error: null };
let kl = await KHUNG.kiemLaiNhanVien();
kiem(kl.conQuyen && !kl.doiVai, 'kiểm lại: vai không đổi thì không nạp lại');
traKiemLai = { data: { con_quyen: true, vai: ['to_truong'] }, error: null };
const toiMoTruoc = dem.toiMo; kl = await KHUNG.kiemLaiNhanVien();
kiem(kl.doiVai && dem.toiMo === toiMoTruoc + 1, 'kiểm lại: QLHC đổi vai thì nạp lại hồ sơ, đổi thẻ');
datToi({ id: 'NV1', nhan_vien: { ho_ten: 'Võ Minh Tâm' }, vai_tro: ['to_truong'] });
traKiemLai = { data: { con_quyen: false, thong_diep: 'Tài khoản đã ngừng hoạt động trên phần mềm Quản lý hành chính.' }, error: null };
const xuatChinhTruoc = dem.xuatChinh; kl = await KHUNG.kiemLaiNhanVien();
kiem(!kl.conQuyen && /ngừng hoạt động/.test(kl.thongDiep) && dem.xuatChinh === xuatChinhTruoc + 1 && !KHUNG.laNhanVien(), 'kiểm lại: bị thu quyền thì đăng xuất ngay, báo lý do');
datToi({ id: 'NV1', nhan_vien: { ho_ten: 'X' }, vai_tro: ['to_truong'] });
traKiemLai = new Error('Failed to fetch');
kl = await KHUNG.kiemLaiNhanVien();
kiem(kl.conQuyen && KHUNG.laNhanVien(), 'kiểm lại: mất mạng thì để lần sau, không đá người dùng ra');
datToi({ id: 'K1', nhan_vien: null, khach_hang: { ho_ten: 'Khách' }, vai_tro: [] });
const kiemLaiTruoc = dem.kiemLai; kl = await KHUNG.kiemLaiNhanVien();
kiem(kl.conQuyen && dem.kiemLai === kiemLaiTruoc, 'khách hàng: không gọi kiểm lại');

console.log('Độ tương phản đầu trang (0.3.1)');
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
const sang = h => { const c = h.replace('#', '').match(/../g).map(x => parseInt(x, 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const tuongPhan = (a, b) => { const [l1, l2] = [sang(a), sang(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
for (const [chon, ten] of [['header .thoat{', 'nút Đăng xuất'], ['header .hdr-top>small{', 'số phiên bản']]) {
  const quy = (css.split(chon)[1] || '').split('}')[0];
  const mau = (quy.match(/(?:^|;)color:(#[0-9A-Fa-f]{6})/) || [])[1], nen = (quy.match(/background:(#[0-9A-Fa-f]{6})/) || [])[1];
  kiem(mau && nen && tuongPhan(mau, nen) >= 4.5, `${ten}: có nền đặc riêng, tương phản ${mau && nen ? tuongPhan(mau, nen).toFixed(1) : '?'}:1 (cần ≥ 4.5) để không chìm vào hình trang trí`);
}
console.log('Nạp bảng giá từ HIS (0.5.2)');
{
  const { deflateRawSync } = await import('node:zlib');
  // Dựng tệp .xlsx nhỏ (zip, nén deflate) giống tệp HIS xuất
  const zip = tep => {
    const phan = [], muc = []; let o = 0;
    for (const [ten, chu] of Object.entries(tep)) {
      const tb = Buffer.from(ten), goc = Buffer.from(chu), nen = deflateRawSync(goc);
      const dau = Buffer.alloc(30); dau.writeUInt32LE(0x04034b50, 0); dau.writeUInt16LE(8, 8); dau.writeUInt32LE(nen.length, 18); dau.writeUInt32LE(goc.length, 22); dau.writeUInt16LE(tb.length, 26);
      const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(nen.length, 20); cd.writeUInt32LE(goc.length, 24); cd.writeUInt16LE(tb.length, 28); cd.writeUInt32LE(o, 42);
      phan.push(dau, tb, nen); muc.push(cd, tb); o += 30 + tb.length + nen.length;
    }
    const cdb = Buffer.concat(muc), het = Buffer.alloc(22); het.writeUInt32LE(0x06054b50, 0); het.writeUInt16LE(muc.length / 2, 8); het.writeUInt16LE(muc.length / 2, 10); het.writeUInt32LE(cdb.length, 12); het.writeUInt32LE(o, 16);
    return new Uint8Array(Buffer.concat([...phan, cdb, het]));
  };
  const ss = ['MADICHVU', 'TENDICHVU', 'GIABHYT', 'GIAVIENPHI', 'TRANGTHAIDICHVU', 'XN_0008', 'Định lượng Glucose [Máu]', 'Su dung', 'XN_0029', 'HIV Ab test nhanh & <nhanh>', 'Khong su dung'];
  const o = (r, i) => `<c r="${r}" t="s"><v>${i}</v></c>`, so = (r, v) => `<c r="${r}"><v>${v}</v></c>`;
  const xml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const xlsx = zip({
    'xl/workbook.xml': '<workbook><sheets><sheet name="xetnghiem" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="ws" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst>' + ss.map(s => `<si><t>${xml(s)}</t></si>`).join('') + '</sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData>'
      + `<row r="1">${o('A1', 0)}${o('B1', 1)}${o('C1', 2)}${o('D1', 3)}${o('E1', 4)}</row>`
      + `<row r="2">${o('A2', 5)}${o('B2', 6)}${so('C2', 22400)}${so('D2', 29120)}${o('E2', 7)}</row>`
      + `<row r="3">${o('A3', 8)}${o('B3', 9)}${so('D3', 73250)}${o('E3', 10)}</row>`
      + '</sheetData></worksheet>' });
  const dsX = await QT.docTepHis(xlsx, 'xetnghiem.xlsx');
  kiem(dsX.length === 2 && dsX[0].ma_his === 'XN_0008' && dsX[0].gia_dv === 29120 && dsX[0].dang_dung && dsX[1].ten === 'HIV Ab test nhanh & <nhanh>' && !dsX[1].dang_dung,
    'đọc .xlsx: lấy GIAVIENPHI, không lấy GIABHYT; ô trống bỏ qua; nhận "Khong su dung"');
  // Tệp chữ tab như HIS xuất ra .txt (có dòng tiêu đề trang tính phía trên)
  const txt = new TextEncoder().encode('## Sheet: xetnghiem\n\nDICHVUID\tMADICHVU\tTENDICHVU\tGIABHYT\tGIAYEUCAU\tGIAVIENPHI\tTRANGTHAIDICHVU\n'
    + '1\tXN_0008\tGlucose\t22400\t29120\t29120\tSu dung\n2\txn_0042\tCông thức máu\t43500\t56550\t56.550\tSu dung\n3\tXNLK_09\tNIPT Pro\t0\t0\t5980000\tSu dung\n4\tKSK_1\tKSK\t0\t0\t0\tSu dung\n');
  const dsT = await QT.docTepHis(txt, 'xetnghiem.txt');
  kiem(dsT.length === 4 && dsT[1].ma_his === 'XN_0042' && dsT[1].gia_dv === 56550 && dsT[2].gia_dv === 5980000 && dsT[3].gia_dv === null,
    'đọc .txt tab: mã viết hoa, "56.550" đọc đúng, giá 0 coi như chưa có giá');
  kiem(/MADICHVU/.test(await nem(() => QT.docTepHis(new TextEncoder().encode('A\tB\n1\t2\n'), 'x.txt'))), 'tệp không có cột MADICHVU bị chặn');
  kiem(/Trùng mã/.test(await nem(() => QT.docDongHis([['MADICHVU', 'GIAVIENPHI'], ['X1', '1000'], ['x1', '2000']]))), 'trùng mã bị chặn');
  kiem(/Giá không hợp lệ/.test(await nem(() => QT.docDongHis([['MADICHVU', 'GIAVIENPHI'], ['X1', 'abc']]))), 'giá chữ bị chặn');
  kiem(/xlsx/.test(await nem(() => QT.docTepHis(new Uint8Array([0xd0, 0xcf]), 'cu.xls'))), 'tệp .xls cũ: báo lưu lại .xlsx');
  // So với bảng giá app
  const app = [{ id: 1, ma_his: 'XN_0008', ten: 'Glucose', don_gia: 30670 }, { id: 2, ma_his: 'XN_0042', ten: 'Công thức máu', don_gia: 56550 },
    { id: 3, ma_his: 'GIA-PSA', ten: 'PSA', don_gia: 120000 }, { id: 4, ma_his: 'KSK_1', ten: 'KSK', don_gia: 1 }];
  const kq = QT.soSanhGiaHis(app, dsT.concat({ ma_his: 'XN_0029', gia_dv: 73250, dang_dung: false }));
  kiem(kq.doi.length === 1 && kq.doi[0].gia_cu === 30670 && kq.doi[0].gia_moi === 29120 && kq.giu === 1 && kq.thieu.map(x => x.ma_his).join() === 'GIA-PSA,KSK_1',
    'so sánh: 1 đổi giá, 1 không đổi, 2 không có trong tệp hoặc giá 0');
  kiem(QT.soSanhGiaHis([{ id: 9, ma_his: 'XN_0029', don_gia: 1 }], [{ ma_his: 'XN_0029', gia_dv: 73250, dang_dung: false }]).ngung.length === 1, 'mã HIS ngừng dùng được báo');
  goi.length = 0;
  datMayChu({ rpc: async (ten, ts) => { goi.push([ten, ts]); return { data: { so_doi: 1 }, error: null }; } });
  await QT.napGiaHis(kq.doi, 'xetnghiem.txt');
  kiem(goi[0][0] === 'dm_dich_vu_nap_gia' && JSON.stringify(goi[0][1]) === '{"p_ds":[{"ma_his":"XN_0008","gia":29120}],"p_ten_tep":"xetnghiem.txt"}', 'nạp: dm_dich_vu_nap_gia chỉ gửi dòng đổi giá');
  kiem(/Không có giá thay đổi/.test(await nem(() => QT.napGiaHis([], 'x'))), 'không có dòng đổi thì không gửi');
}

console.log('Kết quả xét nghiệm (0.6.0)');
{
  kiem(KQ.docSo('5,6') === 5.6 && KQ.docSo(' 120 ') === 120 && KQ.docSo('< 0,5') === null && KQ.docSo('Âm tính') === null && KQ.docSo('') === null, 'đọc số: dấu phẩy, khoảng trắng; chữ và dấu < không phải số');
  kiem(KQ.mucChiSo({ ket_qua: '7,4', chi_so_binh_thuong: '3,9 - 6,4' }) === 'cao' && KQ.mucChiSo({ ket_qua: '3,1', chi_so_binh_thuong: '3,9 - 6,4' }) === 'thap'
    && KQ.mucChiSo({ ket_qua: '5', chi_so_binh_thuong: '3,9 - 6,4' }) === null, 'mức theo khoảng a - b');
  kiem(KQ.mucChiSo({ ket_qua: '5,6', chi_so_binh_thuong: '< 5,2' }) === 'cao' && KQ.mucChiSo({ ket_qua: '5', chi_so_binh_thuong: '< 5,2' }) === null
    && KQ.mucChiSo({ ket_qua: '0,9', chi_so_binh_thuong: '> 1,0' }) === 'thap', 'mức theo < b và > a');
  kiem(KQ.mucChiSo({ ket_qua: '5', chi_so_binh_thuong: '3 - 4', muc: 'thap' }) === 'thap', 'LIS báo mức thì lấy theo LIS');
  const ds = [{ id: 'c', ngay_ket_qua: '2026-12-26' }, { id: 'b', ngay_ket_qua: '2026-06-12' }, { id: 'a', ngay_ket_qua: '2025-06-08' }];
  kiem(KQ.lanTruoc(ds, 'c').id === 'b' && KQ.lanTruoc(ds, 'a') === null, 'lần trước: phiếu cũ hơn kế tiếp, lần đầu không có');
  kiem(KQ.locTheoNgay(ds, '2026-01-01', '').map(p => p.id).join() === 'c,b' && KQ.locTheoNgay(ds, '', '2025-12-31').map(p => p.id).join() === 'a', 'lọc từ ngày đến ngày');
  kiem(/sau đến ngày/.test(await nem(() => KQ.locTheoNgay(ds, '2026-02-01', '2026-01-01'))), 'từ ngày sau đến ngày bị chặn');
  const g = KQ.nhomChiSo([{ nhom: 'Huyết học', ten_xn: 'WBC' }, { nhom: 'Sinh hóa', ten_xn: 'GLU' }, { nhom: 'Huyết học', ten_xn: 'HGB' }, { ten_xn: 'X' }]);
  kiem(g.map(x => x.nhom + ':' + x.ds.length).join() === 'Huyết học:2,Sinh hóa:1,Xét nghiệm:1', 'gom nhóm giữ thứ tự LIS');
  const moi = { id: 'm', ngay_ket_qua: '2026-12-26', chi_so: [{ nhom: 'Sinh hóa', ma_xn: 'GLU', ten_xn: 'Glucose', ket_qua: '5,8', don_vi: 'mmol/L', chi_so_binh_thuong: '3,9 - 6,4' },
    { nhom: 'Sinh hóa', ma_xn: 'TG', ten_xn: 'Triglycerid', ket_qua: '1,7' }] };
  const cu = { id: 'u', ngay_ket_qua: '2025-06-08', chi_so: [{ nhom: 'Sinh hóa', ma_xn: 'glu', ten_xn: 'Glucose máu', ket_qua: '7,4', chi_so_binh_thuong: '3,9 - 6,4' },
    { nhom: 'Sinh hóa', ma_xn: 'TG', ten_xn: 'Triglycerid', ket_qua: '1,7' }, { nhom: 'Huyết học', ma_xn: 'HGB', ten_xn: 'HGB', ket_qua: '118' }] };
  const s = KQ.soSanh([cu, moi]);
  const glu = s.nhom[0].ds.find(d => d.ten === 'Glucose');
  kiem(s.cu.id === 'u' && s.moi.id === 'm', 'so sánh: tự xếp lần cũ trái, lần mới phải');
  kiem(glu && glu.cu.ketQua === '7,4' && glu.cu.muc === 'cao' && glu.moi.muc === null && glu.xu === 'giam', 'khớp theo mã (không phân biệt hoa thường), Glucose giảm, lần cũ cao');
  kiem(s.nhom[0].ds.find(d => d.ten === 'Triglycerid').xu === 'bang', 'không đổi: bằng');
  const hgb = s.nhom.find(x => x.nhom === 'Huyết học').ds[0];
  kiem(hgb.moi === null && hgb.cu.ketQua === '118' && hgb.xu === null, 'chỉ số chỉ có ở 1 lần vẫn hiện, không có chiều');
  kiem(/đúng 2 lần/.test(await nem(() => KQ.soSanh([moi]))), 'so sánh phải đúng 2 lần');
  const nd = KQ.noiDungPdf({ ho_ten: 'Nguyễn Thị Thử', ngay_sinh: '1985-03-15', gioi_tinh: 'nu' },
    { ngay_ket_qua: '2026-12-26', lay_mau_luc: '2026-12-26T00:05:00Z', noi_chi_dinh: 'Xét nghiệm tại nhà', chi_so: moi.chi_so.concat({ nhom: 'Sinh hóa', ten_xn: 'HbA1c', ket_qua: '6,4', chi_so_binh_thuong: '4 - 6' }) },
    new Date('2026-12-29T03:00:00Z'));
  kiem(nd.thoiGian.find(x => x[0] === 'Thời gian lấy mẫu')[1] === '07:05 26/12/2026' && nd.thongTin.find(x => x[0] === 'Ngày sinh')[1] === '15/03/1985', 'PDF: giờ lấy mẫu và ngày sinh theo giờ VN');
  kiem(nd.thongTin[0][1] === 'NGUYỄN THỊ THỬ' && nd.ky.ngay === 'ngày 26 tháng 12 năm 2026' && nd.dauTrai[1] === 'BỆNH VIỆN ĐA KHOA CAO SU DẦU TIẾNG', 'PDF: đầu phiếu theo mẫu bệnh viện, tên in hoa, ngày ký');
  kiem(nd.nhom[0].dong[2].o[1] === '6,4 ↑' && nd.nhom[0].dong[2].la_bat_thuong && !nd.nhom[0].dong[0].la_bat_thuong, 'PDF: chỉ số cao có mũi tên, tô màu');
  kiem(!nd.maVach && KQ.maVach128('').length === 0, 'PDF: không số phiếu thì không mã vạch');
  { const v = KQ.maVach128('2612A'); kiem(v.length === (1 + 5 + 1) * 6 + 7 && v.reduce((t, x) => t + x, 0) === (1 + 5 + 1) * 11 + 13, 'mã vạch Code 128: đủ ký tự, đúng độ dài'); }
  kiem(KQ.maVach128('Ê').length === 0, 'mã vạch: ký tự ngoài ASCII thì bỏ');
  kiem(!nd.thongTin.some(x => x[0] === 'Số phiếu'), 'PDF: ô trống không in');
  kiem(KQ.tenTepPdf({ ho_ten: 'Nguyễn Thị Thử' }, { ngay_ket_qua: '2026-12-26' }) === 'KQXN_Nguyen_Thi_Thu_20261226.pdf', 'tên tệp PDF không dấu');
  goi.length = 0;
  datMayChu({ rpc: async (ten, ts) => { goi.push([ten, ts]); return { data: ten === 'ket_qua_nguoi_ds' ? { so_dien_thoai: '0900000001', nguoi: [{ ma_bn_his: 'B1' }] } : { phieu_ds: [], phieu: [] }, error: null }; } });
  const dsN = await KQ.moDanhSach();
  kiem(dsN.sdt === '0900000001' && dsN.nguoi.length === 1 && goi[0][0] === 'ket_qua_nguoi_ds', 'danh sách người: 1 lượt hỏi');
  await KQ.moNguoi('B1');
  kiem(goi[1][0] === 'ket_qua_mo' && JSON.stringify(goi[1][1]) === '{"p_ma_bn_his":"B1","p_phieu_ids":null}', 'mở người: ket_qua_mo, mặc định phiếu gần nhất');
  await KQ.moNguoi('B1', ['x', 'y']);
  kiem(JSON.stringify(goi[2][1].p_phieu_ids) === '["x","y"]', 'so sánh: gửi đúng 2 phiếu trong 1 lượt');
  kiem(/tối đa 2/.test(await nem(() => KQ.moNguoi('B1', ['a', 'b', 'c']))) && goi.length === 3, 'quá 2 phiếu bị chặn trước khi gửi');
}

console.log('Đăng nhập khách: SĐT + OTP, máy quen (0.6.1)');
{
  const kho = {}; globalThis.localStorage = { getItem: k => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); }, removeItem: k => { delete kho[k]; } };
  const goiDv = []; let maySai = false;
  datMayChu({
    rpc: async () => ({ data: { id: 'K', vai_tro: [], khach_hang: null }, error: null }),
    auth: { setSession: async () => ({ data: {}, error: null }) },
    functions: { invoke: async (ten, { body }) => {
      goiDv.push([ten, body]);
      if (ten === 'otp-gui') return { data: { kenh: 'gia', ma_thu: '123456' }, error: null };
      if (ten === 'otp-xac-nhan') return { data: { phien: { access_token: 'a' }, ma_may: 'M'.repeat(43) }, error: null };
      if (ten === 'dang-nhap-khach') return maySai ? { data: null, error: { message: 'x', context: { json: async () => ({ loi: 'Máy chưa xác nhận' }) } } } : { data: { phien: { access_token: 'b' } }, error: null };
      return { data: {}, error: null };
    } }
  });
  kiem(/không hợp lệ/.test(await nem(() => KHUNG.tiepTuc('123'))) && goiDv.length === 0, 'SĐT sai bị chặn trước khi gửi');
  let r = await KHUNG.tiepTuc('0912 000 111');
  kiem(!r.daVao && r.sdt === '0912000111' && goiDv.map(x => x[0]).join() === 'otp-gui', 'máy lạ: gửi OTP, không thử máy quen');
  kiem(/6 chữ số/.test(await nem(() => KHUNG.xacNhanMa('0912000111', '12a'))), 'mã sai dạng bị chặn');
  await KHUNG.xacNhanMa('0912000111', '123456');
  kiem(JSON.parse(kho.xn_may_quen)['0912000111'] === 'M'.repeat(43), 'nhập đúng OTP: máy giữ mã máy theo SĐT');
  await KHUNG.thoat().catch(() => {});
  goiDv.length = 0;
  r = await KHUNG.tiepTuc('0912000111');
  kiem(r.daVao && goiDv.map(x => x[0]).join() === 'dang-nhap-khach' && goiDv[0][1].ma_may === 'M'.repeat(43), 'đăng xuất rồi vào lại cùng máy: không OTP');
  maySai = true; goiDv.length = 0;
  r = await KHUNG.tiepTuc('0912000111');
  kiem(!r.daVao && goiDv.map(x => x[0]).join() === 'dang-nhap-khach,otp-gui' && !JSON.parse(kho.xn_may_quen)['0912000111'], 'mã máy hết hạn: xoá mã, chuyển sang OTP');
  kiem(typeof KHUNG.dangNhapLai === 'undefined', 'không còn đăng nhập bằng ngày sinh');
  delete globalThis.localStorage;
}

// Lỗi mạng: không hiện câu kỹ thuật cho người dùng
{
  const MC = await import('../src/chung/may_chu.js');
  kiem(MC.cauLoi('TypeError: Failed to fetch') === 'Không kết nối được máy chủ' && MC.cauLoi('Load failed') === 'Không kết nối được máy chủ'
    && MC.cauLoi('Failed to send a request to the Edge Function') === 'Không kết nối được máy chủ' && MC.cauLoi('Chưa khai hồ sơ') === 'Chưa khai hồ sơ', 'lỗi mạng đổi thành câu chung');
  let e = null; try { MC.lay({ error: { message: 'TypeError: Failed to fetch' } }); } catch (x) { e = x; }
  kiem(e && e.message === 'Không kết nối được máy chủ' && e.goc === 'TypeError: Failed to fetch', 'lay(): giữ câu gốc ở e.goc để ghi nhật ký');
}

ket('Kiểm nghiệp vụ');
