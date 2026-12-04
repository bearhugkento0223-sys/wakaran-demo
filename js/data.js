// ===========================================
// ダミーデータと保存の仕組み
// データはブラウザの localStorage（ブラウザ内の小さな保存場所）に入れます。
// 再読み込みしても消えません。
// ===========================================

// データの形を変えたら末尾の数字を上げる（古い保存データを使わず、新しい初期データで始まる）
const STORAGE_KEY = "wakaran-demo-v4";

// 「◯分前」を作るための基準
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// 初期状態のデータを作る（初期化ボタンでもこれに戻ります）
function createInitialData() {
  const now = Date.now();

  return {
    started: false, // はじめての画面を通ったかどうか

    // 自分（id は "me"）
    meId: "me",

    // ベータ版：経営学部1年のみ。名前は実在の学生と被らないよう聖書の人物名
    users: [
      { id: "me",  nickname: "ダビデ",   grade: 1, faculty: "経営学部", points: 50 },
      { id: "u1",  nickname: "エステル", grade: 1, faculty: "経営学部", points: 120 },
      { id: "u2",  nickname: "ペテロ",   grade: 1, faculty: "経営学部", points: 210 },
      { id: "u3",  nickname: "ルツ",     grade: 1, faculty: "経営学部", points: 85 },
      { id: "u4",  nickname: "モーセ",   grade: 1, faculty: "経営学部", points: 150 },
      { id: "u5",  nickname: "ヨシュア", grade: 1, faculty: "経営学部", points: 30 },
      { id: "u6",  nickname: "デボラ",   grade: 1, faculty: "経営学部", points: 95 },
      { id: "u7",  nickname: "パウロ",   grade: 1, faculty: "経営学部", points: 180 },
      { id: "u8",  nickname: "ミリアム", grade: 1, faculty: "経営学部", points: 70 },
      { id: "u9",  nickname: "ヤコブ",   grade: 1, faculty: "経営学部", points: 55 },
      { id: "u10", nickname: "ヨハネ",   grade: 1, faculty: "経営学部", points: 20 },
    ],

    courses: [
      { id: "c1", name: "企業論", period: "月曜2限" },
      { id: "c2", name: "ビジネス価値創造概論", period: "木曜1限" },
    ],

    // 自分が履修している授業（登録画面で最初からチェックが入っている）
    myCourses: ["c1", "c2"],

    // 投稿
    // type: "teach"＝教えて！ / "coop"＝協力
    // status: "open"＝募集中 / "matched"＝やりとり中 / "done"＝完了
    posts: [
      // ----- 企業論（月曜2限） -----
      {
        // 申請が来ている自分の投稿（発表用）
        id: "p2", type: "teach", courseId: "c1", authorId: "me",
        title: "「所有と経営の分離」がイメージできない",
        body: "授業で出てきた「所有と経営の分離」が、株主と経営者のどういう関係なのかピンときません。小レポートで説明しないといけないので、身近な会社の例で教えてほしいです。",
        createdAt: now - 50 * MIN, status: "open",
        applicants: [{ userId: "u8", at: now - 30 * MIN }, { userId: "u7", at: now - 12 * MIN }],
        approvedId: null, comments: [], helpful: false,
      },
      {
        id: "p1", type: "teach", courseId: "c1", authorId: "u5",
        title: "株式会社と合同会社の違いがわかりません",
        body: "第4回の小テストで間違えました。出資者の責任の範囲や、意思決定のしかたがどう違うのか、表にまとめて教えてもらえるとうれしいです。",
        createdAt: now - 2 * HOUR, status: "open",
        applicants: [{ userId: "u4", at: now - 1 * HOUR }],
        approvedId: null, comments: [], helpful: false,
      },
      {
        id: "p4", type: "coop", courseId: "c1", authorId: "u3",
        title: "企業分析レポート、一緒に有価証券報告書を読みませんか",
        body: "同じ業界の2社を比べる課題です。有価証券報告書のどこを見ればいいか、空きコマに一緒に読み進められる人を探しています。",
        createdAt: now - 4 * HOUR, status: "open",
        applicants: [], approvedId: null, comments: [], helpful: false,
      },
      {
        id: "p6", type: "teach", courseId: "c1", authorId: "u6",
        title: "コーポレートガバナンスのレポート、序論を見てほしい",
        body: "「問いがぼんやりしている」とコメントをもらいました。序論の200字だけ読んで、問いの立て方をアドバイスしてもらえませんか。",
        createdAt: now - 9 * HOUR, status: "open",
        applicants: [], approvedId: null, comments: [], helpful: false,
      },

      // ----- ビジネス価値創造概論（木曜1限） -----
      {
        // 承認済みで、やりとり中の自分の投稿（発表用）
        id: "p3", type: "teach", courseId: "c2", authorId: "me",
        title: "ビジネスモデルキャンバスの「価値提案」が埋められない",
        body: "大学の近くのカフェを題材にキャンバスを書いています。「価値提案」の欄に何を書けばいいのか分からず、手が止まっています。一緒に考えてほしいです。",
        createdAt: now - 1 * DAY, status: "matched",
        applicants: [{ userId: "u2", at: now - 23 * HOUR }],
        approvedId: "u2",
        comments: [
          { userId: "u2", text: "承認ありがとうございます！いま「価値提案」には何と書いていますか？", at: now - 22 * HOUR },
          { userId: "me", text: "「おいしいコーヒー」しか思いつかなくて…", at: now - 21 * HOUR },
          { userId: "u2", text: "お客さんが何に困っているかから考えると書きやすいですよ。木曜1限のあと、図書館で一緒に見ましょうか？", at: now - 20 * HOUR },
        ],
        helpful: false,
      },
      {
        id: "p5", type: "teach", courseId: "c2", authorId: "u10",
        title: "「顧客価値」と「価格」の違いがわからない",
        body: "授業で「価値は価格とは違う」と言われましたが、どう違うのかうまく説明できません。具体例があると助かります。",
        createdAt: now - 6 * HOUR, status: "open",
        applicants: [], approvedId: null, comments: [], helpful: false,
      },
      {
        id: "p7", type: "coop", courseId: "c2", authorId: "u9",
        title: "グループワークの新規事業アイデア、一緒に考えませんか",
        body: "来週の発表に向けて、学生向けの新しいサービス案を出す課題です。アイデア出しを一緒にやってくれる人を探しています。",
        createdAt: now - 1 * DAY - 3 * HOUR, status: "open",
        applicants: [], approvedId: null, comments: [], helpful: false,
      },
      {
        id: "p8", type: "teach", courseId: "c2", authorId: "u1",
        title: "デザイン思考の5つのステップを整理したい",
        body: "「共感・問題定義・アイデア・試作・テスト」の違いがあいまいです。特に「共感」と「問題定義」の分け方を教えてほしいです。",
        createdAt: now - 2 * DAY, status: "open",
        applicants: [], approvedId: null, comments: [], helpful: false,
      },
    ],

    // フォローしている人の id（前に教えてもらったパウロを、最初からフォロー中にしておく）
    following: ["u7"],
    // フォロー中の人との個別チャット（相手の id ごとのメッセージ）
    dms: {
      u7: [
        { userId: "u7", text: "この前の企業論のレポート、提出できましたか？", at: now - 2 * DAY },
        { userId: "me", text: "できました！パウロさんのおかげです。ありがとうございました。", at: now - 2 * DAY + 20 * MIN },
        { userId: "u7", text: "よかったです！また何かあれば気軽に聞いてくださいね。", at: now - 2 * DAY + 40 * MIN },
      ],
    },
    blockedUsers: [],  // ブロックした人の id
    hiddenPosts: [],   // 通報して非表示にした投稿の id
    pointLog: [],      // 自分のポイントの記録（いつ・何で・何pt）
    tutorial: { active: false, postId: null }, // 体験モードの進み具合
  };
}

// ----- ポイントのルール -----
// ポイントは「役に立った」「完了」が押されたときだけ入る（申請だけでは入らない）
const POINTS = {
  helpful: 10, // 役に立った：投稿者が押すと、教えてくれた相手に入る
  done: 10,    // 完了：押すと、2人ともに入る
};

// ----- 読み込み・保存・初期化 -----

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      // 前の段階で保存したデータに、新しく増えた項目を足す
      return Object.assign(createInitialData(), JSON.parse(saved));
    }
  } catch (e) {
    // 壊れていたら初期状態から
  }
  return createInitialData();
}

let db = loadData();

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function resetData() {
  db = createInitialData();
  saveData();
}

// ----- よく使う取り出し方 -----

function getUser(id) { return db.users.find((u) => u.id === id); }
function getCourse(id) { return db.courses.find((c) => c.id === id); }
function getPost(id) { return db.posts.find((p) => p.id === id); }
function me() { return getUser(db.meId); }
