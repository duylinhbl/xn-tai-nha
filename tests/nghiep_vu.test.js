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
kiem(/Nhập ngày sinh/.test(NG.loiNgaySinh('')) && /chưa đủ/.test(NG.loiNgaySinh('15/03/19')), 'trống, thiếu số: báo gõ 8 số');
kiem(/tháng 13/.test(NG.loiNgaySinh('15/13/1985')) && /không có ngày 31/.test(NG.loiNgaySinh('31/02/1985')) && /không có ngày 29/.test(NG.loiNgaySinh('29/02/2023')), 'tháng 13, 31/02, 29/02 năm thường: báo cụ thể');
kiem(/sau hôm nay/.test(NG.loiNgaySinh('01/01/2030', '2026-12-21')) && /chưa đúng/.test(NG.loiNgaySinh('01/01/1850', '2026-12-21')), 'năm sinh tương lai hoặc quá xa bị chặn');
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
kiem(KHACH.kiemHoSo({ ...hs, ngay_sinh: '15031985' }, 1).ngay_sinh === '1985-03-15' && /không có ngày 31/.test(await nem(() => KHACH.kiemHoSo({ ...hs, ngay_sinh: '31021985' }, 1))), 'hồ sơ: gõ 8 số liền được, 31/02 báo cụ thể');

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

console.log('Bác sĩ gọi lại tư vấn (0.5.0)');
kiem(TV.thoiGianCho('2026-12-19T10:00:00Z', new Date('2026-12-19T10:35:00Z')) === '35 phút' && TV.thoiGianCho('2026-12-19T10:00:00Z', new Date('2026-12-19T12:10:00Z')) === '2 giờ 10 phút', 'thời gian chờ ghi dễ đọc');
kiem(/kết quả/.test(await nem(() => TV.kiemLanGoi({}))), 'chưa chọn kết quả cuộc gọi bị chặn');
kiem(/Ghi chú/.test(await nem(() => TV.kiemLanGoi({ ket_qua: 'da_tu_van', ghi_chu: ' ' }))), 'đã tư vấn phải có ghi chú');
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
kiem(LICH.trangThaiTuVan({ trang_thai: 'cho_goi' }) === 'Đang chờ bác sĩ gọi lại' && LICH.trangThaiTuVan({ trang_thai: 'khong_lien_lac' }) === 'Bác sĩ gọi không liên lạc được', 'trạng thái tư vấn cho khách');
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
kiem(/Điều dưỡng, không phải Bác sĩ/.test(QT.nhacNgheBacSi(nsNghe[1])) && QT.nhacNgheBacSi(nsNghe[0]) === '' && QT.nhacNgheBacSi(nsNghe[2]) === '' && QT.nhacNgheBacSi(nsGia[0]) === '', 'nhắc khi cấp Bác sĩ cho người khác nghề, không nhắc khi chưa có nghề');
kiem(/Chỉ cấp trong app/.test(await nem(() => QT.kiemVaiNoiBo(['bac_si', 'to_truong']))), 'không cấp được vai của QLHC trong app');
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
ket('Kiểm nghiệp vụ');
