# オープニング映像のソース

`videos/opening.mp4`（46秒）は、このフォルダの `opening.html` で1コマずつ描いたものに、`music.py` でつくったオリジナル曲をのせたものです。

| 時間 | 場面 |
| --- | --- |
| 0〜8秒 | 明かりにつつまれた夜の九州 |
| 8〜12秒 | 九州じゅうの明かりが消える |
| 12〜22.5秒 | 闇にのまれた7つの発電所（1つ1.5秒） |
| 22.5〜26.5秒 | 発電所のデメリットのボスたち |
| 26.5〜31.5秒 | 新人指令員が光をかかげる |
| 31.5〜46秒 | タイトル「エナジークエスト」と、明かりがもどる九州 |

## つくり方

1. 闇にのまれた発電所のコマ：`../` のフライオーバー動画を `dark=1`（夜の紫の光、文字なし）で 0.4〜2.0 秒だけ書き出し、JPEG に分ける。
   ```bash
   node harness/render.mjs demos/kyushu-flyover --query "plant=matsuura&dark=1" --from 0.4 --to 2.0 --mkv matsuura.mkv
   mkdir -p frames/matsuura && ffmpeg -i matsuura.mkv -q:v 3 frames/matsuura/f%03d.jpg
   ```
   チーム選びのカードの写真（`videos/posters/`）は `ui=0`（文字なし）の 2.5 秒のコマです（上椎葉だけ 9.3 秒）。
2. `python3 make_lib.py ../../index.html` で、地図・発電所・ボスの描画コードを `lib.js` にぬき出す。
3. `npm i @fontsource/dela-gothic-one @fontsource/dotgothic16`（どちらも SIL Open Font License）。
4. `python3 music.py` で `music.wav` をつくる（チップチューン風のオリジナル曲。120BPM）。
5. このフォルダと `frames/` を同じ親フォルダに置き、`python3 -m http.server 8765` で公開して `python3 render_opening.py` を実行すると、場面ごとの mp4 ができる。
6. つなげて音をのせる。
   ```bash
   ffmpeg -f concat -safe 0 -i list.txt -c copy video_only.mp4
   ffmpeg -i video_only.mp4 -i music.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -shortest opening_hq.mp4
   ffmpeg -i opening_hq.mp4 -c:v libx264 -preset veryfast -crf 25 -c:a copy -movflags +faststart opening.mp4
   ```
