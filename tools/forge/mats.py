# 재질표. 게임에는 색, 거칠기, 금속성, 빛남을 정점에 구워 넣고, 초상화는 같은 표로 Cycles 재질을 만든다.
# (종류, 기본색, 거칠기, 금속성, 빛남)
BASE = {
 'skin': ('skin', '#b98a6d', .55, 0, 0), 'hair': ('hair', '#3a2a20', .6, 0, 0), 'fur': ('fur', '#5b4a3a', .9, 0, 0), 'bone': ('bone', '#b9ab8c', .65, 0, 0),
 'mail': ('mail', '#5c6268', .5, .9, 0), 'steel': ('metal', '#8d949c', .38, 1, 0), 'steel2': ('metal', '#5e656d', .45, 1, 0), 'dark': ('metal', '#2e3136', .5, 1, 0), 'brass': ('metal', '#a8803e', .38, 1, 0), 'gold': ('metal', '#c99a3a', .28, 1, 0), 'rust': ('rust', '#7a4a30', .8, .4, 0), 'blood': ('metal', '#7d2a26', .4, .9, 0),
 'leather': ('leather', '#4a3426', .62, 0, 0), 'leather2': ('leather', '#362820', .66, 0, 0), 'sole': ('leather', '#1d1714', .8, 0, 0), 'wood': ('wood', '#5d4430', .75, 0, 0),
 'cloth1': ('cloth', '#6d2a26', .9, 0, 0), 'cloth2': ('cloth', '#37393f', .92, 0, 0), 'cloth3': ('cloth', '#8a7a5a', .9, 0, 0), 'wax': ('cloth', '#8e1f1c', .4, 0, 0),
 'void': ('void', '#050506', 1, 0, 0), 'glass': ('glass', '#1a2622', .1, .2, .15), 'glow': ('glow', '#ff8a3a', .5, 0, 1)}
def table(pal):
    t = dict(BASE)
    for k, v in (pal or {}).items():
        b = t.get(k, BASE['cloth1']); t[k] = (b[0], v, *b[2:]) if isinstance(v, str) else tuple(v)
    return t
def rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
def lin(c): return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
