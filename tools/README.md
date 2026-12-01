# 漫画スタジオのキャラを看板キャラにする

`manga_chars.py` は、PC にある漫画スタジオのキャラ帳から、酒ラベル帳の看板キャラ用ファイル
**sake-characters.json** を作ります。

- 漫画スタジオ・ComfyUI のファイルは**読むだけ**です（書き込み・移動・削除はしません）。
  出力先を漫画スタジオや ComfyUI のフォルダの中にしようとすると止まります。
- 使う絵は **★基準** の絵です（`results.json` の★の印から探し、見つからなければキャラのフォルダで「★／基準／star」の名前の絵）。
- 裸や際どい絵は使いません。ファイル名・パス・タグに「nude／水着／下着／裸」などの言葉がある絵は除外し、
  キャラのタグからも外します。**言葉で判定しているだけなので、できたら必ず確認ページを目で見てください。**

## 読むもの

| もの | 場所 |
|---|---|
| キャラの設定（名前・見た目のタグ・画風ごとの設定） | `C:\ComfyUI\manga_studio\data\works\wcharlib.json` の `chars` |
| キャラの絵 | `C:\ComfyUI\outputs\manga_studio\wcharlib\chars\` |
| どの絵が★か | `C:\ComfyUI\outputs\manga_studio\wcharlib\results.json` |
| LoRA（`--generate` のとき） | `C:\ComfyUI\models\loras\ms_<キャラID>.safetensors`、画風つきは `ms_<キャラID>_<画風>.safetensors` |
| モデル（`--generate` のとき） | `C:\ComfyUI\models\checkpoints\` の WAI-Illustrious（SDXL） |

## 使い方

1. Python 3 と Pillow を入れる（`pip install pillow`）
2. このフォルダで実行する

```bat
:: まず中身の形を確認（何も作らない）
python manga_chars.py --inspect

:: ★の絵だけで作る（表情は1枚。ほかの表情も同じ絵を使う）
python manga_chars.py

:: 表情違い（にっこり・ウインク・びっくり・ねむい・乾杯）も ComfyUI で描く（ComfyUI を起動しておく）
python manga_chars.py --generate

:: キャラと画風をしぼる
python manga_chars.py --only chiyori01 --generate --style anime
```

`かんばんキャラを作る.bat` をダブルクリックすると、★の絵だけで作ります。

3. できた `sake-characters.json` を LINE や Google ドライブでスマホに送る
4. 酒ラベル帳の **設定 → 看板キャラ → キャラを読み込む** で選ぶ

## 表情を描くとき（`--generate`）

- キャラの LoRA（`ms_<ID>`、`--style` があれば `ms_<ID>_<画風>` を優先）と、キャラ帳の見た目のタグ（＋画風のタグ）を使います。
- 安全のため、プロンプトに `fully clothed`、ネガティブに `nsfw, nude, cleavage, swimsuit …` を必ず入れます。
- 描いた絵は ComfyUI の一時フォルダ（temp）に出して受け取ります。漫画スタジオの出力先には保存しません。
- 主なオプション：`--ckpt`（モデル名）、`--lora-strength`（既定 0.85）、`--seed`、`--comfy`（既定 http://127.0.0.1:8188）

## うまくいかないとき

キャラ帳や results.json の形が想定と違うと、★の絵を見つけられないことがあります。
`python manga_chars.py --inspect` の表示をそのまま Claude に貼ってください。読み取り方を合わせます。
