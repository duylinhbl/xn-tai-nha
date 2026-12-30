#!/usr/bin/env python3
# Chạy thử từng vai trò của app XN qua đúng đường app dùng (HTTPS, khoá công khai, edge function dang-nhap-thu).
# Phần vai trò chỉ đọc. Phần đăng nhập nhân viên (0.5.0) ghi nhật ký đối chiếu và tạo nhân viên giả 0911000008 lần đầu (dữ liệu giả).
# Dùng: python3 -I thu-vai-tro.py https://api-xn... /srv/xn/.env
import json, sys, urllib.request, urllib.error, datetime

URL, ENV = sys.argv[1].rstrip('/'), sys.argv[2]
ANON = next(l.split('=', 1)[1].strip() for l in open(ENV) if l.startswith('ANON_KEY='))
THANG = datetime.date.today().replace(day=1).isoformat()

def goi(duong, than=None, token=None, phuong_thuc=None):
    dau = {'apikey': ANON, 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (token or ANON)}
    yc = urllib.request.Request(URL + duong, data=None if than is None else json.dumps(than).encode(), headers=dau, method=phuong_thuc)
    try:
        with urllib.request.urlopen(yc, timeout=60) as r:
            return r.status, json.loads(r.read() or 'null')
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read() or 'null')
        except Exception: return e.code, None

def ham(ten, than, token):
    return goi('/rest/v1/rpc/' + ten, than, token, 'POST')

# vai_tro: (vai CSDL mong đợi, các hàm phải chạy được, các hàm phải bị từ chối)
VAI = {
    'khach':     ([],                     [('toi_mo', {}), ('lich_dat_ds', {'p_loai': 'cua_toi'}), ('danh_muc_mo', {}), ('thong_bao_ds', {})], [('bao_cao_mo', {'p_thang': THANG}), ('ket_qua_nap', {'p_ds': []})]),
    'cham_soc':  (['cham_soc'],           [('lich_dat_ds', {'p_loai': 'cho_goi'}), ('thong_bao_ds', {})], [('bao_cao_mo', {'p_thang': THANG})]),
    'to_truong': (['lay_mau','to_truong'],[('lich_dat_ds', {'p_loai': 'phan_viec'}), ('nguoi_lay_mau_ds', {}), ('bao_cao_mo', {'p_thang': THANG})], []),
    'lay_mau':   (['lay_mau'],            [('lich_dat_ds', {'p_loai': 'viec_toi'}), ('bao_cao_mo', {'p_thang': THANG})], []),
    'lay_mau_2': (['lay_mau'],            [('lich_dat_ds', {'p_loai': 'viec_toi'})], []),
    'nhan_mau':  (['nhan_mau'],           [('lich_dat_ds', {'p_loai': 'nhan_mau'})], [('bao_cao_mo', {'p_thang': THANG})]),
    'ke_toan':   (['ke_toan'],            [('thanh_toan_ds', {}), ('bao_cao_mo', {'p_thang': THANG})], []),
    'bac_si':    (['bac_si'],             [('tu_van_ds', {}), ('bao_cao_mo', {'p_thang': THANG})], []),
    'quan_tri':  (['quan_tri'],           [('bao_cao_mo', {'p_thang': THANG})], []),
}
LOI = 0
for vai, (vai_csdl, phai_duoc, phai_chan) in VAI.items():
    ma, kq = goi('/functions/v1/dang-nhap-thu', {'vai_tro': vai})
    token = (kq or {}).get('phien', {}).get('access_token') if isinstance(kq, dict) else None
    if ma != 200 or not token:
        print(f'  ✗ {vai}: không đăng nhập được ({ma} {kq})'); LOI += 1; continue
    ghi = []
    ma, co = ham('vai_tro_cua_toi', {}, token)
    if ma != 200 or sorted(co or []) != sorted(vai_csdl): ghi.append(f'vai_tro_cua_toi={co}')
    for ten, ts in phai_duoc:
        ma, kq = ham(ten, ts, token)
        if ma != 200: ghi.append(f'{ten} lỗi {ma}: {(kq or {}).get("message") if isinstance(kq, dict) else kq}')
    for ten, ts in phai_chan:
        ma, _ = ham(ten, ts, token)
        if ma == 200: ghi.append(f'{ten} lẽ ra phải bị chặn')
    if vai == 'quan_tri':
        ma, kq = goi('/rest/v1/dm_dich_vu?select=id&limit=1', token=token)
        if ma != 200 or not kq: ghi.append('không đọc được danh mục dịch vụ')
        ma, _ = goi('/rest/v1/loi_app?select=id&limit=1', token=token)
        if ma != 200: ghi.append('không đọc được loi_app')
    if vai == 'khach':   # 0.6.0/0.6.1: khách thử xem được kết quả giả (gom CCCD), không thấy HIV, giang mai; máy lạ không vào được
        ma, kq = ham('ket_qua_nguoi_ds', {}, token)
        if ma == 403 and not isinstance(kq, dict):   # 30/12: phần khách chỉ mở cho IP bệnh viện (Caddy), máy chủ gọi từ ngoài phải bị chặn
            print('  • khách: phần xem kết quả bị chặn từ ngoài IP bệnh viện (đúng), kiểm dữ liệu kết quả bằng tests/ket_qua_lis.sql')
        elif ma != 200 or not isinstance(kq, dict): ghi.append(f'ket_qua_nguoi_ds lỗi {ma}: {kq}')
        else:
            nguoi = kq.get('nguoi') or []
            if len(nguoi) < 2: ghi.append(f'ket_qua_nguoi_ds: {len(nguoi)} người, mong đợi 2 (dữ liệu thử)')
            for n in nguoi:
                ma, r = ham('ket_qua_mo', {'p_ma_bn_his': n['ma_bn_his']}, token)
                if ma != 200 or not r.get('phieu'): ghi.append(f"ket_qua_mo {n['ma_bn_his']} lỗi {ma}")
                elif any(k in (c.get('ten_xn') or '').upper() for p in r['phieu'] for c in p.get('chi_so') or [] for k in ('HIV', 'TPHA')): ghi.append('HIV hoặc giang mai còn hiện')
            thu = next((n for n in nguoi if n['ma_bn_his'] == 'THU-BN0001'), None)
            if not thu or thu.get('so_phieu') != 4: ghi.append(f'gom CCCD: chị Thử phải 4 lần ({thu})')
        ma, _ = goi('/functions/v1/dang-nhap-khach', {'so_dien_thoai': '0900000009', 'ma_may': 'x' * 43})
        if ma == 200: ghi.append('dang-nhap-khach nhận mã máy giả')
    if vai == 'lay_mau':
        ma, kq = ham('lich_dat_ds', {'p_loai': 'viec_toi'}, token)
        lich = kq[0]['id'] if ma == 200 and kq else None
        if lich:   # quyền vào kho chữ ký: chỉ thử liệt kê, không tải lên
            ma, _ = goi('/storage/v1/object/list/chu_ky', {'prefix': lich + '/'}, token, 'POST')
            if ma != 200: ghi.append(f'kho chu_ky trả {ma}')
    if ghi: print(f'  ✗ {vai}: ' + '; '.join(ghi)); LOI += 1
    else: print(f'  ✓ {vai}')
# Khách chưa đăng nhập không được đọc dữ liệu riêng
ma, kq = goi('/rest/v1/lich_dat?select=id&limit=1')
if ma == 200 and kq: print('  ✗ khách vãng lai đọc được lich_dat'); LOI += 1
else: print('  ✓ khách vãng lai không đọc được lich_dat')
print(f'THU_VAI_TRO: {len(VAI) + 1 - LOI}/{len(VAI) + 1} đạt')

# ---- 0.5.0: đăng nhập nhân viên bằng tài khoản "QLHC giả" (chế độ thử, nguon_nhan_su = thu) ----
import os
if os.environ.get('NGUON_NHAN_SU', 'thu') != 'thu':
    print('  • Đã nối QLHC thật: bỏ qua thử đăng nhập bằng tài khoản giả (thử bằng tài khoản QLHC thật theo noi-qlhc.sh)')
    sys.exit(1 if LOI else 0)
# sdt: (được vào?, vai CSDL mong đợi hoặc chữ phải có trong câu từ chối)
NV = {
    '0911000001': (True,  ['cham_soc']),
    '0911000002': (True,  ['lay_mau', 'to_truong']),
    '0911000003': (True,  ['lay_mau']),
    '0911000004': (True,  ['ke_toan']),
    '0911000005': (True,  ['bac_si']),
    '0911000006': (False, 'ngừng hoạt động'),
    '0911000007': (False, 'chưa được cấp vai'),
    '0911000008': (True,  ['lay_mau']),
    '0911000009': (True,  ['quan_tri']),
    '0911000010': (True,  ['nhan_mau']),
}
LOI_NV = 0
def tru_nv(sdt, ly_do):
    global LOI_NV
    print(f'  ✗ nhân viên {sdt}: {ly_do}'); LOI_NV += 1
for sdt, (duoc, mong) in NV.items():
    ma, kq = goi('/auth/v1/token?grant_type=password', {'email': sdt + '@bv.local', 'password': 'XnThu@2026'}, phuong_thuc='POST')
    nguon = (kq or {}).get('access_token') if isinstance(kq, dict) else None
    if ma != 200 or not nguon: tru_nv(sdt, f'không đăng nhập được "QLHC giả" ({ma})'); continue
    ma, kq = goi('/functions/v1/dang-nhap-nhan-vien', {'phien_nguon': nguon})
    goi('/auth/v1/logout?scope=local', {}, nguon, 'POST')
    if not duoc:
        cau = (kq or {}).get('loi', '') if isinstance(kq, dict) else ''
        if ma == 403 and mong in cau: print(f'  ✓ nhân viên {sdt}: bị từ chối đúng ({mong})')
        else: tru_nv(sdt, f'lẽ ra bị từ chối, nhận {ma} {kq}')
        continue
    token = (kq or {}).get('phien', {}).get('access_token') if isinstance(kq, dict) else None
    if ma != 200 or not token: tru_nv(sdt, f'không nhận phiên XN ({ma} {kq})'); continue
    ma, co = ham('vai_tro_cua_toi', {}, token)
    if ma != 200 or sorted(co or []) != sorted(mong): tru_nv(sdt, f'vai {co}, cần {mong}'); continue
    ma, kq = goi('/functions/v1/nhan-vien-kiem-lai', {}, token)
    if ma != 200 or not (kq or {}).get('con_quyen'): tru_nv(sdt, f'kiểm lại trả {ma} {kq}'); continue
    if sdt == '0911000009':   # quản trị XN đọc được danh sách nhân sự để cấp vai
        ma, kq = goi('/functions/v1/nhan-su-ds', {}, token)
        if ma != 200 or len((kq or {}).get('nhan_su', [])) < 10: tru_nv(sdt, f'nhan-su-ds trả {ma}'); continue
    if sdt == '0911000003':   # người không phải quản trị không đọc được danh sách nhân sự
        ma, _ = goi('/functions/v1/nhan-su-ds', {}, token)
        if ma != 403: tru_nv(sdt, f'nhan-su-ds lẽ ra bị chặn, trả {ma}'); continue
    print(f'  ✓ nhân viên {sdt}: vào, vai {sorted(co)}')
# Không có phiên QLHC thì không vào
ma, kq = goi('/functions/v1/dang-nhap-nhan-vien', {'phien_nguon': 'a.b.c'})
if ma == 401: print('  ✓ phiên giả bị từ chối')
else: tru_nv('-', f'phiên giả nhận {ma}')
print(f'THU_NHAN_VIEN: {len(NV) + 1 - LOI_NV}/{len(NV) + 1} đạt')
sys.exit(1 if LOI or LOI_NV else 0)
