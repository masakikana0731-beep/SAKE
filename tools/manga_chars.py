#!/usr/bin/env python3
"""
漫画スタジオのキャラ帳から、酒ラベル帳の看板キャラ用ファイル（sake-characters.json）を作る。

・漫画スタジオのファイルは読むだけ。書き込み・移動・削除はしない。
・使う絵は「★基準」の絵。裸や際どい絵（ファイル名・タグに該当する言葉があるもの）は除外する。
・--generate を付けると、ComfyUI（起動中のもの）にキャラの LoRA と見た目のタグを渡して、
  表情違い（にっこり・ウインク・びっくり・ねむい・乾杯）を新しく描く。
  結果は ComfyUI の一時フォルダ（temp）に出て、このスクリプトが受け取る。漫画スタジオの出力先には保存しない。

使い方（Windows のコマンドプロンプト）:
  python manga_chars.py --inspect            … 中身の形を確認するだけ（何も作らない）
  python manga_chars.py                      … ★の絵だけで作る
  python manga_chars.py --generate           … 表情違いも ComfyUI で描いて作る
  python manga_chars.py --only chiyori01 --generate --style anime

できた sake-characters.json を LINE などでスマホに送り、
酒ラベル帳の「設定 → 看板キャラ → キャラを読み込む」で選ぶ。

画像の縮小に Pillow を使う（入っていなければ: pip install pillow）。
"""
import argparse
import base64
import io
import json
import os
import random
import re
import sys
import time
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

try:
    from PIL import Image
except ImportError:
    Image = None

IMG_EXT = ('.png', '.jpg', '.jpeg', '.webp')
EXPRESSIONS = ['normal', 'happy', 'wink', 'surprised', 'sleepy', 'cheers']

# 裸・際どい絵を避けるための言葉（ファイル名・パス・タグに含まれていたら使わない）
NG_WORDS = [
    'nsfw', 'nude', 'naked', 'nipple', 'topless', 'bottomless', 'underwear', 'lingerie', 'bikini', 'swimsuit',
    'panties', 'panty', 'bra', 'cleavage', 'sex', 'erotic', 'ecchi', 'hentai', 'r18', 'r-18', 'lewd', 'bare',
    'undress', 'bath', 'onsen', 'towel', 'see-through', 'breast', 'ass', 'cameltoe', 'spread',
    '裸', '全裸', '半裸', '下着', '水着', 'エロ', '乳', '胸', '尻', '際どい', '入浴', 'お風呂', '脱',
]
NG_RE = re.compile('|'.join(
    (r'(?<![a-z])' + re.escape(w) + r'(?![a-z])') if re.match(r'^[a-z0-9\-]+$', w) else re.escape(w)
    for w in NG_WORDS), re.IGNORECASE)

STAR_KEYS = {'star', 'starred', 'stars', 'favorite', 'favourite', 'fav', 'best', 'is_star', 'isstar', 'kijun',
             'base', 'reference', 'ref', 'main', 'primary', 'selected', '★', '基準', '★基準'}
CHAR_KEYS = ('char', 'char_id', 'charid', 'chara', 'character', 'character_id', 'cid')
NAME_KEYS = ('name', 'display_name', 'displayname', 'name_ja', 'jp_name', '名前', 'label', 'title')

# 表情ごとに足すタグ（WAI-Illustrious＝Danbooru 系のタグ）
EXPR_TAGS = {
    'normal': 'smile, closed mouth',
    'happy': 'happy, :d, open mouth, smile',
    'wink': 'one eye closed, wink, smile',
    'surprised': 'surprised, open mouth, wide-eyed',
    'sleepy': 'sleepy, half-closed eyes, drowsy',
    'cheers': 'holding cup, sakazuki, raising cup, toast (gesture), smile',
}
POSITIVE_BASE = 'masterpiece, best quality, amazing quality, solo, upper body, looking at viewer, simple background, white background, fully clothed'
NEGATIVE = ('nsfw, nude, naked, nipples, topless, cleavage, underwear, lingerie, swimsuit, bikini, panties, revealing clothes, '
            'sexual, suggestive, lowres, bad anatomy, bad hands, extra digits, worst quality, low quality, jpeg artifacts, '
            'text, signature, watermark, multiple views')


def read_json(path):
    with open(path, 'r', encoding='utf-8-sig') as f:  # 読むだけ
        return json.load(f)


def shorten(v, n=80):
    s = json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v
    return s if len(s) <= n else s[:n] + '…'


def describe(node, depth=0, max_depth=3, key='(root)'):
    pad = '  ' * depth
    if isinstance(node, dict):
        print(f'{pad}{key}: {{{len(node)} keys}}')
        if depth < max_depth:
            for i, (k, v) in enumerate(node.items()):
                if i >= 12:
                    print(f'{pad}  …ほか {len(node) - 12} 個')
                    break
                describe(v, depth + 1, max_depth, k)
    elif isinstance(node, list):
        print(f'{pad}{key}: [{len(node)} items]')
        if node and depth < max_depth:
            describe(node[0], depth + 1, max_depth, '[0]')
    else:
        print(f'{pad}{key}: {shorten(node)}')


# ---------------------------------------------------------------- キャラ帳を読む
def load_chars(lib_path):
    data = read_json(lib_path)
    chars = data.get('chars') if isinstance(data, dict) else None
    if chars is None:
        sys.exit('wcharlib.json に "chars" が見つかりません。--inspect で中身を確認してください。')
    items = chars.items() if isinstance(chars, dict) else enumerate(chars)
    out = []
    for key, c in items:
        if not isinstance(c, dict):
            continue
        cid = str(c.get('id') or c.get('char_id') or c.get('key') or key)
        name = next((str(c[k]) for k in NAME_KEYS if c.get(k)), cid)
        out.append({'id': cid, 'name': name, 'raw': c, 'tags': collect_tags(c), 'styles': collect_styles(c)})
    return out


def tag_text(v):
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ', '.join(str(x) for x in v if isinstance(x, (str, int, float)))
    return ''


def collect_tags(c):
    """見た目のタグ（tags / appearance / prompt などの名前の項目）"""
    parts = []
    for k, v in c.items():
        lk = str(k).lower()
        if any(w in lk for w in ('tag', 'appearance', 'look', 'prompt', '見た目', 'タグ')) and 'neg' not in lk:
            t = tag_text(v)
            if t:
                parts.append(t)
    return clean_tags(', '.join(parts))


def collect_styles(c):
    """画風ごとの設定 → {画風名: タグ}"""
    out = {}
    for k, v in c.items():
        lk = str(k).lower()
        if ('style' in lk or '画風' in lk) and isinstance(v, dict):
            for sname, sv in v.items():
                out[str(sname)] = clean_tags(collect_tags(sv) if isinstance(sv, dict) else tag_text(sv))
    return out


def clean_tags(text):
    """際どい言葉を含むタグは外す"""
    tags = [t.strip() for t in re.split(r'[,\n、]', text) if t.strip()]
    keep, dropped = [], []
    for t in tags:
        (dropped if NG_RE.search(t) else keep).append(t)
    seen, uniq = set(), []
    for t in keep:
        if t.lower() not in seen:
            seen.add(t.lower())
            uniq.append(t)
    return ', '.join(uniq)


# ---------------------------------------------------------------- ★の絵を探す
def find_starred(results, char_ids):
    """results.json のどこかにある「★」の印がついた画像を、キャラごとに集める"""
    found = {}

    def is_star(k, v):
        lk = str(k).lower()
        if lk in STAR_KEYS or '★' in str(k) or '基準' in str(k):
            return v is True or (isinstance(v, (int, float)) and v > 0) or (isinstance(v, str) and v.strip() not in ('', '0', 'false'))
        return isinstance(v, str) and v.strip() in ('★', '★基準')

    def char_of(ancestors, s):
        for k, d in reversed(ancestors):
            if str(k) in char_ids:
                return str(k)
            if isinstance(d, dict):
                for ck in CHAR_KEYS + ('id',):
                    if str(d.get(ck)) in char_ids:
                        return str(d.get(ck))
        for cid in char_ids:
            if re.search(r'(^|[\\/_\-])' + re.escape(cid) + r'([\\/_\-.]|$)', s):
                return cid
        return None

    def walk(node, ancestors, star_ctx):
        if isinstance(node, dict):
            here_star = star_ctx or any(is_star(k, v) for k, v in node.items())
            for k, v in node.items():
                walk(v, ancestors + [(k, node)], here_star or str(k).lower() in STAR_KEYS or '★' in str(k) or '基準' in str(k))
        elif isinstance(node, list):
            for i, v in enumerate(node):
                walk(v, ancestors + [(i, node)], star_ctx)
        elif isinstance(node, str) and node.lower().endswith(IMG_EXT) and star_ctx:
            cid = char_of(ancestors, node)
            if cid:
                ctx = ancestors[-1][1] if ancestors else {}
                text = ' '.join(tag_text(v) for v in ctx.values()) if isinstance(ctx, dict) else ''
                found.setdefault(cid, []).append({'file': node, 'text': text})

    walk(results, [], False)
    return found


def index_images(root):
    idx = {}
    if root.is_dir():
        for dirpath, _, files in os.walk(root):
            for f in files:
                if f.lower().endswith(IMG_EXT):
                    idx.setdefault(f.lower(), []).append(Path(dirpath) / f)
    return idx


def resolve(file, cid, roots, idx):
    p = Path(file)
    if p.is_absolute() and p.is_file():
        return p
    for r in roots:
        for cand in (r / file, r / cid / file):
            if cand.is_file():
                return cand
    hits = idx.get(p.name.lower(), [])
    hits = sorted(hits, key=lambda h: (cid not in str(h)))  # そのキャラのフォルダを優先
    return hits[0] if hits else None


def fallback_star(cid, chars_dir):
    """results.json で見つからないとき：キャラのフォルダで「★／基準／star」の名前の絵"""
    d = chars_dir / cid
    if not d.is_dir():
        return None
    files = sorted(p for p in d.rglob('*') if p.suffix.lower() in IMG_EXT)
    for p in files:
        if re.search(r'★|基準|star|kijun', str(p.relative_to(d)), re.IGNORECASE):
            return p
    return None


# ---------------------------------------------------------------- 画像を小さくして埋め込む
def to_data_url(raw, max_w, max_h):
    if Image is None:
        if len(raw) > 1_500_000:
            sys.exit('画像が大きいので縮小が必要です。pip install pillow を実行してから、もう一度どうぞ。')
        return 'data:image/png;base64,' + base64.b64encode(raw).decode()
    im = Image.open(io.BytesIO(raw))
    im = im.convert('RGBA')
    im.thumbnail((max_w, max_h))
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=82, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


# ---------------------------------------------------------------- ComfyUI で表情違いを描く
def http_json(url, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'} if data else {})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode('utf-8'))


def http_bytes(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


def find_checkpoint(ckpt_dir, given):
    if given:
        return given
    if ckpt_dir.is_dir():
        for p in sorted(ckpt_dir.rglob('*.safetensors')):
            n = p.name.lower()
            if 'wai' in n and 'illustrious' in n.replace('-', '').replace('_', ''):
                return str(p.relative_to(ckpt_dir)).replace('\\', '/')
        for p in sorted(ckpt_dir.rglob('*.safetensors')):
            if 'wai' in p.name.lower():
                return str(p.relative_to(ckpt_dir)).replace('\\', '/')
    sys.exit('WAI-Illustrious のモデルが見つかりません。--ckpt でファイル名を指定してください。')


def workflow(ckpt, loras, positive, negative, seed, w=832, h=1216):
    wf = {
        '4': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': ckpt}},
        '5': {'class_type': 'EmptyLatentImage', 'inputs': {'width': w, 'height': h, 'batch_size': 1}},
    }
    model, clip = ['4', 0], ['4', 1]
    for i, (name, strength) in enumerate(loras):
        nid = str(20 + i)
        wf[nid] = {'class_type': 'LoraLoader', 'inputs': {
            'lora_name': name, 'strength_model': strength, 'strength_clip': strength, 'model': model, 'clip': clip}}
        model, clip = [nid, 0], [nid, 1]
    wf['6'] = {'class_type': 'CLIPTextEncode', 'inputs': {'text': positive, 'clip': clip}}
    wf['7'] = {'class_type': 'CLIPTextEncode', 'inputs': {'text': negative, 'clip': clip}}
    wf['3'] = {'class_type': 'KSampler', 'inputs': {
        'seed': seed, 'steps': 28, 'cfg': 5.5, 'sampler_name': 'euler_ancestral', 'scheduler': 'normal', 'denoise': 1.0,
        'model': model, 'positive': ['6', 0], 'negative': ['7', 0], 'latent_image': ['5', 0]}}
    wf['8'] = {'class_type': 'VAEDecode', 'inputs': {'samples': ['3', 0], 'vae': ['4', 2]}}
    wf['9'] = {'class_type': 'PreviewImage', 'inputs': {'images': ['8', 0]}}  # temp に出す（出力フォルダに保存しない）
    return wf


def generate(comfy, wf):
    client = str(uuid.uuid4())
    pid = http_json(f'{comfy}/prompt', {'prompt': wf, 'client_id': client})['prompt_id']
    for _ in range(600):
        time.sleep(1)
        hist = http_json(f'{comfy}/history/{pid}')
        if pid in hist:
            for out in hist[pid].get('outputs', {}).values():
                for img in out.get('images', []):
                    q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img.get('subfolder', ''), 'type': img.get('type', 'temp')})
                    return http_bytes(f'{comfy}/view?{q}')
            raise RuntimeError('画像が返ってきませんでした')
    raise RuntimeError('時間切れ（10分）')


# ---------------------------------------------------------------- 本体
def main():
    ap = argparse.ArgumentParser(description='漫画スタジオのキャラを酒ラベル帳の看板キャラにする（読むだけ）')
    ap.add_argument('--studio', default=r'C:\ComfyUI\manga_studio')
    ap.add_argument('--outputs', default=r'C:\ComfyUI\outputs\manga_studio')
    ap.add_argument('--loras', default=r'C:\ComfyUI\models\loras')
    ap.add_argument('--checkpoints', default=r'C:\ComfyUI\models\checkpoints')
    ap.add_argument('--out', default='sake-characters.json', help='作るファイル（漫画スタジオのフォルダの外に）')
    ap.add_argument('--only', help='使うキャラID（カンマ区切り）')
    ap.add_argument('--inspect', action='store_true', help='中身の形を表示するだけ')
    ap.add_argument('--generate', action='store_true', help='ComfyUI で表情違いを描く')
    ap.add_argument('--comfy', default='http://127.0.0.1:8188')
    ap.add_argument('--ckpt', help='モデルのファイル名（省略時は checkpoints から WAI-Illustrious を探す）')
    ap.add_argument('--style', help='画風名（ms_<ID>_<画風>.safetensors と画風ごとのタグを使う）')
    ap.add_argument('--lora-strength', type=float, default=0.85)
    ap.add_argument('--seed', type=int, default=None)
    ap.add_argument('--max-size', type=int, default=480, help='画像の横幅の上限（px）')
    a = ap.parse_args()

    studio, outputs = Path(a.studio), Path(a.outputs)
    lib_path = studio / 'data' / 'works' / 'wcharlib.json'
    res_path = outputs / 'wcharlib' / 'results.json'
    chars_dir = outputs / 'wcharlib' / 'chars'
    out_path = Path(a.out).resolve()
    for protected in (studio, outputs, Path(a.loras), Path(a.checkpoints)):
        try:
            out_path.relative_to(protected.resolve())
            sys.exit(f'出力先が {protected} の中です。漫画スタジオ・ComfyUI のフォルダの外を指定してください。')
        except ValueError:
            pass
    if not lib_path.is_file():
        sys.exit(f'見つかりません: {lib_path}')

    if a.inspect:
        print(f'== {lib_path}')
        data = read_json(lib_path)
        describe(data, max_depth=2)
        chars = data.get('chars') if isinstance(data, dict) else None
        first = (next(iter(chars.values())) if isinstance(chars, dict) else chars[0]) if chars else None
        if first is not None:
            print('\n-- chars の1件目（値は短く表示）')
            describe(first, max_depth=3, key='char')
        if res_path.is_file():
            print(f'\n== {res_path}')
            describe(read_json(res_path), max_depth=4)
        print(f'\n== {chars_dir}')
        if chars_dir.is_dir():
            for d in sorted(p for p in chars_dir.iterdir() if p.is_dir())[:5]:
                files = sorted(str(p.relative_to(d)) for p in d.rglob('*') if p.is_file())
                print(f'  {d.name}/  ({len(files)} files) 例: {files[:6]}')
        loras = sorted(p.name for p in Path(a.loras).glob('ms_*.safetensors')) if Path(a.loras).is_dir() else []
        print(f'\n== LoRA ms_*: {len(loras)} 個 例: {loras[:8]}')
        print('\nうまく読めない場合は、この表示をそのまま Claude に貼ってください。')
        return

    chars = load_chars(lib_path)
    if a.only:
        want = {x.strip() for x in a.only.split(',')}
        chars = [c for c in chars if c['id'] in want or c['name'] in want]
    if not chars:
        sys.exit('キャラが見つかりません（--only の指定、または --inspect で中身を確認してください）')
    ids = {c['id'] for c in chars}
    starred = find_starred(read_json(res_path), ids) if res_path.is_file() else {}
    idx = index_images(chars_dir)
    roots = [chars_dir, outputs / 'wcharlib', outputs]

    ckpt = find_checkpoint(Path(a.checkpoints), a.ckpt) if a.generate else None
    result, report = [], []
    for c in chars:
        cid = c['id']
        picked = None
        for s in starred.get(cid, []):
            p = resolve(s['file'], cid, roots, idx)
            if not p:
                continue
            if NG_RE.search(str(p)) or NG_RE.search(s['text']):
                report.append(f'  除外（際どい可能性）: {p.name}')
                continue
            picked = p
            break
        if not picked:
            picked = fallback_star(cid, chars_dir)
            if picked and NG_RE.search(str(picked)):
                picked = None
        images = {}
        if picked:
            with open(picked, 'rb') as f:  # 読むだけ
                images['normal'] = to_data_url(f.read(), a.max_size, int(a.max_size * 1.6))
        if a.generate:
            tags = c['styles'].get(a.style, '') if a.style else ''
            tags = clean_tags(', '.join(x for x in (c['tags'], tags) if x))  # 見た目のタグ＋画風のタグ
            loras = []
            base = Path(a.loras) / f'ms_{cid}.safetensors'
            styled = Path(a.loras) / f'ms_{cid}_{a.style}.safetensors' if a.style else None
            if styled and styled.is_file():
                loras.append((styled.name, a.lora_strength))
            elif base.is_file():
                loras.append((base.name, a.lora_strength))
            else:
                report.append(f'  {cid}: LoRA（ms_{cid}.safetensors）がないので、タグだけで描きます')
            seed = a.seed if a.seed is not None else random.Random(cid).randrange(2**31)
            for expr in EXPRESSIONS:
                if expr == 'normal' and 'normal' in images:
                    continue
                pos = ', '.join(x for x in (POSITIVE_BASE, tags, EXPR_TAGS[expr]) if x)
                print(f'  {c["name"]}: {expr} を描いています…', flush=True)
                try:
                    raw = generate(a.comfy.rstrip('/'), workflow(ckpt, loras, pos, NEGATIVE, seed))
                    images[expr] = to_data_url(raw, a.max_size, int(a.max_size * 1.6))
                except Exception as e:  # ComfyUI が動いていない等
                    report.append(f'  {cid}: {expr} を描けませんでした（{e}）')
                    if 'Connection refused' in str(e) or 'urlopen error' in str(e):
                        sys.exit(f'ComfyUI（{a.comfy}）につながりません。ComfyUI を起動してから、もう一度どうぞ。')
        if not images:
            report.append(f'  {cid}（{c["name"]}）: ★の絵が見つからないので入れていません')
            continue
        result.append({'id': f'ms_{cid}', 'name': c['name'], 'source': 'manga_studio', 'images': images})
        report.append(f'  {c["name"]}（{cid}）: {", ".join(images)}')

    if not result:
        sys.exit('使えるキャラがありませんでした。--inspect の表示を Claude に貼ってください。\n' + '\n'.join(report))
    payload = {'format': 'sake-label-book-characters', 'version': 1, 'createdAt': int(time.time() * 1000), 'chars': result}
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, ensure_ascii=False), encoding='utf-8')
    # 中身を目で確かめる用のページ
    prev = out_path.with_suffix('.html')
    cells = ''.join(
        f'<section><h2>{c["name"]}</h2>' + ''.join(f'<figure><img src="{u}"><figcaption>{k}</figcaption></figure>' for k, u in c['images'].items()) + '</section>'
        for c in result)
    prev.write_text(f'<!doctype html><meta charset="utf-8"><title>看板キャラの確認</title><style>body{{font-family:sans-serif;background:#f3ebe5}}'
                    f'section{{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}}h2{{width:100%}}img{{width:120px;background:#fff}}figure{{margin:0}}</style>{cells}', encoding='utf-8')
    print('\n'.join(report))
    print(f'\nできました: {out_path}（{out_path.stat().st_size // 1024}KB）')
    print(f'中身の確認: {prev} をブラウザで開いてください。際どい絵が混ざっていたら使わないでください。')
    print('このファイルを LINE などでスマホに送り、酒ラベル帳の「設定 → 看板キャラ → キャラを読み込む」で選びます。')


if __name__ == '__main__':
    main()
