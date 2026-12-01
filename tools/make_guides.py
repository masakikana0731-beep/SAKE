#!/usr/bin/env python3
"""看板キャラの要望書に付ける、棒人間の線画（6場面×5コマ）と一覧画像を作る。

  python tools/make_guides.py   → docs/character-request/guides/*.png と guides-sheet.png

ポーズは SCENES に書く。腕は「手をどこに置くか」を指定すると、ひじの位置は自動で決まる。
  手の位置: ('head'|'chest'|'hip', dx, dy) で体の部位からのずれ、または (x, y) で画面の位置
  手の形  : dot（ふつう）/ fist（グー）/ open（パー）/ peace（ピース）/ cup（おちょこ）
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

W, H = 768, 1152
S = 2  # 2倍で描いて縮小（線をなめらかに）
LW = 9
OUT = Path(__file__).resolve().parent.parent / 'docs' / 'character-request'
GUIDES = OUT / 'guides'

HIP = (384, 880)       # 腰の中心（基準）
TORSO = 330            # 腰〜首の付け根
NECK = 40
HR = 112               # 頭の半径
SHOULDER = 122         # 肩幅の半分
UPPER, FORE = 185, 165 # 上腕・前腕
PELVIS = 66
THIGH = 330


def P(**k):
    base = dict(lean=0, dy=0, tilt=0, turn=0, eyes='open', mouth='smile', brows='calm', mark=None,
                L=((240, 900), 'out', 'dot'), R=((528, 900), 'out', 'dot'), legs=(-4, 4))
    base.update(k)
    return base


HIP_L = ('hip', -112, -18)  # 腰に手（左）
HIP_R = ('hip', 112, -18)
REST_L = ((236, 905), 'out', 'dot')
REST_R = ((532, 905), 'out', 'dot')

SCENES = {
    # ふだん：腰に手を当てて、まばたき → 首をかしげて小さく手をふる
    'normal': [
        P(lean=3, tilt=-3, L=(HIP_L, 'out', 'fist'), R=REST_R),
        P(lean=3, tilt=-3, eyes='half', L=(HIP_L, 'out', 'fist'), R=REST_R),
        P(lean=3, tilt=0, eyes='closed', L=(HIP_L, 'out', 'fist'), R=REST_R),
        P(lean=5, tilt=10, turn=12, L=(HIP_L, 'out', 'fist'), R=(('head', 205, 20), 'out', 'open')),
        P(lean=4, tilt=7, turn=8, L=(HIP_L, 'out', 'fist'), R=(('head', 225, -45), 'out', 'open')),
    ],
    # 喜ぶ：胸の前でガッツポーズ → しゃがんでためる → 両手を上げてジャンプ → 両手を広げて着地
    'happy': [
        P(L=REST_L, R=REST_R),
        P(mouth='open', L=(('chest', -55, 70), 'out', 'fist'), R=(('chest', 55, 70), 'out', 'fist')),
        P(dy=28, mouth='open', eyes='happy', tilt=-4, L=(('chest', -178, -250), 'out', 'fist'), R=(('chest', 178, -250), 'out', 'fist'), legs=(-9, 9)),
        P(dy=-62, mouth='open', eyes='happy', tilt=-7, brows='up', L=(('head', -175, -175), 'out', 'open'), R=(('head', 175, -175), 'out', 'open'), legs=(-14, 14), mark='sparkle'),
        P(lean=-5, tilt=5, eyes='happy', L=(('hip', -235, -70), 'down', 'open'), R=(('hip', 235, -70), 'down', 'open'), legs=(-7, 7)),
    ],
    # ウインク：前かがみになりながら、右手を目元に持っていってピース
    'wink': [
        P(L=(HIP_L, 'out', 'fist'), R=REST_R),
        P(lean=7, tilt=-6, L=(HIP_L, 'out', 'fist'), R=(('chest', 175, -235), 'out', 'fist')),
        P(lean=9, tilt=-8, eyes='halfR', L=(HIP_L, 'out', 'fist'), R=(('head', 150, 45), 'out', 'fist')),
        P(lean=11, tilt=-10, turn=-8, eyes='wink', mouth='open', L=(HIP_L, 'out', 'fist'), R=(('head', 92, -5), 'out', 'peace')),
        P(lean=12, tilt=-13, turn=-10, eyes='wink', L=(HIP_L, 'out', 'fist'), R=(('head', 86, -18), 'out', 'peace'), legs=(-2, 8), mark='sparkle'),
    ],
    # びっくり：目を見開く → 後ろに飛びのいて両手を開く → 両手をほおに当てて「！」
    'surprised': [
        P(mouth='flat', L=REST_L, R=REST_R),
        P(mouth='flat', eyes='wide', brows='up', L=((226, 830), 'out', 'dot'), R=((542, 830), 'out', 'dot')),
        P(dy=-48, lean=-7, tilt=-5, eyes='wide', brows='up', mouth='o', L=(('chest', -265, -55), 'out', 'open'), R=(('chest', 265, -55), 'out', 'open'), legs=(-12, 12)),
        P(dy=-12, lean=-3, eyes='wide', brows='up', mouth='O', L=(('head', -98, 42), 'out', 'open'), R=(('head', 98, 42), 'out', 'open')),
        P(lean=-2, tilt=5, turn=-10, eyes='wide', brows='up', mouth='O', L=(('head', -98, 45), 'out', 'open'), R=(('head', 98, 45), 'out', 'open'), mark='!'),
    ],
    # ねむい：半目でふらふら → こっくり → 片手で伸びをしながらあくび → 目をこする
    'sleepy': [
        P(lean=-3, tilt=6, eyes='half', brows='down', mouth='flat', L=((246, 915), 'out', 'dot'), R=REST_R),
        P(dy=22, lean=-7, tilt=19, eyes='closed', brows='down', mouth='flat', L=((250, 925), 'out', 'dot'), R=((524, 920), 'out', 'dot'), mark='z'),
        P(lean=3, tilt=-9, eyes='closed', mouth='yawn', L=(('head', -150, -215), 'out', 'fist'), R=(('head', 28, 72), 'out', 'open')),
        P(lean=2, tilt=8, eyes='rub', brows='down', mouth='flat', L=REST_L, R=(('head', 46, -14), 'out', 'fist')),
        P(lean=-3, tilt=7, eyes='half', brows='down', mouth='flat', L=((246, 915), 'out', 'dot'), R=REST_R),
    ],
    # 乾杯：右手のおちょこを腰 → 胸 → 肩 → 頭の上へ。最後は左手でガッツポーズ
    'cheers': [
        P(L=REST_L, R=(('hip', 125, -125), 'out', 'cup')),
        P(L=(('chest', -5, 95), 'down', 'open'), R=(('chest', 95, 45), 'down', 'cup')),
        P(lean=4, tilt=-4, L=(('chest', -5, 95), 'down', 'open'), R=(('head', 175, 45), 'down', 'cup')),
        P(lean=6, tilt=-6, mouth='open', L=(HIP_L, 'out', 'fist'), R=(('head', 150, -225), 'out', 'cup')),
        P(lean=7, tilt=-8, mouth='open', eyes='happy', brows='up', L=(('chest', -180, -250), 'out', 'fist'), R=(('head', 150, -230), 'out', 'cup'), legs=(-6, 10), mark='sparkle'),
    ],
}


# ---------------------------------------------------------------- 骨組み
def add(a, b):
    return (a[0] + b[0], a[1] + b[1])


def vec(deg, length):
    """deg: 0＝下、90＝画面の右、180＝上"""
    r = math.radians(deg)
    return (math.sin(r) * length, math.cos(r) * length)


def rot(p, c, deg):
    a = math.radians(deg)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a))


def ik(shoulder, target, bend, side):
    """肩と手の位置から、ひじの位置を決める（2本の骨）"""
    dx, dy = target[0] - shoulder[0], target[1] - shoulder[1]
    d = math.hypot(dx, dy)
    reach = UPPER + FORE - 1
    if d > reach:
        target = (shoulder[0] + dx / d * reach, shoulder[1] + dy / d * reach)
        dx, dy, d = target[0] - shoulder[0], target[1] - shoulder[1], reach
    d = max(d, abs(UPPER - FORE) + 1)
    a = math.acos(max(-1, min(1, (UPPER ** 2 + d ** 2 - FORE ** 2) / (2 * UPPER * d))))
    base = math.atan2(dy, dx)
    cands = [(shoulder[0] + UPPER * math.cos(base + s * a), shoulder[1] + UPPER * math.sin(base + s * a)) for s in (1, -1)]
    if bend == 'out':
        elbow = min(cands, key=lambda e: e[0]) if side == 'L' else max(cands, key=lambda e: e[0])
    elif bend == 'in':
        elbow = max(cands, key=lambda e: e[0]) if side == 'L' else min(cands, key=lambda e: e[0])
    elif bend == 'up':
        elbow = min(cands, key=lambda e: e[1])
    else:  # down
        elbow = max(cands, key=lambda e: e[1])
    return elbow, target


def draw_frame(f):
    im = Image.new('RGB', (W * S, H * S), 'white')
    d = ImageDraw.Draw(im)
    s = lambda p: (p[0] * S, p[1] * S)

    def line(pts, w=LW):
        d.line([s(p) for p in pts], fill='black', width=w * S, joint='curve')
        for p in (pts[0], pts[-1]):  # 線の端を丸く
            r = w * S / 2
            d.ellipse([p[0] * S - r, p[1] * S - r, p[0] * S + r, p[1] * S + r], fill='black')

    def dot(p, r, fill='black'):
        d.ellipse([s((p[0] - r, p[1] - r)), s((p[0] + r, p[1] + r))], fill=fill, outline='black', width=6 * S)

    hip = add(HIP, (0, f['dy']))
    up = 180 + f['lean']  # 胴の向き（上）
    neck = add(hip, vec(up, TORSO))
    head_c = add(neck, vec(up + f['tilt'], NECK + HR))
    across = up - 90  # 肩の線の向き（画面の右）
    sh_l, sh_r = add(neck, vec(across, -SHOULDER)), add(neck, vec(across, SHOULDER))
    sh_l, sh_r = add(sh_l, vec(up, -22)), add(sh_r, vec(up, -22))  # 肩は首の付け根より少し下
    pel_l, pel_r = add(hip, vec(across, -PELVIS)), add(hip, vec(across, PELVIS))
    anchors = {'head': head_c, 'chest': add(hip, vec(up, TORSO * 0.62)), 'hip': hip}

    # 脚（ももまで。画面の下にはみ出る）
    for p, a in ((pel_l, f['legs'][0]), (pel_r, f['legs'][1])):
        line([p, add(p, vec(a, THIGH))])
    line([pel_l, pel_r])
    # 胴（少し曲げて背骨らしく）
    mid = add(add(hip, vec(up, TORSO * 0.5)), vec(up - 90, f['lean'] * 1.2))
    line([hip, mid, neck])
    line([sh_l, neck, sh_r])

    # 頭
    hx, hy = head_c
    d.ellipse([s((hx - HR, hy - HR)), s((hx + HR, hy + HR))], fill='white', outline='black', width=LW * S)
    tilt, turn = f['lean'] + f['tilt'], f['turn'] * 1.7
    F = lambda x, y: rot((hx + x + turn, hy + y), head_c, tilt)  # 顔の中の点（向き・かしげ）
    # 顔の向きの目安線（十字）
    line([F(0, -HR + 14), F(0, -60)], 3)

    def eye(x, kind):
        c = F(x, -14)
        if kind == 'open':
            dot(c, 12)
        elif kind == 'wide':
            d.ellipse([s((c[0] - 24, c[1] - 26)), s((c[0] + 24, c[1] + 26))], fill='white', outline='black', width=6 * S)
            dot(c, 8)
        elif kind == 'half':
            line([F(x - 20, -16), F(x + 20, -16)], 7)
            dot(F(x, -9), 8)
        elif kind == 'closed':
            line([F(x - 20, -12), F(x, -5), F(x + 20, -12)], 7)
        elif kind == 'happy':
            line([F(x - 20, -6), F(x, -24), F(x + 20, -6)], 7)
        elif kind == 'rub':
            line([F(x - 20, -10), F(x + 20, -10)], 7)

    e = f['eyes']
    left = {'wink': 'open', 'halfR': 'open', 'rub': 'half'}.get(e, e)
    right = {'wink': 'closed', 'halfR': 'half', 'rub': 'rub'}.get(e, e)
    eye(-44, left)
    eye(44, right)
    # 眉
    by = {'up': -64, 'down': -44, 'calm': -54}[f['brows']]
    slope = {'up': 6, 'down': -8, 'calm': 0}[f['brows']]
    line([F(-64, by + slope), F(-26, by - slope)], 6)
    line([F(26, by - slope), F(64, by + slope)], 6)
    # 口
    m = f['mouth']
    if m == 'smile':
        line([F(-28, 40), F(0, 56), F(28, 40)], 7)
    elif m == 'open':
        pts = [F(-32, 38), F(32, 38), F(16, 66), F(-16, 66)]
        d.polygon([s(p) for p in pts], fill='white', outline='black', width=7 * S)
    elif m == 'flat':
        line([F(-20, 48), F(20, 48)], 7)
    elif m in ('o', 'O', 'yawn'):
        rx, ry = {'o': (11, 13), 'O': (20, 25), 'yawn': (26, 32)}[m]
        c = F(0, 50)
        d.ellipse([s((c[0] - rx, c[1] - ry)), s((c[0] + rx, c[1] + ry))], fill='white', outline='black', width=7 * S)

    # 腕
    def where(t):
        if isinstance(t[0], str):
            a = anchors[t[0]]
            return (a[0] + t[1], a[1] + t[2] + (0 if t[0] != 'hip' else 0))
        return (t[0], t[1] + f['dy'])

    for side, sh in (('L', sh_l), ('R', sh_r)):
        tgt, bend, hand = f[side]
        elbow, h = ik(sh, where(tgt), bend, side)
        line([sh, elbow, h])
        fa = math.degrees(math.atan2(h[0] - elbow[0], h[1] - elbow[1]))  # 前腕の向き（vec と同じ角度）
        if hand == 'fist':
            dot(h, 24)
        elif hand == 'open':
            dot(h, 16, 'white')
            for k in (-50, -22, 6, 34):
                line([add(h, vec(fa + k, 16)), add(h, vec(fa + k, 42))], 6)
            line([add(h, vec(fa - 95, 14)), add(h, vec(fa - 95, 34))], 6)  # 親指
        elif hand == 'peace':
            dot(h, 18)
            for k in (-14, 12):
                line([add(h, vec(fa + k, 16)), add(h, vec(fa + k, 64))], 7)
        elif hand == 'cup':
            dot(h, 18)
            x, y = h
            d.polygon([s((x - 48, y - 78)), s((x + 48, y - 78)), s((x + 27, y - 22)), s((x - 27, y - 22))], fill='white', outline='black', width=7 * S)
            line([(x - 30, y - 64), (x + 30, y - 64)], 4)
        else:
            dot(h, 16)

    # 記号
    mk = f['mark']
    if mk == '!':
        line([(612, 110), (600, 220)], 12)
        dot((596, 258), 10)
    if mk == 'z':
        for (x, y, k) in ((566, 196, 1.0), (628, 132, 0.7)):
            line([(x, y), (x + 42 * k, y), (x, y + 42 * k), (x + 42 * k, y + 42 * k)], 6)
    if mk == 'sparkle':
        for (x, y) in ((120, 170), (660, 120), (690, 380)):
            line([(x - 24, y), (x + 24, y)], 6)
            line([(x, y - 24), (x, y + 24)], 6)
    return im.resize((W, H), Image.LANCZOS)


def main():
    GUIDES.mkdir(parents=True, exist_ok=True)
    rows = []
    for scene, frames in SCENES.items():
        row = []
        for i, f in enumerate(frames, 1):
            im = draw_frame(f)
            im.save(GUIDES / f'{scene}_{i:02d}.png', optimize=True)
            row.append(im)
        rows.append((scene, row))
    # 一覧（場面ごとに1行）
    tw, th, pad, lab = 160, 240, 12, 150
    sheet = Image.new('RGB', (lab + 5 * (tw + pad) + pad, len(rows) * (th + pad) + pad), '#f3ebe5')
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype('DejaVuSans.ttf', 22)
    except OSError:
        font = ImageFont.load_default()
    for r, (scene, row) in enumerate(rows):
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
