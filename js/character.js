// 看板キャラの設定。
// 自分のキャラに差し替えるときは、assets/characters/ に画像を置き、下の images にファイル名を書く。
// 何も書かなければ内蔵の「とっくりちゃん」が出る。表情の画像がない場合は normal の画像を使う。
// パラパラ漫画にするときは配列で複数枚（例: normal: ['chiyori_normal_01.png', …, 'chiyori_normal_05.png']）。
export default {
  name: 'とっくりちゃん',
  images: {
    normal: null,    // 例: 'chiyori01_normal.png'
    happy: null,     // にっこり（記録できたとき）
    wink: null,      // ウインク（案内）
    surprised: null, // びっくり（見つからないとき）
    sleepy: null,    // ねむい（何もないとき）
    cheers: null,    // 乾杯（落款を獲得したとき）
  },
};
