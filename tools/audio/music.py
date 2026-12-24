"""이 게임의 음악. 악보를 직접 쓰고 FluidR3로 연주한다. 곡마다 바탕(base)과 긴장(hot) 두 겹을 만들어
전투가 거세질수록 긴장 겹을 올린다. 쓰는 법: python3 tools/audio/music.py [곡이름...]"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from gm import SR, Song, loud, save, soft
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/audio')
K = dict(kick=36, rim=37, snare=38, clap=39, hat=42, ohat=46, ride=51, crash=49, tamb=54, bongH=60, bongL=61, conH=63, conL=64, shaker=70, wbH=76, wbL=77, tri=81, tomL=45, tomM=47)

# '팔자타령': 이 게임의 큰 가락. 굿거리(12/8) 장단
A = '5:2 6:1 1+:3 6:2 5:1 3:3|2:2 3:1 5:3 3:2 2:1 1:3|1:2 2:1 3:2 5:1 6:3 5:3|2:2 3:1 5:2 2:1 1:6'
A2 = '5:2 6:1 1+:3 6:2 5:1 3:3|2:2 3:1 5:3 3:2 2:1 1:3|1:2 2:1 3:2 5:1 6:3 5:3|6:2 1+:1 2+:2 6:1 1+:6'
B = '1+:3 1+:2 2+:1 3+:3 2+:2 1+:1|6:2 1+:1 6:2 5:1 5:6|6:2 5:1 6:2 1+:1 2+:3 1+:3|3+:2 2+:1 1+:2 6:1 5:6'
C = '6:3 3:3 6:2 1+:1 6:3|2+:3 1+:2 6:1 6:6|1+:2 6:1 4:3 5:2 3:1 1:3|2:2 3:1 5:3 7:2 6:1 5:3'
C2 = '6:3 3:3 6:2 1+:1 6:3|2+:3 1+:2 6:1 6:6|1+:2 2+:1 1+:3 7:2 6:1 5:3|1+:9 r:3'
HA, HA2, HB, HC, HC2 = '1,1 5,1 6,1 5,1', '1,1 5,1 6,1 4,1', '4,1 4,5 6,5 1,5', '6,6 2,6 4,1 5,5', '6,6 2,6 4,5 1,1'


def home():
    s = Song(0.205, 12, 67, 'major'); s.harmony(' '.join([HA, HA2, HB, HA2, HC, HC2, HB, HA2]))
    s.part('fl', 73, 92, 58, 60); s.part('cl', 71, 80, 74, 50); s.part('ob', 68, 78, 50, 55); s.part('mar', 12, 84, 84, 40); s.part('koto', 107, 74, 36, 50); s.part('tuba', 58, 88, 64, 30); s.part('str', 48, 46, 64, 70); s.part('dr', 0, 84, 64, 30, True); s.part('taiko', 116, 80, 64, 40)
    s.mel('koto', 0, A, 96); s.mel('fl', 4, A2, 92); s.mel('fl', 8, B, 94); s.mel('cl', 12, A2, 88, 0); s.mel('ob', 16, C, 88); s.mel('ob', 20, C2, 90); s.mel('fl', 24, B, 96); s.mel('cl', 24, B, 70, -1); s.mel('fl', 28, A2, 96); s.mel('koto', 28, A2, 78)
    s.bass('tuba', 'R--...5--...', None, 84, 31); s.comp('mar', '..x..x..x..x', None, 62, 67, 0.6); s.arp('koto', '0.12.10.12.1', range(4, 28), 50, 62); s.comp('str', 'x-----------', range(8, 32), 46, 60)
    s.drum('taiko', 45, 'X.....x..x..', None, 74); s.drum('dr', K['wbL'], '...x.x...x.x', None, 50); s.drum('dr', K['shaker'], 'x.ox.ox.ox.o', range(4, 32), 46); s.drum('dr', K['tri'], '...........x', range(3, 32, 4), 60)
    return s, ['fl', 'cl', 'ob', 'mar', 'koto', 'tuba', 'str', 'dr', 'taiko'], []


def story():
    s = Song(0.265, 12, 65, 'major'); s.harmony(' '.join([HA, HC, HA2, HC2])); s.part('box', 10, 92, 70, 70); s.part('piz', 45, 90, 50, 50); s.part('str', 48, 58, 64, 80); s.part('bs', 32, 80, 64, 40); s.part('cl', 71, 74, 58, 60)
    s.mel('box', 0, A, 84); s.mel('cl', 4, C, 72); s.mel('box', 8, A2, 84); s.mel('cl', 12, C2, 72); s.arp('piz', '0..1..2..1..', None, 60, 60); s.comp('str', 'x-----------', None, 44, 58); s.bass('bs', 'R-----5-----', None, 62, 36); return s, ['box', 'piz', 'str', 'bs', 'cl'], []


def region0():  # 푸른 고개: 시골 행진곡
    s = Song(60 / 126 / 4, 16, 60, 'major'); a, a2, b, c, c2 = '1,1 1,5 4,4 5,1', '1,1 1,5 4,4 5,1', '6,6 3,3 4,4 5,5', '1,4 1,5', '4,5 1,1'
    s.harmony(' '.join([a, a2, b, a2, c, c2, c, c2, b, a2]))
    m1 = '5:4 6:2 1+:2 6:4 5:4|3:4 5:2 3:2 2:8|4:4 5:2 6:2 1+:4 6:4|2:4 5:2 7-:2 1:8'; m2 = m1.rsplit('|', 1)[0] + '|2:2 3:2 5:2 7:2 1+:8'; mb = '6:4 1+:4 7:2 6:2 3:4|5:4 7:4 5:8|6:2 5:2 4:2 5:2 6:4 1+:4|2+:6 1+:2 7:4 5:4'; mc = '1+:2 1+:2 3+:4 2+:2 1+:2 6:4|5:2 5:2 1+:4 7:8|6:2 1+:2 4+:4 3+:2 2+:2 7:4|1+:12 r:4'
    s.part('fl', 73, 92, 56, 50); s.part('cl', 71, 78, 72, 45); s.part('wh', 78, 74, 60, 70); s.part('banjo', 105, 74, 88, 30); s.part('tuba', 58, 88, 64, 25); s.part('mar', 12, 70, 40, 40); s.part('dr', 0, 80, 64, 30, True)
    s.mel('cl', 0, m1, 90); s.mel('fl', 4, m2, 92, 1); s.mel('cl', 4, m2, 74); s.mel('fl', 8, mb, 90, 1); s.mel('fl', 12, m2, 94, 1); s.mel('wh', 16, mc, 88, 1); s.mel('wh', 20, mc, 92, 1); s.mel('mar', 20, mc, 78); s.mel('cl', 24, mb, 90); s.mel('fl', 24, mb, 78, 1); s.mel('fl', 28, m2, 96, 1); s.mel('cl', 28, m2, 80)
    s.arp('banjo', '0.1.2.1.3.2.1.2.', None, 58, 62); s.bass('tuba', 'R---..5---..R.5.'[:16], None, 84, 36); s.drum('dr', K['wbH'], '....x.......x.x.', None, 44); s.drum('dr', K['shaker'], 'x.o.x.o.x.o.x.o.', None, 46); s.drum('dr', K['kick'], 'x.......x.......', None, 62)
    s.part('sn', 0, 84, 64, 35, True); s.part('tk', 116, 92, 64, 40); s.part('tb', 57, 70, 80, 45); s.part('st', 48, 66, 44, 55)
    s.drum('sn', K['snare'], '..o.X.oo..o.X.oo', None, 52); s.drum('sn', K['hat'], 'x.x.x.x.x.x.x.x.', None, 40); s.drum('sn', K['crash'], 'x...............', range(0, 32, 8), 62); s.drum('tk', 43, 'X..x..x.X..x..x.', None, 72); s.comp('tb', 'X--...x.X--...x.', None, 60, 55, 0.7); s.arp('st', '0101212101012121', None, 52, 67, 0.7)
    return s, ['fl', 'cl', 'wh', 'banjo', 'tuba', 'mar', 'dr'], ['sn', 'tk', 'tb', 'st']


def region1():  # 사막 야시장: 흥정하는 가락
    s = Song(60 / 116 / 4, 16, 64, 'phrdom'); a, b, c = '1 2,1 1 2,1', '7 1 2 2,1', '1 7 2 1'; s.harmony(' '.join([a, a, b, a, c, c, b, a]))
    ma = '1:6 2:2 3:4 2:2 1:2|4:4 3:2 2:2 3:8|5:6 6:2 5:4 4:2 3:2|4:2 3:2 2:4 1:8'; mb = '7:6 1+:2 7:4 6:2 5:2|5:4 6:2 5:2 3:8|6:6 7:2 6:4 5:2 4:2|4:2 3:2 2:4 1:8'; mc = '1+:2 1+:2 r:2 7:2 1+:4 5:4|7:2 7:2 r:2 6:2 7:4 4:4|6:2 6:2 r:2 5:2 6:4 2:4|3:4 2:4 1:8'
    s.part('sh', 106, 92, 52, 45); s.part('ob', 68, 82, 74, 60); s.part('cl', 71, 78, 60, 50); s.part('bs', 32, 96, 64, 25); s.part('piz', 45, 82, 84, 45); s.part('dr', 0, 88, 64, 30, True); s.part('sit', 104, 44, 40, 60)
    s.mel('sh', 0, ma, 96); s.mel('sh', 4, ma, 92); s.mel('ob', 4, ma, 74); s.mel('ob', 8, mb, 90); s.mel('sh', 12, ma, 96); s.mel('cl', 16, mc, 88); s.mel('sh', 20, mc, 90); s.mel('cl', 20, mc, 80); s.mel('ob', 24, mb, 92); s.mel('sh', 28, ma, 98); s.mel('ob', 28, ma, 78)
    s.bass('bs', 'R..R..5.R..5..R.', None, 86, 33); s.comp('piz', '..x...x...x...x.', None, 62, 64, 0.5); s.comp('sit', 'x---------------', None, 50, 52); s.drum('dr', K['conL'], 'X.......X.......', None, 66); s.drum('dr', K['bongH'], '..x...x.....x.oo', None, 58); s.drum('dr', K['tamb'], '....x.......x...', None, 46)
    s.part('tk', 116, 94, 64, 40); s.part('d2', 0, 84, 64, 30, True); s.part('st', 48, 74, 44, 55); s.part('br', 61, 64, 82, 45)
    s.drum('tk', 41, 'X..X..x.X..X..xx', None, 72); s.drum('d2', K['clap'], '....X.......X...', None, 54); s.drum('d2', K['hat'], 'x.xxx.xxx.xxx.xx', None, 38); s.arp('st', '0.0121.10.0121.1', None, 58, 64, 0.6); s.comp('br', 'X.....X.........', None, 64, 58, 0.8)
    return s, ['sh', 'ob', 'cl', 'bs', 'piz', 'dr', 'sit'], ['tk', 'd2', 'st', 'br']


def region2():  # 버섯 늪: 상담원 연결을 기다리는 통화 대기 음악
    s = Song(60 / 122 / 4, 16, 65, 'major'); a, a2, b = '1maj7 6m7 2m7 57', '1maj7 6m7 2m7,57 1maj7', '4maj7 3m7 2m7 57'; s.harmony(' '.join([a, a2, b, a2, b, a2]))
    ma = '5:6 3:2 5:4 7:4|6:6 5:2 3:8|4:6 2:2 4:4 6:4|5:6 4:2 2:8'; m2 = '5:6 3:2 5:4 7:4|6:6 5:2 3:8|4:4 6:4 5:4 2:4|3:12 r:4'; mb = '6:6 1+:2 3+:4 1+:4|7:6 5:2 3:8|4:4 5:2 6:2 1+:4 6:4|7:6 6:2 5:8'
    s.part('vib', 11, 96, 58, 60); s.part('fl', 73, 78, 74, 60); s.part('ep', 4, 74, 46, 45); s.part('gt', 24, 84, 84, 40); s.part('bs', 32, 96, 64, 25); s.part('dr', 0, 78, 64, 25, True); s.part('oc', 79, 70, 60, 70); s.part('tel', 124, 40, 90, 60)
    s.mel('vib', 0, ma, 88); s.mel('vib', 4, m2, 88); s.mel('fl', 8, mb, 86); s.mel('vib', 12, m2, 90); s.mel('oc', 16, mb, 84); s.mel('vib', 16, mb, 64); s.mel('fl', 20, m2, 86); s.mel('vib', 20, m2, 72)
    s.bass('bs', 'R--.--5-R--.--5-'.replace('.', '-'), None, 82, 33); s.comp('gt', 'x..x..x...x..x..', None, 58, 62, 0.8); s.comp('ep', 'x---------------', None, 48, 60); s.drum('dr', K['rim'], 'x..x..x...x..x..', None, 48); s.drum('dr', K['shaker'], 'xoxoxoxoxoxoxoxo', None, 40); s.drum('dr', K['kick'], 'x..xx..xx..xx..x', None, 40); s.note('tel', 11 * 16 + 8, 6, 72, 40)
    s.part('tk', 116, 88, 64, 40); s.part('d2', 0, 86, 64, 30, True); s.part('br', 61, 72, 82, 45); s.part('sx', 66, 60, 44, 45)
    s.drum('d2', K['conL'], 'x..x..x.x.x...x.', None, 60); s.drum('d2', K['conH'], '..o.xo.o.o.xo.xo', None, 54); s.drum('d2', K['snare'], '....x.......x..o', None, 46); s.drum('tk', 43, 'X.....x.X...x...', None, 70); s.comp('br', 'X..x......X.x...', None, 62, 62, 0.7); s.comp('sx', '......x-......x-', None, 56, 55)
    return s, ['vib', 'fl', 'ep', 'gt', 'bs', 'dr', 'oc', 'tel'], ['tk', 'd2', 'br', 'sx']


def region3():  # 눈보라 능선: 방울 달린 썰매
    s = Song(0.172, 12, 69, 'minor'); a, a2, b = '1,1 6,6 3,3 7,7', '1,1 6,6 3,3 5M,1', '6,6 3,3 4,4 5M,5M'; s.harmony(' '.join([a, a2, b, a2, a, a2, b, b, a, a2]))
    ma = '1:2 2:1 3:3 5:2 4:1 3:3|3:3 1:2 2:1 3:6|5:2 4:1 5:3 7:2 5:1 3:3|4:2 3:1 2:3 2:6'; m2 = '1:2 2:1 3:3 5:2 4:1 3:3|3:3 1:2 2:1 3:6|5:2 4:1 5:3 7:2 5:1 3:3|5:2 4:1 2:3 1:6'; mb = '6:3 1+:3 6:2 5:1 6:3|5:3 7:3 5:6|4:2 5:1 6:3 1+:2 6:1 4:3|5:6 2+:3 5:3'
    s.part('cel', 8, 100, 58, 60); s.part('gl', 9, 74, 78, 60); s.part('hp', 46, 84, 40, 55); s.part('str', 48, 60, 64, 75); s.part('hn', 60, 84, 72, 65); s.part('bs', 45, 88, 60, 40); s.part('dr', 0, 76, 64, 40, True); s.part('fl', 73, 78, 54, 65)
    s.mel('cel', 0, ma, 92); s.mel('cel', 4, m2, 92); s.mel('hn', 8, mb, 86, -1); s.mel('gl', 12, m2, 76); s.mel('cel', 12, m2, 88); s.mel('fl', 16, ma, 86); s.mel('fl', 20, m2, 88); s.mel('hn', 24, mb, 88, -1); s.mel('fl', 28, mb, 84); s.mel('cel', 28, mb, 74); s.mel('cel', 32, ma, 94); s.mel('gl', 32, ma, 70); s.mel('cel', 36, m2, 94); s.mel('fl', 36, m2, 78)
    s.arp('hp', '012321012321', None, 56, 60); s.comp('str', 'x-----------', None, 50, 60); s.bass('bs', 'R..5..R..5..', None, 78, 33); s.drum('dr', K['tamb'], 'x..x..x..x..', None, 42); s.drum('dr', K['tri'], 'x.....o.....', None, 48); s.drum('dr', K['shaker'], 'xooxooxooxoo', None, 34)
    s.part('tk', 116, 94, 64, 45); s.part('d2', 0, 86, 64, 35, True); s.part('st', 48, 74, 44, 55); s.part('tb', 57, 66, 82, 50)
    s.drum('tk', 41, 'X..x.xX..x.x', None, 72); s.drum('d2', K['snare'], '...X.o...X.o', None, 50); s.drum('d2', K['crash'], 'x...........', range(0, 40, 8), 58); s.arp('st', '010121010121', None, 60, 69, 0.7); s.comp('tb', 'X-----x-----', None, 60, 53)
    return s, ['cel', 'gl', 'hp', 'str', 'hn', 'bs', 'dr', 'fl'], ['tk', 'd2', 'st', 'tb']


def region4():  # 연체자 묘지: 뼈다귀 탱고
    s = Song(60 / 110 / 4, 16, 62, 'minor'); a, b = '1 4 5M 1', '6 3 4 5M'; s.harmony(' '.join([a, a, b, a, b, a, a]))
    ma = '5:3 5:1 5:2 4:2 3:4 1:4|4:3 4:1 4:2 3:2 4:4 6:4|5:3 5:1 5:2 6:2 5:4 2:4|3:4 2:4 1:8'; m2 = ma.rsplit('|', 1)[0] + '|5:2 4:2 3:2 2:2 1:8'; mb = '6:6 5:2 6:4 1+:4|7:6 6:2 5:8|6:6 5:2 4:4 6:4|5:12 r:4'
    s.part('cl', 71, 90, 56, 50); s.part('xy', 13, 84, 76, 45); s.part('acc', 21, 72, 64, 50); s.part('piz', 45, 86, 84, 45); s.part('bs', 32, 98, 64, 25); s.part('ch', 52, 54, 64, 80); s.part('dr', 0, 78, 64, 35, True)
    s.mel('cl', 0, ma, 92); s.mel('cl', 4, m2, 90); s.mel('xy', 4, m2, 78, 1); s.mel('acc', 8, mb, 90, 1); s.mel('xy', 12, m2, 88, 1); s.mel('acc', 16, mb, 88, 1); s.mel('cl', 16, mb, 72); s.mel('cl', 20, ma, 92); s.mel('xy', 24, m2, 84, 1); s.mel('cl', 24, m2, 88)
    s.bass('bs', 'R..R..5.R..R..5.', None, 86, 33); s.comp('piz', '....x.......x.x.', None, 66, 62, 0.5); s.comp('ch', 'x---------------', None, 46, 60); s.drum('dr', K['wbL'], 'x..x..x.x..x..x.', None, 46); s.drum('dr', K['wbH'], '....x.......x...', None, 48); s.drum('dr', K['shaker'], '..x...x...x...x.', None, 40)
    s.part('tk', 116, 94, 64, 45); s.part('d2', 0, 86, 64, 35, True); s.part('st', 48, 76, 44, 55); s.part('tb', 57, 68, 82, 50)
    s.drum('tk', 41, 'X..X..x.X..X..xx', None, 72); s.drum('d2', K['snare'], '..o.X..o..o.X.oo', None, 48); s.drum('d2', K['hat'], 'x.x.x.x.x.x.x.x.', None, 38); s.arp('st', '0.0.1.0.2.1.0.1.', None, 62, 62, 0.6); s.comp('tb', 'X..X..x.........', None, 62, 53, 0.8)
    return s, ['cl', 'xy', 'acc', 'piz', 'bs', 'ch', 'dr'], ['tk', 'd2', 'st', 'tb']


def region5():  # 마왕 캐피탈 본사: 출근 행진
    s = Song(60 / 136 / 4, 16, 60, 'minor'); a, a2, b = '1 6 4 5M', '1 6 4 5M,1', '1 7 6 5M'; s.harmony(' '.join([a, a2, b, b, a, a2, b, a2]))
    ma = '1:4 1:2 1:2 3:4 2:2 1:2|1+:6 7:2 6:8|4:4 4:2 4:2 6:4 5:2 4:2|5:6 4:2 2:8'; m2 = ma.rsplit('|', 1)[0] + '|5:4 2:4 1:8'; mb = '5:4 7:2 1+:2 7:4 5:4|4:4 5:2 4:2 2:8|3:4 4:2 5:2 1+:4 6:4|5:12 r:4'
    s.part('tb', 57, 92, 56, 45); s.part('hn', 60, 80, 76, 55); s.part('org', 19, 62, 64, 70); s.part('tp', 56, 72, 70, 50); s.part('slap', 36, 92, 64, 20); s.part('tim', 47, 92, 64, 45); s.part('dr', 0, 84, 64, 30, True); s.part('cl', 71, 74, 48, 45)
    s.mel('tb', 0, ma, 94, -1); s.mel('tb', 4, m2, 94, -1); s.mel('hn', 4, m2, 80); s.mel('org', 8, mb, 92); s.mel('tp', 12, mb, 84); s.mel('org', 12, mb, 78); s.mel('tb', 16, ma, 96, -1); s.mel('cl', 16, ma, 82); s.mel('tb', 20, m2, 96, -1); s.mel('cl', 20, m2, 84); s.mel('tp', 24, mb, 88); s.mel('hn', 24, mb, 80); s.mel('tb', 28, m2, 98, -1); s.mel('hn', 28, m2, 86)
    s.bass('slap', 'R.R..R.5R.R..5R.', None, 84, 36); s.comp('org', 'x-------x-------', None, 40, 60); s.drum('tim', 48, 'x.......x...x...', None, 70); s.drum('dr', K['kick'], 'x.......x.......', None, 70); s.drum('dr', K['snare'], '....x.......x...', None, 50); s.drum('dr', K['hat'], 'x.x.x.x.x.x.x.x.', None, 40)
    s.part('gt', 30, 50, 44, 30); s.part('tk', 116, 96, 64, 45); s.part('d2', 0, 90, 64, 35, True); s.part('st', 48, 78, 84, 55)
    s.comp('gt', 'x.xx..x.x.xx..x.', None, 66, 48, 0.6); s.drum('tk', 41, 'X..x..X.X..x..Xx', None, 76); s.drum('d2', K['crash'], 'x...............', range(0, 32, 4), 60); s.drum('d2', K['snare'], '..o...oo..o...oo', None, 56); s.arp('st', '0120120101201201', None, 66, 67, 0.6)
    return s, ['tb', 'hn', 'org', 'tp', 'slap', 'tim', 'dr', 'cl'], ['gt', 'tk', 'd2', 'st']


def boss():  # 팔자타령을 단조로 뒤집은 싸움 곡
    s = Song(60 / 150 / 4, 16, 67, 'minor'); a, b, c = '1 6 4 5M', '6 7 3 5M', '1 1 6 5M'; s.harmony(' '.join([a, a, b, a, c, c, b, a]))
    ma = '5:4 7:2 1+:2 7:4 5:4|3:4 5:2 3:2 1:8|4:4 6:2 1+:2 6:4 4:4|5:8 2:4 5:4'; mb = '1+:6 2+:2 3+:8|2+:6 1+:2 7:8|7:4 5:2 7:2 3+:4 2+:4|2+:12 r:4'; mc = '1:2 1:2 r:2 3:2 r:2 1:2 4:2 3:2|1:2 1:2 r:2 3:2 r:2 5:2 4:2 3:2|6:2 6:2 r:2 5:2 r:2 3:2 1:2 3:2|5:2 5:2 r:2 5:2 2:4 5:4'
    s.part('tp', 56, 84, 58, 50); s.part('hn', 60, 92, 74, 55); s.part('st', 48, 84, 44, 55); s.part('tb', 57, 84, 84, 45); s.part('bs', 33, 96, 64, 20); s.part('ch', 52, 66, 64, 75); s.part('tk', 116, 100, 64, 45); s.part('dr', 0, 92, 64, 30, True); s.part('gt', 30, 48, 40, 30); s.part('sh', 106, 76, 80, 40)
    s.mel('hn', 0, ma, 96, -1); s.mel('tp', 4, ma, 92); s.mel('hn', 4, ma, 84, -1); s.mel('tp', 8, mb, 92); s.mel('ch', 8, mb, 80); s.mel('tp', 12, ma, 94); s.mel('sh', 16, mc, 98); s.mel('tb', 16, mc, 88, -1); s.mel('sh', 20, mc, 98); s.mel('tb', 20, mc, 92, -1); s.mel('hn', 20, mc, 80); s.mel('tp', 24, mb, 96); s.mel('ch', 24, mb, 84); s.mel('tp', 28, ma, 98); s.mel('hn', 28, ma, 92, -1)
    s.arp('st', '0101210101012101', None, 64, 67, 0.6); s.bass('bs', 'R.RR.RR.R.RR.R5.', None, 88, 31); s.comp('gt', 'x..x..x.x..x..x.', None, 64, 50, 0.6); s.comp('ch', 'x---------------', list(range(0, 8)) + list(range(12, 24)), 52, 62)
    s.drum('tk', 41, 'X..x..X.x.X..xXx', None, 80); s.drum('dr', K['kick'], 'x..x..x.x..x..x.', None, 76); s.drum('dr', K['snare'], '....X..o....X.oo', None, 66); s.drum('dr', K['hat'], 'x.x.x.x.x.x.x.x.', None, 46); s.drum('dr', K['crash'], 'X...............', range(0, 32, 4), 62)
    return s, ['tp', 'hn', 'st', 'tb', 'bs', 'ch', 'tk', 'dr', 'gt', 'sh'], []


SONGS = dict(home=home, story=story, region0=region0, region1=region1, region2=region2, region3=region3, region4=region4, region5=region5, boss=boss)


def build(name):
    s, base, hot = SONGS[name](); x = s.render(base, True); y = s.render(hot, True) * 0.8 if hot else None
    mix = x + y if hot else x; g = 10 ** ((-17.5 - loud(mix)) / 20); os.makedirs(OUT, exist_ok=True); save(f'{OUT}/m-{name}.ogg', soft(x * g), '72k')
    if hot: save(f'{OUT}/m-{name}-hot.ogg', soft(y * g), '64k')
    # 가락이 센박에서 화음과 어울리는 비율
    ok = n = 0
    for p in s.parts.values():
        for (a, d, pitch, v) in p['ev']:
            low = p['prog'] in (32, 33, 36, 58)
            if p['drum'] or p['prog'] in (116, 47) or not (low or (d >= 1.5 and v >= 70 and a % (s.steps / 2) == 0)): continue
            r, q = s.at(int(a // s.steps), a % s.steps); n += 1; ok += (pitch - r) % 12 in [z % 12 for z in q]
    return name, round(s.seconds(), 6), bool(hot), round(float(np.abs(mix * g).max()), 2), round(ok / max(1, n), 2)


if __name__ == '__main__':
    want = sys.argv[1:] or list(SONGS); meta = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/data/music.gen.json'); old = json.load(open(meta)) if os.path.exists(meta) else {}
    with ProcessPoolExecutor(4) as ex:
        for n, sec, hot, peak, fit in ex.map(build, want): old[n] = dict(sec=sec, hot=hot); print(f'{n:9} {sec:6.1f}s  peak {peak}  화음과 맞는 센박 {fit:.0%}')
    json.dump(dict(sorted(old.items())), open(meta, 'w'), indent=1)
