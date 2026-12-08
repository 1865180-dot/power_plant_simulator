# 発電所フライオーバー動画のソース

`videos/*.mp4` は、このフォルダのページ（three.js）で1コマずつ描き、書き出したものです。
`window.renderAt(t)` で、時刻 t（0〜10秒）のコマを描きます。

## 書き出し方

[mg-styles-15](https://github.com/Vincentwei1021/mg-styles-15)（MIT ライセンス）の `harness/render.mjs` を使います。

1. mg-styles-15 を取得して `npm install` する。
2. このフォルダを `demos/kyushu-flyover/` としてコピーする。
3. 発電所ごとに書き出す（例：松浦発電所）。

```bash
node harness/render.mjs demos/kyushu-flyover --query plant=matsuura --mkv matsuura.mkv
ffmpeg -i matsuura.mkv -vf format=yuv420p -c:v libx264 -preset veryfast -crf 25 -movflags +faststart matsuura.mp4
```

`plant` には matsuura / genkai / hatchobaru / nanatsujima / shinoita / kamishiiba / hibiki が入ります。
建物の配置や数は、特徴を伝えるための模式で、実物の図面どおりではありません。
