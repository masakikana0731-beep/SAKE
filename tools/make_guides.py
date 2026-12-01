#!/usr/bin/env python3
"""看板キャラの要望書に付ける、棒人間の線画（6場面×5コマ）と一覧画像を作る。

  python tools/make_guides.py   → docs/character-request/guides/*.png と guides-sheet.png
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

W, H = 768, 1152
S = 2  # 2倍で描いて縮小（線をなめらかに）
LW = 9
OUT = Path(__file__).resolve().parent.parent / 'docs' / 'character-request'
GUIDES = OUT / 'guides'

# 基準の位置（全コマ共通。動くのは頭・顔・腕だけ）
HEAD = (384, 330)
HR = 120
NECK = (384, 455)
SHOULDER_Y = 520
SL, SR = (250, SHOULDER_Y), (518, SHOULDER_Y)
HIP = (384, 1000)

DOWN_L = [(222, 760), (238, 960)]
DOWN_R = [(546, 760), (530, 960)]


def frame(**k):
    base = dict(tilt=0, dy=0, eyes='open', mouth='smile', L=DOWN_L, R=DOWN_R, prop=None, mark=None, wink_side='R')
    base.update(k)
    return base


SCENES = {
    'normal': [
        frame(),
        frame(eyes='half'),
        frame(eyes='closed'),
        frame(tilt=9),
        frame(tilt=4),
    ],
    'happy': [
        frame(),
        frame(mouth='open'),
        frame(mouth='open', eyes='happy', L=[(190, 640), (170, 470)], R=[(578, 640), (598, 470)]),
        frame(mouth='open', eyes='happy', dy=-34, L=[(180, 520), (150, 330)], R=[(588, 520), (618, 330)], mark='joy'),
        frame(mouth='open', eyes='happy', L=[(200, 680), (190, 520)], R=[(568, 680), (578, 520)]),
    ],
    'wink': [
        frame(),
        frame(eyes='halfR'),
        frame(eyes='wink'),
        frame(eyes='wink', R=[(600, 640), (560, 470)]),
        frame(eyes='wink', tilt=-6, R=[(610, 560), (540, 330)], prop='peace'),
    ],
    'surprised': [
        frame(mouth='flat'),
        frame(eyes='wide', mouth='flat'),
        frame(eyes='wide', mouth='o', dy=-40, L=[(170, 700), (130, 640)], R=[(598, 700), (638, 640)]),
        frame(eyes='wide', mouth='O', dy=-20, L=[(200, 650), (250, 450)], R=[(568, 650), (518, 450)]),
        frame(eyes='wide', mouth='O', L=[(200, 650), (250, 450)], R=[(568, 650), (518, 450)], mark='!'),
    ],
    'sleepy': [
        frame(eyes='half', mouth='flat'),
        frame(eyes='closed', mouth='flat', dy=24, tilt=12, mark='z'),
        frame(eyes='closed', mouth='yawn', tilt=-4, R=[(560, 620), (440, 440)]),
        frame(eyes='rub', mouth='flat', R=[(590, 600), (470, 330)]),
        frame(eyes='half', mouth='flat'),
    ],
    'cheers': [
        frame(R=[(560, 760), (500, 820)], prop='cup'),
        frame(R=[(590, 700), (470, 640)], prop='cup'),
        frame(R=[(610, 600), (560, 480)], prop='cup'),
        frame(mouth='open', R=[(620, 460), (620, 250)], prop='cup'),
        frame(mouth='open', eyes='happy', R=[(620, 460), (620, 250)], prop='cup', mark='sparkle'),
    ],
}


def rot(p, c, deg):
    a = math.radians(deg)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a))


def draw_frame(f):
    im = Image.new('RGB', (W * S, H * S), 'white')
    d = ImageDraw.Draw(im)
    s = lambda p: (p[0] * S, p[1] * S)
    line = lambda pts, w=LW: d.line([s(p) for p in pts], fill='black', width=w * S, joint='curve')

    def dot(p, r):
        d.ellipse([s((p[0] - r, p[1] - r)), s((p[0] + r, p[1] + r))], fill='black')

    dy = f['dy']
    hc = (HEAD[0], HEAD[1] + dy)
    T = lambda p: rot((p[0], p[1] + dy), hc, f['tilt'])  # 頭の中の点（かしげ・上下）

    # 体（胴・肩・腰）
    neck = (NECK[0], NECK[1] + dy)
    sl, sr = (SL[0], SL[1] + dy), (SR[0], SR[1] + dy)
    line([T((384, HEAD[1] + HR)), neck])
    line([sl, sr])
    line([neck, (HIP[0], HIP[1] + dy * 0.3)])
    line([(300, 1000 + dy * 0.3), (468, 1000 + dy * 0.3)])
    # 腕（肩→ひじ→手）
    for sh, arm in ((sl, f['L']), (sr, f['R'])):
        el, hand = [(x, y + dy) for x, y in arm]
        line([sh, el, hand])
        dot(hand, 16)
    # 頭
    r = HR * S
    cx, cy = s(hc)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline='black', width=LW * S)

    # 目
    def eye(x, kind):
        p = T((x, HEAD[1] - 18))
        if kind == 'open':
            dot(p, 13)
        elif kind == 'wide':
            d.ellipse([s((p[0] - 24, p[1] - 24)), s((p[0] + 24, p[1] + 24))], outline='black', width=6 * S)
            dot(p, 8)
        elif kind == 'half':
            line([(p[0] - 20, p[1]), (p[0] + 20, p[1])], 7)
            dot((p[0], p[1] + 6), 8)
        elif kind == 'closed':
            line([(p[0] - 20, p[1] + 4), (p[0], p[1] + 10), (p[0] + 20, p[1] + 4)], 7)
        elif kind == 'happy':
            line([(p[0] - 20, p[1] + 6), (p[0], p[1] - 10), (p[0] + 20, p[1] + 6)], 7)
        elif kind == 'rub':
            line([(p[0] - 20, p[1] + 4), (p[0] + 20, p[1] + 4)], 7)

    e = f['eyes']
    left = {'wink': 'open', 'halfR': 'open', 'rub': 'half'}.get(e, e)
    right = {'wink': 'closed', 'halfR': 'half', 'rub': 'rub'}.get(e, e)
    eye(338, left)
    eye(430, right)

    # 口
    m = T((384, HEAD[1] + 50))
    mx, my = m
    if f['mouth'] == 'smile':
        line([(mx - 28, my - 6), (mx, my + 10), (mx + 28, my - 6)], 7)
    elif f['mouth'] == 'open':
        d.chord([s((mx - 30, my - 20)), s((mx + 30, my + 26))], 0, 180, outline='black', width=7 * S)
        line([(mx - 30, my + 3), (mx + 30, my + 3)], 7)
    elif f['mouth'] == 'flat':
        line([(mx - 20, my), (mx + 20, my)], 7)
    elif f['mouth'] == 'o':
        d.ellipse([s((mx - 12, my - 12)), s((mx + 12, my + 14))], outline='black', width=6 * S)
    elif f['mouth'] == 'O':
        d.ellipse([s((mx - 20, my - 20)), s((mx + 20, my + 26))], outline='black', width=7 * S)
    elif f['mouth'] == 'yawn':
        d.ellipse([s((mx - 26, my - 24)), s((mx + 26, my + 34))], outline='black', width=7 * S)

    # 小物・記号
    hand_r = (f['R'][1][0], f['R'][1][1] + dy)
    if f['prop'] == 'cup':  # おちょこ
        x, y = hand_r
        d.polygon([s((x - 50, y - 74)), s((x + 50, y - 74)), s((x + 28, y - 18)), s((x - 28, y - 18))], outline="black", width=7 * S)
    if f['prop'] == 'peace':  # ピース
        x, y = hand_r
        line([(x - 6, y - 12), (x - 26, y - 70)], 7)
        line([(x + 6, y - 12), (x + 22, y - 72)], 7)
    if f['mark'] == '!':
        line([(600, 120), (590, 220)], 10)
        dot((586, 254), 9)
    if f['mark'] == 'z':
        for (x, y, k) in ((560, 200, 1.0), (620, 140, 0.7)):
            line([(x, y), (x + 40 * k, y), (x, y + 40 * k), (x + 40 * k, y + 40 * k)], 6)
    if f['mark'] in ('sparkle', 'joy'):
        for (x, y) in ((150, 180), (640, 120), (680, 360)):
            line([(x - 22, y), (x + 22, y)], 6)
            line([(x, y - 22), (x, y + 22)], 6)
    return im.resize((W, H), Image.LANCZOS)


def main():
    GUIDES.mkdir(parents=True, exist_ok=True)
    thumbs = []
    for scene, frames in SCENES.items():
        row = []
        for i, f in enumerate(frames, 1):
            im = draw_frame(f)
            im.save(GUIDES / f'{scene}_{i:02d}.png', optimize=True)
            row.append(im)
        thumbs.append((scene, row))
    # 一覧（場面ごとに1行）
    tw, th, pad, lab = 160, 240, 12, 150
    sheet = Image.new('RGB', (lab + 5 * (tw + pad) + pad, len(thumbs) * (th + pad) + pad), '#f3ebe5')
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype('DejaVuSans.ttf', 22)
    except OSError:
        font = ImageFont.load_default()
    for r, (scene, row) in enumerate(thumbs):
        y = pad + r * (th + pad)
        d.text((14, y + th // 2 - 12), scene, fill='black', font=font)
        for c, im in enumerate(row):
            x = lab + pad + c * (tw + pad)
            sheet.paste(im.resize((tw, th), Image.LANCZOS), (x, y))
            d.rectangle([x, y, x + tw - 1, y + th - 1], outline='#b9ada4')
            d.text((x + 6, y + 4), f'{c + 1:02d}', fill='#888888', font=font)
    sheet.save(OUT / 'guides-sheet.png', optimize=True)
    print('ok', len(list(GUIDES.glob('*.png'))), 'guides')


if __name__ == '__main__':
    main()
