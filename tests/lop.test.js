// Kiểm 3 lớp: giao_dien → nghiep_vu → du_lieu. Chỉ du_lieu gọi máy chủ. Bản đóng gói phải mới hơn mã nguồn.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { kiem, ket } from './lib.js';
const goc = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), src = path.join(goc, 'src');
const goiMay = /(?<!Array)\.from\(|\.rpc\(|\.channel\(|\.storage\b|\.auth\.|\.functions\.|supabase\./;
const nhap = s => [...s.matchAll(/^\s*import\s[^;]*?from\s+['"]([^'"]+)['"]/gm)].map(m => m[1]);
const man = fs.readdirSync(src).filter(d => fs.statSync(path.join(src, d)).isDirectory() && d !== 'chung');
console.log('Kiểm lớp ' + man.length + ' màn: ' + man.join(', '));
for (const m of man) {
  for (const lop of ['giao_dien', 'nghiep_vu', 'du_lieu']) kiem(fs.existsSync(path.join(src, m, lop + '.js')), `${m}: có ${lop}.js`);
  const gd = fs.readFileSync(path.join(src, m, 'giao_dien.js'), 'utf8'), nv = fs.readFileSync(path.join(src, m, 'nghiep_vu.js'), 'utf8'), dl = fs.readFileSync(path.join(src, m, 'du_lieu.js'), 'utf8');
  const gdChoPhep = new RegExp('^(\\./nghiep_vu\\.js|\\.\\./chung/(khung|ngay|ung_dung|nhan|hinh|the_lich)\\.js' + (m === 'khung' ? '|\\.\\./[a-z_]+/giao_dien\\.js' : '') + ')$');
  const saiGd = nhap(gd).filter(x => !gdChoPhep.test(x));
  kiem(!saiGd.length, `${m}/giao_dien chỉ import nghiệp vụ và tiện ích giao diện${saiGd.length ? ' — sai: ' + saiGd : ''}`);
  kiem(!goiMay.test(gd), `${m}/giao_dien không gọi máy chủ`);
  const saiNv = nhap(nv).filter(x => !/^(\.\/du_lieu\.js|\.\.\/chung\/(ngay|phien|nhan|doc_bang)\.js)$/.test(x));
  kiem(!saiNv.length, `${m}/nghiep_vu chỉ import dữ liệu và tiện ích thuần${saiNv.length ? ' — sai: ' + saiNv : ''}`);
  kiem(!goiMay.test(nv), `${m}/nghiep_vu không gọi máy chủ`);
  kiem(!/\b(document|window|innerHTML|localStorage)\b/.test(nv), `${m}/nghiep_vu không đụng màn hình`);
  const saiDl = nhap(dl).filter(x => x !== '../chung/may_chu.js');
  kiem(!saiDl.length, `${m}/du_lieu chỉ import chung/may_chu.js${saiDl.length ? ' — sai: ' + saiDl : ''}`);
  kiem(!/\b(document|innerHTML)\b/.test(dl), `${m}/du_lieu không đụng màn hình`);
}
// Tiện ích chung: chỉ may_chu.js được gọi máy chủ; tiện ích thuần không đụng màn hình
for (const f of fs.readdirSync(path.join(src, 'chung'))) {
  const s = fs.readFileSync(path.join(src, 'chung', f), 'utf8');
  if (f !== 'may_chu.js') kiem(!goiMay.test(s), `chung/${f} không gọi máy chủ`);
  if (['ngay.js', 'phien.js', 'nhan.js', 'doc_bang.js'].includes(f)) kiem(!/\b(document|window)\b/.test(s), `chung/${f} thuần, không đụng màn hình`);
}
// Chỉ du_lieu import may_chu
const tatCa = man.flatMap(m => ['giao_dien', 'nghiep_vu'].map(l => path.join(src, m, l + '.js')));
kiem(tatCa.every(f => !fs.readFileSync(f, 'utf8').includes('may_chu.js')), 'không giao diện/nghiệp vụ nào import may_chu.js');
// Bản đóng gói mới hơn mã nguồn
const moiNhat = Math.max(...man.concat('chung').flatMap(m => fs.readdirSync(path.join(src, m)).map(f => fs.statSync(path.join(src, m, f)).mtimeMs)));
kiem(fs.existsSync(path.join(goc, 'app.min.js')) && fs.statSync(path.join(goc, 'app.min.js')).mtimeMs >= moiNhat, 'app.min.js mới hơn src/ (đã chạy tools/thu_gon.sh)');
kiem(fs.readFileSync(path.join(goc, 'app.js'), 'utf8').startsWith('// TỰ SINH'), 'app.js là tệp tự sinh');
// Số bản khớp ở 3 chỗ
const ban = fs.readFileSync(path.join(goc, 'config.js'), 'utf8').match(/BAN: '([\d.]+)'/)[1];
kiem(fs.readFileSync(path.join(goc, 'sw.js'), 'utf8').includes(`VS = '${ban}'`), `sw.js cùng bản ${ban}`);
kiem((fs.readFileSync(path.join(goc, 'index.html'), 'utf8').match(/\?v=([\d.]+)/g) || []).every(x => x === '?v=' + ban), `index.html cùng bản ${ban}`);
ket('Kiểm lớp');
