"""글꼴을 게임에 필요한 글자만 남겨 다섯 파일로 줄인다. 필요한 것: pip install fonttools brotli
KS X 1001의 한글 2,350자와 소스에 쓰인 모든 글자를 남긴다. 쓰는 법: python3 tools/assets/fonts.py"""
import glob, os
from fontTools import subset
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); OUT = f'{R}/src/assets/fonts'; os.makedirs(OUT, exist_ok=True)
chars = {chr(c) for c in range(0x20, 0x7F)} | set('·…—–‘’“”×°±→←↑↓★☆♥②③①')
for a in range(0xB0, 0xC9):
    for b in range(0xA1, 0xFF): chars.add(bytes([a, b]).decode('euc-kr'))
for f in glob.glob(f'{R}/src/**/*.ts', recursive=True) + [f'{R}/index.html', f'{R}/src/ui/style.css']: chars |= {c for c in open(f, encoding='utf-8').read() if ord(c) > 0x7F}
def cut(src, out):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.name_IDs = ['*']; o.notdef_outline = True
    f = subset.load_font(src, o); s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in chars]); s.subset(f); subset.save_font(f, f'{OUT}/{out}', o); print(out, os.path.getsize(f'{OUT}/{out}') // 1024, 'KB')
B = f'{R}/node_modules/@fontsource/hahmlet/files/hahmlet-'
for w in (700, 900): cut(f'{B}korean-{w}-normal.woff2', f'hahmlet-ko-{w}.woff2'); cut(f'{B}latin-{w}-normal.woff2', f'hahmlet-la-{w}.woff2')
cut(f'{R}/node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2', 'pretendard.woff2')
