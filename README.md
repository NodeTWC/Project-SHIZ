# PROJECT SHIZ — A.R.C.S. v5.0.1

**Advanced Random Control System**

映画・作品などの候補から、配信やイベントで楽しみながら選定するブラウザ用抽選システム。

## v5.0.1 — OPERATOR HUD

- SYSTEM欄の上部にオペレーター画像と名前を表示。ログは引き続きスクロール可能です。
- 歯車のSETTINGS → OPERATOR IMAGE → SELECT IMAGEでJPG・PNG（20MB以下）を選択し、SAVEで登録します。
- 画像は縦横比を保持し、長辺512ピクセル以下に縮小。PNGの透過にも対応します。
- 画像と名前は従来のPROJECT SHIZ専用ブラウザストレージに保存。再読み込み、ブラウザの再起動、モード切り替え、CLEAR LOGでも保持されます。サイトデータを消去した場合は登録し直してください。
- REMOVE IMAGE → SAVEで画像を削除。CLOSEで未保存の変更をキャンセルできます。
- 初期オペレーター名は従来どおり「忠犬しず」。起動時の設定入力は不要です。

## v5.0.0 — メジャーアップデート

2026年12月16日

- **RESERVE CHALLENGE / RECHALLENGE**：通常候補のトーナメント優勝後、ストックしたWILD CARDで任意に挑戦・再戦できる。
- **WILD CARD**：ウルフグレー／シルバーを採用。通常トーナメントで優勝した場合は、作品選定またはJUSTICE / QUEENへの移行を選べる。
- **TOURNAMENT ARCHIVE**：完了したトーナメントをモード移行後も確認可能。PNG保存、準々決勝・準決勝・決勝出場作品への抽選範囲の絞り込みに対応。

v4.3.14の動作仕様を引き継いだ正式リリースです。

## 使い方

1. `index.html` をブラウザで開くか、[公開ページ](https://nodetwc.github.io/Project-SHIZ/)を開きます。
2. 右上の歯車からオペレーター名を設定します（初期値：忠犬しず）。
3. DATABASEに候補のタイトルを登録します。テキストファイル（1行につき1候補）をドラッグ＆ドロップして一括登録することもできます。
4. モードを選択し、STARTで抽選を開始します。
5. RESETで次の抽選に備えます。登録済みの候補は保持されます。

ENTRY CONTROLでは候補の一覧確認・チェック・検索ができます。追加・削除はEDITモードで操作し、QUEENでは重みを直接調整できます。

## 3つの選定モード

| モード | 概要 |
| --- | --- |
| JUSTICE MODE | 対象候補を等確率で抽選 |
| QUEEN MODE | 1〜10の重みに応じた確率で抽選 |
| DOMINION MODE | トーナメントで勝者を選定。MANUAL / AUTO / FAST FORWARDに対応 |

## DOMINION MODE — WILD CARDとRESERVE

- 通常トーナメントで対戦相手が不足する場合、WILD CARDが出現します。WILD CARD同士は統合され、最大×3まで保持します。通常戦では×1 / ×2 / ×3の勝率は50% / 60% / 70%です（通常候補との対戦時）。
- 通常のWILD CARDが優勝した場合、選定権は最大2作品です。JUSTICE / QUEENへの移行を選んだ場合、WILD CARDの数をRESERVE STACKに加算します。
- RESERVE STACKの保有上限は3。WILD CARD優勝による一律リセットはありません。未使用の選定権は上限の範囲でスタックに繰り越せます。
- 通常候補の優勝後、RESERVE STACKを1または2消費して特別戦に挑戦できます。各戦は独立した50%の抽選です。勝利すると、その試合の消費数分の選定権を獲得します。
- 敗北しても残存スタックがあれば再戦できます。勝利・スタック0・KEEP CHAMPIONの選択で特別戦を終了します。消費済みスタックは敗北しても戻りません。
- トーナメント途中の任意割り込みはありません。スタックはブラウザに保存され、必要に応じて＋／−で残高を調整できます。

## TOURNAMENT ARCHIVE

- DATABASEのTOURNAMENT ARCHIVEから、直前の完了トーナメント表を閲覧・PNG保存できます。
- JUSTICE / QUEENでは、準々決勝（最大8作品）・準決勝（最大4作品）・決勝（最大2作品）の出場候補に抽選範囲を絞れます。WILD CARDは対象外です。
- 登録候補と重みは維持されます。CLEAR FILTERで全候補に戻り、DOMINIONに入ると絞り込みを解除します。
- アーカイブはページ内で保持されます。次のトーナメントが完了すると更新され、ページを再読み込みすると消去されます。

## 保存について

候補・設定・RESERVE STACKはブラウザのローカルストレージに保存されます。ブラウザデータを削除すると失われることがあります。

制作：海豹倉鼠（azahamX）

---

## 過去の変更履歴

以下は各バージョン公開・開発当時の仕様です。現在のルールは上記 v5.0.0 を参照してください。

## v4.2.0 — ENTRY CONTROL SYSTEM
CHECK LIST renamed to ENTRY CONTROL. Search, protected edit mode, add/delete with confirmation, QUEEN weight controls (1–10), live probabilities and reset.

## v4.2.1 — WEIGHT SLIDER
ENTRY CONTROL uses a 1–10 weight slider, with live probability labels and protected view mode.

## v4.2.2 — DIRECT WEIGHT CONTROL
QUEEN weight sliders and plus/minus controls are available with EDIT OFF. Entry additions, deletions and bulk weight reset remain protected. Weight changes are blocked during operations.

## v4.3.0 — RESERVE PROTOCOL
- Reserve 0–5, manual adjustment before start, one deployment per tournament (1–3), any round including direct final.
- Final resistance only for ×3 at final entry; surrender preserves remaining stack. Champion resets all reserves; unused selection right converts to one reserve.

## v4.3.1 — FIXED SELECTION CONTROL
- Keep CONFIRM SELECTION visible; scroll only the WILD CARD candidate list in normal and FAST FORWARD views.

## v4.3.2 — DIRECT FINAL CHART

Mirror the qualifying tournament and place the direct-entry grand final in a separate bottom strip.

## v4.3.3 — STACK ADVANTAGE
Single match, WILD CARD ×1/2/3: 50/60/70%. Final loss returns stack minus one to reserve (cap 5). No rematch. Centered reserve dialog. Direct placement UI pending.


## v4.3.11 — RESERVE CHALLENGE（当時のルール）

- RESERVE STACKは最大3。旧バージョンの残高4・5は3に調整。通常のWILD CARDの統合（×3まで）と通常戦の勝率補正（50/60/70%）は従来通り。
- トーナメント途中のスタック投入は廃止。通常候補が優勝した後、スタックが1以上あれば1回だけRESERVE CHALLENGEを選択できる。
- CHALLENGE ×1 / ×2で1・2スタックを消費し、どちらも勝率50%。勝利で消費数に応じた選定権を獲得、敗北で優勝候補がそのまま勝利。KEEP CHAMPIONならスタックを消費しない。
- 自然発生WILD CARDの決勝敗北時に獲得したスタックも、優勝決定後から使用可能。自然発生WILD CARDが優勝した場合はチャレンジなし。
- WILD CARD優勝による全スタックリセットを廃止。未使用の選定権は残りのスタックに加算（最大3）。過去のバージョン欄の旧ルールを上書きする。


## v4.3.12 — WILD CARD TRANSFER
- WILD CARDの枠、勝利線、勝利演出、RESERVE STACK、特別戦、作品選択、結果カードをウルフグレー／プラチナシルバーに統一。JUSTICE・QUEEN・DOMINIONの通常配色は従来通り。
- 通常のWILD CARDが優勝した時だけ、作品選択画面からJUSTICE MODE／QUEEN MODEへの移行を選択可能。確認後にWILD CARDの数（×1〜×3）をRESERVE STACKへ加算（保有上限3）。未確定の選定を破棄し、候補・重みを保持したまま移行先の待機画面へ戻る。
- RESERVE CHALLENGEでの勝利時はモード移行不可。通常の作品選択・未使用選定権の変換ルールは変更なし。

## v4.3.13 — TOURNAMENT ARCHIVE
- 完了したトーナメントを保持し、モード移行後も DATABASE の TOURNAMENT ARCHIVE から確認・PNG保存できます。
- JUSTICE / QUEEN MODE では、準々決勝・準決勝・決勝の出場作品に抽選対象を限定できます（WILD CARDを除外）。
- 登録作品・重みは変更しません。CLEAR FILTER で全候補に戻ります。DOMINION MODEに入ると絞り込みを解除します。
- アーカイブは現在のページ内で保持し、次のトーナメント完了時に更新します。再読み込みすると消去されます。

## v4.3.14 — RESERVE RECHALLENGE
- 通常候補の優勝後、特別戦で敗北しても残存スタックがあれば、RECHALLENGE ×1 / ×2 または KEEP CHAMPION を選択できます。
- 1・2スタック消費の各戦は独立した50%の抽選。敗北で消費したスタックは戻らず、残高が0になるか、勝利するか、再戦を辞退するまで続けられます。
- 勝利時はその試合の消費数分（最大2作品）の選定権を獲得し、未使用スタックを保持します。通常のWILD CARDルール、アーカイブ、選定権の変換は従来通り。
