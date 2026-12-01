# 看板キャラの差し替え

何も設定しなければ、内蔵の「とっくりちゃん」（`js/mascot.js` の SVG）が表示されます。
自分のキャラに差し替えるときは、次の2ステップです。

1. このフォルダ（`assets/characters/`）にキャラの画像を置く
   - 背景が透明な PNG がおすすめ（縦長でも可。横幅いっぱいに表示されます）
   - 1枚だけでも使えます（表情ごとの画像がなければ `normal` の画像を使います）
2. `js/character.js` の `name` と `images` を書き換える

```js
export default {
  name: 'ちより',
  images: {
    normal: 'chiyori_normal.png',
    happy: 'chiyori_happy.png',
    wink: null,
    surprised: null,
    sleepy: null,
    cheers: 'chiyori_cheers.png',
  },
};
```

| 表情 | 出てくる場面 |
|---|---|
| normal | 好み診断（記録が少ないとき）など |
| happy | 好み診断の結果、記録できたとき |
| wink | 起動画面、はじめての案内、今日の一本 |
| surprised | 検索で見つからないとき |
| sleepy | 記録がまだないとき |
| cheers | 落款（バッジ）を獲得したとき |

画像を足したら `sw.js` の `CACHE` の番号を1つ上げると、インストール済みのアプリにも早く反映されます。

※ 一般に配布するアプリなので、肌の露出が多い絵や性的な表現の絵は使わないでください。

## 漫画スタジオのキャラを使う

リポジトリに画像を置かなくても、アプリの「設定 → 看板キャラ → キャラを読み込む」で切り替えられます（絵はその端末の中だけに保存され、公開されません）。読み込むファイルの作り方は `tools/README.md` を参照。
