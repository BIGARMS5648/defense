# 땅과 벽 재질 열여섯 장을 그림 두 장으로: python3 -I tex.py 원본폴더 public/assets/tex
import sys, os, json; import numpy as np; from PIL import Image
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); S = 512
T = 'brown_mud_03 brown_mud_dry leafy_grass burned_ground_01 coast_land_rocks_01 cobblestone_floor_08 cobblestone_05 snow_02 mud_cracked_dry_03 rocky_trail volcanic_rock_tiles castle_wall_slates broken_wall medieval_wood bark_brown_02 aerial_rocks_02'.split()
A, B, mean = Image.new('RGB', (S * 4, S * 4)), Image.new('RGB', (S * 4, S * 4)), []
for i, n in enumerate(T):
    o = lambda k: Image.open(f'{src}/{n}_{k}.jpg').convert('RGB').resize((S, S), Image.LANCZOS); a, nr, d = o('diff'), np.array(o('nor_gl')), np.array(o('disp').convert('L')).astype(float); lo, hi = np.percentile(d, 2), np.percentile(d, 98); d = np.clip((d - lo) / max(1, hi - lo), 0, 1) * 255
    at = (i % 4 * S, i // 4 * S); A.paste(a, at); B.paste(Image.fromarray(np.dstack([nr[..., 0], nr[..., 1], d.astype(np.uint8)])), at); f = np.array(a) / 255.; f = np.where(f < .04045, f / 12.92, ((f + .055) / 1.055) ** 2.4); mean.append([round(float(x), 4) for x in f.mean((0, 1))])
A.save(f'{out}/albedo.webp', quality=84, method=6); B.save(f'{out}/normal.webp', quality=88, method=6); print(json.dumps(mean)); print([os.path.getsize(f'{out}/{x}.webp') for x in ('albedo', 'normal')])
