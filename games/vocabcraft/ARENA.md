# VocabCraft Arena 2.4.1
Existing VocabCraft / 3D classroom remain unchanged. Teacher: arena-host.html; student: arena.html.
- 1 room up to 40 students; teacher keeps tab open. Login is anonymous and nickname only. 1/2/3/5/7 minutes.
- 100 shared coins: 20 gold (3), 30 silver (2), 50 copper (1). Exactly one student may claim a coin. Twenty start on jump platforms. After the last claim, respawn exactly 100 coins, with a new generation of IDs. 
- 45 seconds of exploration per student by default (teacher options: 15/30/45/60/90), followed by 3/4/5 consecutive questions; after each answer, 1.25 seconds of feedback or press Next. Teacher chooses automatic progression or per-answer choice: Next Question / Return to World. The choice persists until pressed. An early exit starts a new exploration period; next quiz resumes at the next unseen question, rather than skipping unused questions. Incorrect answer reveals the correct choice or accepted text. Timeout also reveals the answer. Each question independently uses CSV time_seconds=10,20,30. 
- Correct answer: 15 + floor(15 * (remaining time / allotted time)); max 30; captured server timestamp. Wrong or timed out: zero. Default score = cumulative coins earned + current block value bonus (wood 1 / stone 2 / gem 3, up to 30). Teacher may instead rank by earned coins or correct answers. Separately track quiz and field earnings.
- Wood 1, stone 2, gem 3. Build only within assigned 4×4 plot, height 8 blocks. Remove your own block free, other player's block costs exactly 20. The attacker cannot attack another block for 8 seconds and the victim gets 8 seconds of protection from all attackers. Fixed platforms cannot be removed. 
- Room under arenaRooms, own position/request only; teacher writes game, private deck, individual question/session, graded results. Requests processed serially by teacher; simultaneous claims cannot duplicate the same coin, or charge twice for the same deleted block. Students cannot write scores. Position updates every 400ms when moving.
- The teacher must keep the browser tab available; this is a classroom game with client-reported movement, not a cheat-proof competitive server. Separate question deadlines and private per-student answer feedback. No personal information in CSV.
- Firebase setup: merge arena-rules.json as rules.arenaRooms, preserving existing rooms/blockRooms. Dependency engine.mjs is the existing VocabCraft engine. Firebase SDK files are in ../typing-arena/.
- Tests: node arena-test.mjs (117 assertions).

- On phones/tablets, automatic touch mode provides an analog movement stick, independent drag-to-look, jump, place, remove, material buttons and a collapsible ranking. Alternatively choose touch mode explicitly at the start screen. Portrait and landscape responsive layouts.

- Desktop uses pointer-lock FPS look, with click-and-drag look when not locked. Touch drag retained. Confirmed gold, silver, copper pickups generate individually synthesized metallic effects; speaker toggle. Shared ground has three excavatable layers; right click/Q or touch Remove digs one exposed block. Platform foundations, built foundations and perimeter protected. Falling through triggers a sky respawn above nearby intact ground, movement paused until landing. Firebase rules widen only the arena position/request Y limits to -5 and terrain target Y to -3.

- Teacher selects automatic quiz start (default) or T-key / tap start. In T mode the host enters a private ready gate after the selected exploration time; field coins and avatars/labels/map are hidden and gathering, building, movement are suspended. Press T or the Start Test button to begin the question and its own 10/20/30-second clock. Other students are independent; overall tournament timer continues. HUD displays Coins: N left and the countdown bar represents remaining exploration time. Existing Firebase rules already authorize the next request.

- Desktop mouse look 2.4.1: drag only while pressing a mouse button; release, recenter, and drag again at the screen edge. A stationary left/right click places/removes blocks; dragging does not. The 視点固定 button enables pointer lock for unlimited 360-degree movement; ESC returns to drag mode. Touch controls remain continuous drag.

## 3.0 (2026-12-28)
- 教員画面：5分標準、探索45秒標準、1分大会のみ探索最大25秒。既存の3/4/5問、CSVの10/20/30秒、Tキー待機、任意の途中離脱を維持。
- 100枚の通常コイン（金20×3、銀30×2、銅50×1）を共有・全消費時再生成。宝箱・鉱脈・イベント報酬は別枠。探索の獲得コインは1探索18枚まで。
- ショップ11種（Fキー／ボタン）：速度、ジャンプ、磁石、レーダー、シールド、ダブル、スロー、煙、氷、バリア、リペア。妨害OFFの場合は攻撃・他者の建築撤去禁止。攻撃・被攻撃の間隔15秒、クイズ中とシールド中の相手を保護。攻撃失敗は課金しない。
- 地下2・3層の決定的鉱脈（重複採掘不可）、共有宝箱4個、ジャンプ台2個、対になるポータル2個、南側青い共有建築帯。宝箱は30秒ごとに再配置。
- 18秒からイベント開始、30秒間隔で12秒間開催：GOLD RUSH（追加金コイン・移動金）、TREASURE HUNT（レア宝箱）、LOW GRAVITY、DOUBLE TIME、BUILD CHALLENGE（異なる3箇所に設置）。8個以上かつ高さ3段でビーコンボーナス1回。
- 正解15〜30枚、連続3問+5・5問+10（重複時+10）、誤答の復習+3、全問正解で無料券。総合＝クイズ累計＋探索獲得40%（整数）＋現存建築価値50%（最大20）。教員はショップ・妨害・イベントを選択可能。
- ニックネームは半角4桁＋英字から始まる半角英数字（例0129ren）。ルームコードは半角英数字12桁、小文字を大文字化。
- 追加の操作は既存の pick 操作の名前空間 (shop:/pad:/loot:) でホストが検証して処理するため、公開済みFirebaseルールの変更は不要。旧版ルームには追加操作を適用しない。
- 新規ロジックテスト arena-expansion-test.mjs、既存回帰 arena-test.mjs。

## 3.1：教員認証
- 教員画面の先頭に半角数字5桁のPIN入力を追加。正しいPINでのみルーム作成ボタンを有効化。生徒の参加は従来の匿名認証＋ルームコードのまま。
- 公開JavaScriptには正解PINや照合用の値を置かない。入力値からSHA-256の証明を生成し、Firebaseの管理側に限定されたルールで確認。教師の匿名UIDに紐づく発行時刻付きの認証を取得。ルーム新規作成時にも12時間以内の認証を必須とする。既存ルームの所有者権限は継続する。
- ルーム削除後に「教員画面をロック」を選ぶと認証を取り消す。再読み込み時は画面上でPINを要求する。
- 5桁PINは教室内の安易な利用防止用。学校業務の認証とは独立している。
- arena-rules.json の arenaRooms フラグメントは、非公開の arenaTeacherGrants 側ルールも必要（照合値を公開リポジトリには含めない）。
- 新ワールドは山、森、ショッピングセンター、城、川と橋、および長距離トランポリンを備える。既存の区画・固定台・ポータルは維持する。初期建造物は全端末で決定的に描画し、改築用ブロックと撤去済みの座標のみを同期。トランポリンは上空の障害物や着地点の衝突を考慮し、平坦で障害のない場合に約20ブロック移動する。

## 3.2：ワールド拡張・描画軽量化

- 新規ルームは160×160ブロック（旧50×50、地面の面積10.24倍）。旧ルームの地形・座標範囲は維持。
- 共有建造物28,913ブロック。モール4,466、城4,399ブロック。2階建てのモール・店舗区画・階段、城の中庭・塔・中央城館、広い森、51×59・頂上24ブロックの丘、27ブロック幅の川と2本の橋。
- トランポリン8か所、直進で約20ブロック。飛行中に視点を水平に動かすと水平速度の大きさを保って進行方向を変更。衝突時は安全な位置で飛行を終了。
- 固定地形はブラウザが同じ規則で復元し、Firebaseには既存通り変更分とプレイヤーの状態だけを格納する。16×16チャンクの近距離描画、変更部分の再メッシュ、遠方のGPUバッファ解放を実施。ソフトウェア描画は近距離に制限。
- 教員・生徒の実際の端末と回線で20人同時利用の確認が必要。20仮想参加者・2,000ティックのローカル採点・共有コイン処理テストを実施（通信や端末描画のベンチマークではない）。

## 3.3（2026.12.28）

- 大会時間：1 / 3 / 5 / 7 / 10 / 15分、標準5分。
- 探索：45 / 60 / 90 / 120秒、標準90秒。自由設定は10〜300秒または0（無制限、T／ボタンで出題）。1分大会は自動・T待機とも最大25秒、長すぎる自由指定は終了25秒前までに短縮。
- 正解30＋速答最大5。連続3問+3、5問+5、復習正解+5。金10・銀5・銅1、探索上限40／探索区間。通常の100枚構成（20金、30銀、50銅）、取得共有・残数0で再配置、順位の学習重視は維持。
- 回答中も「世界に戻る」を表示（回答後に有効）。任意の問題で戻れる。自動モードは4秒間の選択猶予、手動モードは次問または世界へのボタンを待つ。
- 160×160の既存地形・大型建造物を維持し、中央の広場・各建造物の入口周辺にコインを集中。ランドマークへ誘導しながら参加者の遭遇機会を増やす。
- 本番Firebaseの構成・アクセス制御を変更しない。バージョン10のリンクで新規ルームを作成。

## 3.4（2026.12.28）遭遇イベント

- 教員が凍結・モンスター・タイピング対戦をそれぞれON/OFF可能（標準ON）。個人練習ではモンスターのみON。
- 道端の青い結晶を拾ってX／ボタンで発動。探索中の他の参加者を5秒間凍結し、発動者名を画面に表示。全体で30秒の再使用制限、1人1個まで。クイズ・対戦中の参加者は対象外。凍結中はゲーム内報酬・建築操作を停止。
- 30秒ごとにオリジナルの青いブロックモンスターが15秒間出現。接触で所持から最大5コインを失い、安全な地面上空へ戻る（同一出現中は再捕獲なし）。白いボールを3個まで持ち、12ブロック以内でG／ボタンから投げる。3回命中で撃退、最後の命中は最大15コイン。
- 近く（3ブロック以内）の仲間をV／ボタンで対戦に誘う。相手の承認後、同じ短い英文を15秒以内に入力。正確な回答の早い方に最大15、2位も正解なら最大3、同着8。拒否可能、対戦後30秒・同じペア60秒の制限。クイズ直前とクイズ中は開始できない。
- 追加イベントの獲得上限30コイン／探索区間。クイズ・探索・建築の順位計算は変更しない。ホストが既存のFirebaseリクエスト経路で採点と報酬を決め、新しいクライアント書込権限を追加しない。

## 3.5（2026.12.28）学習時間と敵の出現調整

- 大会3〜30分（1分刻み）、標準10分。探索60秒標準（45/60/90/120/自由）。連続問題3〜7問、標準5問。
- 教員は青鬼0〜3体、赤鬼0〜3体を選択（合計最大4、標準各1体）。モンスターOFFなら出現なし。青鬼3.4ブロック/秒、赤鬼4.1。30秒ごとに15秒間出現。別の参加者を追うよう分散し、1回の出現中は何体に捕まっても1人につき最大5コインの損失。
- どちらの鬼も3発で撃退、最後の命中に最大15コイン。ボールは最も近い鬼に投げる。鬼の位置同期を約250ms間隔へ減らし、変更された鬼のデータのみ送信。
- 既存のFirestoreではなくRealtime Databaseの共有ルームと認証・アクセス制御を維持。実機複数端末での新機能試験は別途。
- 鬼の外見を高さ約5.3ブロック（従来の2倍）に拡大。教員側で直近の移動方向を推定して前方への出現位置を優先し、障害物があれば側面に調整。端末内個人練習では実際の視点方向を利用。鬼の旋回速度を制限し、約5秒間追跡、距離が23ブロックを超えた場合も離脱して再追跡まで休止。急な方向転換・ダッシュで振り切れる。ミニマップの黄色い矢印は自分の視点方向。

## 3.6（2026.12.28）鬼の滑らかな移動
- 周辺の移動可能な生徒を距離順で選び、鬼同士の追跡対象を分散。近距離（5.5ブロック以内）に到達してから3秒で追跡を打ち切り、次に近い別の生徒に移る。接近自体は最大5秒。離れた相手をすぐに再追跡しない。
- 追跡相手がいない時も曲線的に走り回る。方向転換・壁回避に旋回制限を設ける。各端末では250msごとの共有位置を描画フレーム間で補間し、足と腕を動かす。クイズ中の保護・コイン報酬・鬼の出現数は維持。

## 3.7（2026.12.28）土地・ショップ保護・記述問題・成績保存
- 自分の土地（4×4）を水色地面と境界、ミニマップのMY印・距離・方角で案内。青灰色の共有建築帯と区別。
- ショップを開くと鬼から最大8秒保護、開始から30秒の再使用制限。閉じる・移動・購入/その他の操作・クイズ開始で解除。ホスト側の既存pick要求で制御、Firebaseルール変更なし。
- 記述問題は正解30コイン（速答なし）、4択は従来通り速答最大5。連続正解・復習は維持。終了時に成績CSV保存を強調、削除・閉じる前に未保存を警告。

## 3.7.2 解答後の進行
回答後はタイマーを非表示にし、自動モードは正解約0.65秒、不正解・時間切れ約1.5秒の結果表示後に次問または探索へ。手動モードは次問・世界のボタンを待ちます。

## 3.7.3 大会準備
大会時間は5・7・10・15・20・25分（標準10分）。ルーム作成しURLを共有、1人以上参加し有効な問題があると開始可能。開始できない理由とCSVエラーを画面に表示。「標準問題に戻す」で標準デッキに復帰できます。

## 3.7.4 参加者管理
ROOM CODE欄に現在の参加人数、ログイン名、大会開始ボタンと開始可否を表示します。大会開始前は名前をクリックして確認後にその参加登録だけを解除できます。参加者はログイン画面へ戻り、適切な名前で再参加できます。進行中・終了後の退出操作は成績の整合性のため無効です。Firebaseルールの members/$uid はルーム所有者による開始前の削除だけを追加しています。

## 3.7.5 探索・対戦
大会開始時は全員同時に探索開始し、以後はそれぞれの最終回答・世界に戻る時刻から個別に探索時間を計測します。近くの参加者には大きな対戦申込／キャンセルを表示、相手側には承諾／拒否を表示（効果音付き）。キャンセルした相手は一度離れるまで再表示しません。クイズ・ショップ・対戦中との重複を避けます。
採点時の通信順序によって「世界に戻る」を押せない場合を解消し、自動次問へ移った直後も5秒間は帰還できます。位置同期は描画停止と独立して2.5秒間隔で更新され、至近距離では名前を補助表示します。

## 3.7.6 安定性改善
開始時は受付を閉じてから最終参加者一覧を確定し、通信障害時は状態確認後に再開します。重複する先頭4桁の参加番号がある場合は開始できません。CSVの引用符・列数・重複見出しを検証。回答・次問のクリックを同期待ちの間に受け付け、旧ルームからの応答で新規ゲームに影響が出ないよう修正しました。教員側の大会終了処理は通信障害時に再試行します。教員画面を大会中に閉じないでください。建築は仲間と重なる位置を禁止し、閉じ込められた場合は安全な位置へ移動。アバター名札は描画距離と一致し、至近距離でも補助表示します。

## 3.7.7 参加者ロビー
参加ボタンの下に、参加後の同じルームのログイン人数と名前を表示します。教員が参加者を退出させると一覧も更新します。表示用データは名前と人数のみで、アカウントID・登録時刻は含みません。参加前・大会開始後は一覧の読み取りを許可せず、退出・終了時は画面から消去します。

## 3.7.8 鬼の出現頻度・吹き飛び・アバター補間
- 教員画面で鬼の出現間隔を45 / 60 / 90 / 120 / 150秒から選択（標準60秒、OFF・鬼の体数設定は従来どおり）。出現時間は15秒。全参加者がクイズ中などで出現できない時は2秒ごとに対象を再確認し、次の間隔は実際の出現時から数える。
- 捕まると従来どおり最大5コインを失い、地形を調べて鬼から離れる方向を優先した約50ブロックの放物線飛行（約3秒）。着地点の穴・河川・障害物や飛行経路・境界を確認。安全な50ブロック先がない場合は45〜5ブロックへ段階短縮、さらに不可能なら安全地点へ復帰。飛行中の操作と対戦開始を抑止、クイズ開始直前には捕まらない。
- 他の参加者は実座標と描画座標を分離し、毎フレーム補間して移動や名前ラベル・ミニマップを滑らかに表示。急なワープは追従を優先。近接対戦や判定は従来どおり実座標を使用。位置の送信は400ms間隔（静止時heartbeat約2.5秒）のままで通信量を増やさない。

## 3.7.9 鬼の出現位置を分散
- 出現間隔は標準90秒（45 / 60 / 90 / 120 / 150 秒、OFFも選択可）。出現時間は15秒のまま。
- 赤鬼・青鬼は毎回抽選した参加者の周囲約10〜20ブロックにランダム出現。同一ウェーブは別の参加者を優先し、鬼の間隔は25ブロック以上を優先。建物や河川・障害物が多い場合は安全な場所で最大限離す。過去1ウェーブの出現地点と重ならないようにする。参加者や出現可能地点がなければ2秒後に再確認。吹き飛び・アバター補間・位置送信間隔は3.7.8のまま。

## 3.7.10 吹き飛びの実時間補正
- 鬼に捕まった時刻（ホスト基準）とブラウザーの単調増加時計を使い、低フレームレートや受信遅延でも約3秒で飛び終わる。タブを戻した時も期限に応じて飛行を進める。
- フレーム間で飛ぶ距離が長くても放物線上を最大0.15ブロック間隔で衝突判定し、飛行中に追加された障害物や着地点の穴を回避。クイズの割り込み時は安全な地点に着地してから開始する。

## 3.7.11 ゲーム音声
- オリジナルBGMと効果音を追加。教員設定でそれぞれオン／オフ（初期値オン）。クイズ・対戦中はBGMの音量を下げます。参加者は自端末で消音可能（教員設定オフを上書き不可）。
- 音声は端末内再生で、BGMの初回取得以外に通信は増えません。

## 3.7.12 HUD・トランポリン
残り時間から場のコインまでのHUDを半透明化し、探索時間とイベント表示を右側ミニマップの下へ移動。トランポリンは12箇所で、進行方向（静止時は視点）へ平地で約60ブロック飛びます。飛行中の視点操作で進路を変更でき、地形や境界に衝突すると安全に停止します。

## 3.7.13 クイズからの帰還と通信同期

- 一度採点されたセットは、次の未回答問題の途中でも時間制限なく「世界に戻る」を選択できます。最初の未採点問題ではまだ無効です。
- 次の未回答問題は次のセットで再出題し、既に採点済みの問題は重複採点しません。同じセットの遅延帰還要求を受理し、新しいセットに古い要求を適用しません。
- 探索時間は教員側で帰還が確定した時刻から個別に計測します。自動／手動の出題・次問設定は維持し、通信失敗時は再操作できるようにしました。

## 3.7.14 鬼の出現・捕獲処理の負荷軽減

- 密集時の鬼出現や吹き飛び判定で同一tick内の地形判定を再利用。次tickには持ち越さず、建築・掘削・修復・バリアの変化を反映します。
- 地形更新番号を使い、鬼・コイン・成績だけの同期で全ブロックの再シリアライズを避けます。旧版ルームは従来判定にフォールバックします。鬼の出現位置、速度、追跡、捕獲、物理、報酬は変更しません。

## 3.7.15 操作改善

- ミニマップ自分の方向矢印を拡大。全探索モードでT／クイズボタンから個別に出題可能。
- H／アイテムボタンで半透明ガイド表示、H・Esc・閉じるで復帰。試合時間は停止しません。

## 3.7.16 音量設定

- 音量ボタンから効果音・BGMを別々にON/OFF、0〜100%調整できます。設定は端末内に保存し、教員OFFを優先します。100%は従来と同じ音量です。


## 3.7.17 地下6層・しゃがむ・飛行中マウス操舵

- 地下は6層（-1〜-6）。第6層を掘り抜けて落ちたら安全な地面の上空に復帰します。地形同期の掘削上限は従来どおりです。
- Cキーまたはタッチ↓ボタンを押してしゃがむと視点と当たり判定が低くなり、1ブロックの通路を通れます。離しても天井に当たる場所では立ち上がらず、空間が確保されたら立ち上がります。しゃがみ中は低速・ジャンプ不可。
- トランポリン飛行中は視点固定／ドラッグに加えて、未固定のマウス移動でも進行方向を変えられます。タッチではドラッグ。水平速度・重力・衝突判定は従来のままです。
- arenaRooms の positions（y≥-8・任意boolean crouched）、requests（py≥-8、remove y≥-6）のみFirebaseルールの事前更新が必要です。
