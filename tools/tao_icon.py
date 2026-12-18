# Dùng: python3 tools/tao_icon.py <logo dọc nền trong .png> .   (chạy ở gốc kho; cắt dòng 185–624 là phần hình, bỏ chữ VRG RUBBER DAU TIENG)
# Sinh logo.png, icon*.png, icon.svg từ logo dọc VRG Rubber Dầu Tiếng (chỉ lấy hình biểu tượng, bỏ chữ).
import sys, base64, io
from PIL import Image
NGUON, RA = sys.argv[1], sys.argv[2]
im = Image.open(NGUON).convert('RGBA')
hinh = im.crop((0, 185, im.width, 624))
hinh = hinh.crop(hinh.getbbox())                      # hình lá, nền trong
print('hình', hinh.size)
def dat(nen, cao_ti_le, co):
    c = Image.new('RGBA', (co, co), nen)
    h = round(co * cao_ti_le); w = round(hinh.width * h / hinh.height)
    m = hinh.resize((w, h), Image.LANCZOS)
    c.alpha_composite(m, ((co - w) // 2, (co - h) // 2))
    return c
TRANG = (255, 255, 255, 255)
for co in (192, 512):
    dat(TRANG, 0.70, co).convert('RGB').save(f'{RA}/icon-{co}.png', optimize=True)
    dat(TRANG, 0.56, co).convert('RGB').save(f'{RA}/icon-maskable-{co}.png', optimize=True)   # trong vùng an toàn 80%
# logo.png: hình lá nền trong, vuông 128 (đầu trang 44px, màn đăng nhập 64px, màn Retina)
dat((0, 0, 0, 0), 0.96, 128).save(f'{RA}/logo.png', optimize=True)
# icon.svg (biểu tượng tab): hình lá nền trong, ảnh nhúng 96px
b = io.BytesIO(); dat((0, 0, 0, 0), 0.96, 96).save(b, 'PNG', optimize=True)
open(f'{RA}/icon.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><image href="data:image/png;base64,'
    + base64.b64encode(b.getvalue()).decode() + '" width="96" height="96"/></svg>\n')
