// ===========================================
// ワカラン（仮） 画面の切りかえと表示
// URLの「#/home」などの部分を見て、表示する画面を決めます。
// ===========================================

// ----- 小さな道具 -----

// 入力された文字をそのまま安全に表示するための変換
function esc(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// 「◯分前」「◯時間前」の表示
function timeAgo(time) {
  const diff = Date.now() - time;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "たった今";
  if (min < 60) return `${min}分前`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}時間前`;
  return `${Math.floor(hour / 24)}日前`;
}

// 名前の出し方（安全ルール）
// フォローするまでは「匿名ユーザー」、フォローした相手だけニックネームを出す
// （ランキングだけは例外で、全員の名前を出す）
function isNameVisible(userId) {
  return userId === db.meId || db.following.includes(userId);
}

// 名前だけ（「◯年」なし）。そのまま表示するときは esc() を通す
function shortName(userId) {
  const user = getUser(userId);
  if (!user) return "退会したユーザー";
  if (userId === db.meId) return "あなた";
  return isNameVisible(userId) ? user.nickname : "匿名ユーザー";
}

// 名前＋学年（例：「匿名ユーザー・1年」）。安全に表示できる形で返す
function displayName(userId) {
  const user = getUser(userId);
  if (!user || userId === db.meId) return esc(shortName(userId));
  return `${esc(shortName(userId))}・${user.grade}年`;
}

const TYPE_LABEL = { teach: "教えて！", coop: "協力" };
const STATUS_LABEL = { open: "募集中", matched: "やりとり中", done: "完了" };

// ブロック・通報で隠したものを除いた投稿
function visiblePosts() {
  return db.posts.filter(
    (p) => !db.hiddenPosts.includes(p.id) && !db.blockedUsers.includes(p.authorId)
  );
}

// 投稿1件ぶんの表示
function postItem(post, showCourse = false) {
  const course = getCourse(post.courseId);
  const count = post.applicants.length;
  return `
    <a class="post-item" href="#/detail/${post.id}">
      <div class="post-meta">
        <span class="badge badge-${post.type}">${TYPE_LABEL[post.type]}</span>
        ${showCourse && course ? `<span class="muted">${esc(course.name)}</span>` : ""}
        <span class="status status-${post.status}">${STATUS_LABEL[post.status]}</span>
      </div>
      <p class="post-title">${esc(post.title)}</p>
      <p class="post-body">${esc(post.body)}</p>
      <div class="post-foot muted">
        <span>${displayName(post.authorId, post)}</span>
        <span>${timeAgo(post.createdAt)}</span>
        ${count ? `<span>申請 ${count}件</span>` : ""}
      </div>
    </a>
  `;
}

// 詳細画面：自分の投稿のとき → 申請者一覧（承認できるのは投稿者だけ）
function applicantSection(post) {
  if (post.status !== "open") {
    return `
      <section class="block">
        <h2>やりとりの相手</h2>
        <p class="partner-row">${displayName(post.approvedId, post)} <span class="muted">を承認しました</span></p>
        <a class="btn btn-block" href="#/chat/${post.id}">やりとり画面を開く</a>
      </section>
    `;
  }
  const list = post.applicants.filter((a) => !db.blockedUsers.includes(a.userId));
  return `
    <section class="block">
      <h2>申請者 <span class="muted">${list.length}人</span></h2>
      ${list.length ? `
        <ul class="applicant-list">
          ${list.map((a) => `
            <li class="applicant">
              <div>
                <p class="applicant-name">${displayName(a.userId, post)}</p>
                <p class="muted applicant-sub">${esc(getUser(a.userId).faculty)}・${timeAgo(a.at)}に申請</p>
                <div class="safety safety-inline">
                  <button type="button" data-action="block" data-user="${a.userId}">ブロック</button>
                  <button type="button" data-action="report-user" data-user="${a.userId}">通報</button>
                </div>
              </div>
              <button class="btn btn-small" type="button" data-action="approve"
                data-id="${post.id}" data-user="${a.userId}">承認</button>
            </li>
          `).join("")}
        </ul>
        <p class="note muted">承認すると、コメントでやりとりできるようになります。相手の名前は、フォローすると表示されます。</p>
      ` : `<p class="empty muted">まだ申請はありません</p>`}
    </section>
  `;
}

// 詳細画面：ほかの人の投稿のとき → 申請ボタン
function applySection(post) {
  const applied = post.applicants.some((a) => a.userId === db.meId);
  const label = post.type === "teach" ? "教えられます（申請する）" : "一緒にやりたい（申請する）";
  let button;
  if (post.approvedId === db.meId) {
    // 自分が承認された → やりとりへ
    button = `
      <p class="partner-row">${displayName(post.authorId, post)} <span class="muted">に承認されました</span></p>
      <a class="btn btn-block" href="#/chat/${post.id}">やりとり画面を開く</a>
    `;
  } else if (applied && post.status === "open") {
    button = `
      <button class="btn btn-block btn-outline" type="button" disabled>申請済み・承認を待っています</button>
      <button class="demo-link" type="button" data-action="demo-approve" data-id="${post.id}">（発表用）投稿者に承認されたことにする</button>
    `;
  } else if (post.status !== "open") {
    button = `<button class="btn btn-block btn-outline" type="button" disabled>この投稿の募集は終わりました</button>`;
  } else {
    button = `<button class="btn btn-block" type="button" data-action="apply" data-id="${post.id}">${label}</button>`;
  }
  return `
    <section class="block">
      <p class="muted">申請 ${post.applicants.length}件</p>
      ${button}
      <p class="note muted">承認されるとやりとりできます。お互いの名前は、フォローするまで表示されません。</p>
    </section>
  `;
}

// やりとりの相手（自分が当事者でなければ null）
function chatPartnerId(post) {
  if (!post.approvedId) return null;
  if (post.authorId === db.meId) return post.approvedId;
  if (post.approvedId === db.meId) return post.authorId;
  return null;
}

// 承認する（投稿者が申請者の中から1人選ぶ）
function approve(post, userId) {
  post.approvedId = userId;
  post.status = "matched";
  saveData();
}

// 発表用：相手からの自動返信（本物のアプリでは相手が実際に書きます）
const DEMO_REPLIES = [
  "ありがとうございます！よろしくお願いします。",
  "了解です。わからないところをもう少し詳しく教えてもらえますか？",
  "それなら、空きコマに図書館で一緒に見ましょうか。",
  "いいですね、その時間で大丈夫です！",
];
function demoReply(post) {
  const partnerId = chatPartnerId(post);
  if (!partnerId) return;
  setTimeout(() => {
    const count = post.comments.filter((c) => c.userId === partnerId).length;
    post.comments.push({
      userId: partnerId,
      text: DEMO_REPLIES[count % DEMO_REPLIES.length],
      at: Date.now(),
    });
    saveData();
    if (location.hash === "#/chat/" + post.id) {
      render();
      scrollChatToEnd();
    }
  }, 1500);
}

// ----- ポイント -----

function addPoints(userId, amount, reason) {
  const user = getUser(userId);
  if (!user) return;
  user.points += amount;
  if (userId === db.meId) {
    db.pointLog.push({ amount, reason, at: Date.now() });
  }
}

// ポイント順に並べて順位をつける（同じポイントなら同じ順位）
function rankedUsers() {
  const users = db.users
    .filter((u) => !db.blockedUsers.includes(u.id))
    .sort((a, b) => b.points - a.points);
  let rank = 0;
  let prev = null;
  return users.map((u, i) => {
    if (u.points !== prev) rank = i + 1;
    prev = u.points;
    return { ...u, rank };
  });
}
function myRank() {
  return rankedUsers().find((u) => u.id === db.meId).rank;
}
// 順位が上がったときだけ「（9位→8位）」を付ける
function rankChange(before) {
  const after = myRank();
  return after < before ? `（ランキング ${before}位→${after}位）` : "";
}

// ブロック・通報したユーザーを見えなくする
function hideUser(userId) {
  if (!db.blockedUsers.includes(userId)) db.blockedUsers.push(userId);
  db.following = db.following.filter((f) => f !== userId);
  saveData();
  // 今いる画面がその人の投稿ややりとりなら、ホームへ
  const { name, param } = currentRoute();
  const post = param && getPost(param);
  if (post && (name === "detail" || name === "chat") &&
      (post.authorId === userId || chatPartnerId(post) === userId)) {
    go("#/home");
  } else if (name === "dm" && param === userId) {
    go("#/talk");
  } else {
    render();
  }
}

// 画面の上に少しだけ出るお知らせ
let toastTimer;
function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.add("is-show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-show"), 2200);
}

// やりとり画面の「役に立った」「完了」
function pointActions(post, partner) {
  const isAuthor = post.authorId === db.meId;
  const nick = esc(shortName(partner.id));

  let helpful;
  if (isAuthor) {
    helpful = post.helpful
      ? `<button class="btn btn-outline btn-small" type="button" disabled>送信済み</button>`
      : `<button class="btn btn-outline btn-small" type="button" data-action="helpful" data-id="${post.id}">役に立った</button>`;
  } else {
    helpful = `<p class="point-note muted">${post.helpful
      ? `「役に立った」をもらいました（+${POINTS.helpful}pt）`
      : `相手が「役に立った」を押すと +${POINTS.helpful}pt`}</p>`;
  }

  const done = post.status === "done"
    ? `<button class="btn btn-small" type="button" disabled>完了しました</button>`
    : `<button class="btn btn-small" type="button" data-action="done" data-id="${post.id}">完了にする</button>`;

  return `
    <div class="point-actions">
      <div class="point-buttons">${helpful}${done}</div>
      <p class="point-note muted">
        ${isAuthor ? `役に立った：${nick}さんに +${POINTS.helpful}pt<br>` : ""}完了：2人とも +${POINTS.done}pt
      </p>
    </div>
  `;
}

// メッセージ1件の吹き出し（やりとり画面・個別チャット共通）
function chatMsg(c) {
  const mine = c.userId === db.meId;
  return `
    <li class="chat-msg ${mine ? "is-mine" : ""}">
      <p class="bubble">${esc(c.text).replace(/\n/g, "<br>")}</p>
      <span class="chat-time muted">${mine ? "" : esc(shortName(c.userId)) + "・"}${timeAgo(c.at)}</span>
    </li>
  `;
}

// マッチングした（承認した・された）やりとりの一覧。新しいメッセージ順
function matchedChats() {
  return db.posts
    .filter((p) => chatPartnerId(p) && !db.hiddenPosts.includes(p.id) && !db.blockedUsers.includes(chatPartnerId(p)))
    .map((post) => ({ post, partner: getUser(chatPartnerId(post)), last: post.comments.slice(-1)[0] }))
    .sort((a, b) => (b.last ? b.last.at : 0) - (a.last ? a.last.at : 0));
}

// チャット一覧の1行
function talkRow({ href, name, sub, last, tag }) {
  const preview = last
    ? (last.userId === db.meId ? "あなた：" : "") + last.text.replace(/\n/g, " ")
    : "まだメッセージはありません";
  return `
    <li>
      <a class="talk-row" href="${href}">
        <span class="talk-avatar" aria-hidden="true">${esc(name.slice(0, 1))}</span>
        <span class="talk-main">
          <span class="talk-top">
            <b class="talk-name">${esc(name)}</b>
            ${tag ? `<span class="talk-tag">${tag}</span>` : ""}
            <span class="talk-time muted">${last ? timeAgo(last.at) : ""}</span>
          </span>
          <span class="talk-sub muted">${esc(sub)}</span>
          <span class="talk-preview">${esc(preview)}</span>
        </span>
      </a>
    </li>
  `;
}

// 個別チャットの自動返信（発表用。本物のアプリでは相手が実際に書きます）
const DM_REPLIES = [
  "メッセージありがとうございます！どうしましたか？",
  "なるほど、それなら一緒に見ましょうか。",
  "空きコマなら図書館に行けますよ。",
  "了解です、ではその時間で！",
];
function demoDmReply(userId) {
  setTimeout(() => {
    const msgs = db.dms[userId] || (db.dms[userId] = []);
    const count = msgs.filter((m) => m.userId === userId).length;
    msgs.push({ userId, text: DM_REPLIES[count % DM_REPLIES.length], at: Date.now() });
    saveData();
    if (location.hash === "#/dm/" + userId) {
      render();
      scrollChatToEnd();
    }
  }, 1500);
}

function scrollChatToEnd() {
  window.scrollTo(0, document.body.scrollHeight);
}

// ----- 画面ごとの中身 -----

let homeFilter = "all"; // ホームの絞り込み（all / teach / coop）

const screens = {
  // 体験モードの完了画面（中身は tutorial.js）
  "tutorial-done": Tutorial.doneScreen,

  // はじめての画面
  welcome: {
    title: "",
    noChrome: true,
    render: () => `
      <div class="welcome">
        <!-- アプリアイコン（icons/icon.svg と同じ絵。ファイルを読み込まずに表示できるよう直接書いている） -->
        <svg class="welcome-icon" viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" fill="#1F5FD6"/><path d="M110 110 h292 a50 50 0 0 1 50 50 v176 a50 50 0 0 1 -50 50 h-150 l-74 64 v-64 h-68 a50 50 0 0 1 -50 -50 v-176 a50 50 0 0 1 50 -50z" fill="#FFFFFF"/><path d="M196 178 v52" fill="none" stroke="#111111" stroke-width="34" stroke-linecap="round"/><path d="M196 178 h126 v40 q0 92 -100 132" fill="none" stroke="#111111" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <p class="welcome-name">ワカラン<small>（仮）</small></p>
        <p class="welcome-lead">課題がわからない人と、教えられる人をつなぐ。</p>
        <ol class="welcome-steps">
          <li><b>投稿する</b><span>「教えて！」や「協力」で、困っていることを書く</span></li>
          <li><b>申請が届く</b><span>わかる人・一緒にやりたい人から申請が来る</span></li>
          <li><b>承認してやりとり</b><span>承認した相手とやりとり。フォローすると名前が見える</span></li>
          <li><b>ポイントがたまる</b><span>「役に立った」「完了」でポイント。ランキングに載る</span></li>
        </ol>
        <button class="btn btn-block" type="button" data-action="tutorial-start">体験してみる（約1分）</button>
        <button class="btn btn-block btn-outline welcome-start" type="button" data-action="start">はじめる（自由に見る）</button>
        <p class="note muted welcome-privacy">ログインや名前・メールの入力はいりません。入力した内容はこのスマホの中だけに保存され、外部には送信されません。</p>
      </div>
    `,
  },

  // 授業の登録
  courses: {
    title: "授業の登録",
    back: true,
    render: () => `
      <p class="muted">履修している授業を選んでください。選んだ授業の投稿がホームに表示されます。</p>
      <ul class="check-list">
        ${db.courses.map((c) => `
          <li>
            <label class="check-row">
              <input type="checkbox" name="course" value="${c.id}" ${db.myCourses.includes(c.id) ? "checked" : ""}>
              <span>${esc(c.name)}${c.period ? `<small class="muted course-period">${esc(c.period)}</small>` : ""}</span>
            </label>
          </li>
        `).join("")}
      </ul>
      <h2>一覧にない授業を追加</h2>
      <div class="add-row">
        <input class="input" id="newCourse" type="text" placeholder="例：マーケティング入門" maxlength="30">
        <button class="btn btn-outline" type="button" data-action="add-course">追加</button>
      </div>
      <div class="actions">
        <button class="btn btn-block" type="button" data-action="save-courses">この授業で登録する</button>
      </div>
    `,
  },

  // ホーム（投稿一覧）
  home: {
    title: "ホーム",
    tab: "home",
    render: () => {
      const filters = [
        ["all", "すべて"],
        ["teach", "教えて！"],
        ["coop", "協力"],
      ];
      const posts = visiblePosts().filter((p) => homeFilter === "all" || p.type === homeFilter);

      const sections = db.myCourses.map((courseId) => {
        const course = getCourse(courseId);
        if (!course) return "";
        const list = posts
          .filter((p) => p.courseId === courseId)
          .sort((a, b) => b.createdAt - a.createdAt);
        return `
          <section class="course-section">
            <h2 class="course-head"><span>${esc(course.name)}${course.period ? `<small class="muted course-period">${esc(course.period)}</small>` : ""}</span><span class="muted">${list.length}件</span></h2>
            ${list.length
              ? list.map((p) => postItem(p)).join("")
              : `<p class="empty muted">まだ投稿はありません</p>`}
          </section>
        `;
      }).join("");

      return `
        <div class="segment" role="tablist">
          ${filters.map(([key, label]) => `
            <button type="button" role="tab" class="segment-btn ${homeFilter === key ? "is-active" : ""}"
              aria-selected="${homeFilter === key}" data-action="filter" data-filter="${key}">${label}</button>
          `).join("")}
        </div>
        ${db.myCourses.length
          ? sections
          : `<p class="empty muted">授業が登録されていません</p>`}
        <a class="link-row" href="#/courses">履修している授業を編集する</a>
      `;
    },
  },

  // 投稿の詳細
  detail: {
    title: "投稿の詳細",
    back: true,
    render: (id) => {
      const post = getPost(id);
      if (!post) return `<p class="empty muted">投稿が見つかりません</p>`;
      const course = getCourse(post.courseId);
      const isMine = post.authorId === db.meId;

      return `
        <article class="detail">
          <div class="post-meta">
            <span class="badge badge-${post.type}">${TYPE_LABEL[post.type]}</span>
            <span class="muted">${course ? esc(course.name) : ""}</span>
            <span class="status status-${post.status}">${STATUS_LABEL[post.status]}</span>
          </div>
          <h2 class="detail-title">${esc(post.title)}</h2>
          <p class="detail-body">${esc(post.body).replace(/\n/g, "<br>")}</p>
          <div class="post-foot muted">
            <span>${displayName(post.authorId, post)}</span>
            <span>${timeAgo(post.createdAt)}</span>
          </div>
          ${isMine ? "" : `
          <div class="safety">
            <button type="button" data-action="block" data-user="${post.authorId}">投稿者をブロック</button>
            <button type="button" data-action="report-post" data-id="${post.id}">この投稿を通報</button>
          </div>`}
        </article>
        ${isMine ? applicantSection(post) : applySection(post)}
      `;
    },
  },

  // やりとり画面（承認後だけ開ける）
  chat: {
    title: "やりとり",
    tab: "talk",
    back: true,
    render: (id) => {
      const post = getPost(id);
      const partnerId = post && chatPartnerId(post);
      if (!partnerId) {
        return `<p class="empty muted">承認されたあとに、やりとりできるようになります</p>`;
      }
      const partner = getUser(partnerId);
      return `
        <div class="chat-head">
          <div class="chat-head-row">
            <p class="chat-partner">${esc(shortName(partner.id))}<span class="muted">${partner.grade}年・${esc(partner.faculty)}${isNameVisible(partner.id) ? "" : "・フォローすると名前が見えます"}</span></p>
            ${followButton(partner.id)}
          </div>
          <a class="chat-post muted" href="#/detail/${post.id}">投稿：${esc(post.title)}</a>
          <div class="safety">
            <button type="button" data-action="block" data-user="${partner.id}">ブロック</button>
            <button type="button" data-action="report-user" data-user="${partner.id}">通報</button>
          </div>
        </div>

        ${pointActions(post, partner)}

        <ul class="chat-list" id="chatList">
          <li class="chat-system muted">承認されました。コメントでやりとりできます（名前はフォローすると表示されます）</li>
          ${post.comments.map(chatMsg).join("")}
          ${post.status === "done" ? `<li class="chat-system muted">このやりとりは完了しました</li>` : ""}
        </ul>

        ${post.status === "done" ? "" : `
        <form class="chat-form" id="chatForm" data-id="${post.id}">
          <button class="chip" type="button" data-action="meet">会う約束を提案</button>
          <div class="chat-input-row">
            <textarea class="input chat-input" name="text" rows="1" placeholder="コメントを入力"></textarea>
            <button class="btn btn-small" type="submit">送信</button>
          </div>
        </form>`}
      `;
    },
  },

  // チャット一覧（マッチングした人・フォロー中の人）
  talk: {
    title: "チャット",
    tab: "talk",
    render: () => {
      const matched = matchedChats();
      const follows = db.following
        .filter((id) => !db.blockedUsers.includes(id))
        .map(getUser).filter(Boolean)
        .map((u) => ({ user: u, last: (db.dms[u.id] || []).slice(-1)[0] }))
        .sort((a, b) => (b.last ? b.last.at : 0) - (a.last ? a.last.at : 0));

      return `
        <h2 class="talk-head">マッチングした人 <span class="muted">${matched.length}件</span></h2>
        ${matched.length ? `
          <ul class="talk-list">
            ${matched.map(({ post, partner, last }) => talkRow({
              href: "#/chat/" + post.id,
              name: shortName(partner.id),
              sub: "投稿：" + post.title,
              last,
              tag: post.status === "done" ? "完了" : "やりとり中",
            })).join("")}
          </ul>
        ` : `<p class="empty muted">まだいません。申請が承認されると、ここに表示されます</p>`}

        <h2 class="talk-head">フォロー中の人 <span class="muted">${follows.length}人</span></h2>
        ${follows.length ? `
          <ul class="talk-list">
            ${follows.map(({ user, last }) => talkRow({
              href: "#/dm/" + user.id,
              name: shortName(user.id),
              sub: `${user.grade}年・${user.faculty}`,
              last,
            })).join("")}
          </ul>
        ` : `<p class="empty muted">まだいません。やりとりした相手をフォローすると、ここから話せます</p>`}

        <p class="note muted">安全のため、チャットできるのは「申請を承認した・された相手」と「フォローしている人」だけです。</p>
      `;
    },
  },

  // フォロー中の人との個別チャット
  dm: {
    title: "チャット",
    tab: "talk",
    back: true,
    render: (userId) => {
      const user = getUser(userId);
      if (!user || db.blockedUsers.includes(userId)) {
        return `<p class="empty muted">このユーザーとはチャットできません</p>`;
      }
      const following = db.following.includes(userId);
      const msgs = db.dms[userId] || [];
      return `
        <div class="chat-head">
          <div class="chat-head-row">
            <p class="chat-partner">${esc(shortName(user.id))}<span class="muted">${user.grade}年・${esc(user.faculty)}</span></p>
            ${followButton(user.id)}
          </div>
          <div class="safety">
            <button type="button" data-action="block" data-user="${user.id}">ブロック</button>
            <button type="button" data-action="report-user" data-user="${user.id}">通報</button>
          </div>
        </div>

        <ul class="chat-list" id="chatList">
          ${msgs.length ? "" : `<li class="chat-system muted">${esc(shortName(user.id))}さんとのチャットです。課題のことなど気軽に話しかけてみましょう</li>`}
          ${msgs.map(chatMsg).join("")}
          ${following ? "" : `<li class="chat-system muted">フォローを外したため、メッセージは送れません</li>`}
        </ul>

        ${following ? `
        <form class="chat-form" id="chatForm" data-dm="${user.id}">
          <button class="chip" type="button" data-action="meet">会う約束を提案</button>
          <div class="chat-input-row">
            <textarea class="input chat-input" name="text" rows="1" placeholder="メッセージを入力"></textarea>
            <button class="btn btn-small" type="submit">送信</button>
          </div>
        </form>` : ""}
      `;
    },
  },

  // 投稿する
  post: {
    title: "投稿する",
    tab: "post",
    render: () => {
      const courseIds = db.myCourses.length ? db.myCourses : db.courses.map((c) => c.id);
      return `
        <form id="postForm" class="form" novalidate>
          <div class="field">
            <span class="label">種類</span>
            <div class="choice">
              <label class="choice-item">
                <input type="radio" name="type" value="teach" checked>
                <span><b>教えて！</b><small>わからない所を聞く</small></span>
              </label>
              <label class="choice-item">
                <input type="radio" name="type" value="coop">
                <span><b>協力</b><small>一緒に課題をやる</small></span>
              </label>
            </div>
          </div>

          <label class="field">
            <span class="label">授業</span>
            <select class="input" name="course">
              ${courseIds.map((id) => {
                const c = getCourse(id);
                return c ? `<option value="${c.id}">${esc(c.name)}</option>` : "";
              }).join("")}
            </select>
          </label>

          <label class="field">
            <span class="label">タイトル</span>
            <input class="input" name="title" type="text" maxlength="40" placeholder="例：所有と経営の分離がわからない">
          </label>

          <label class="field">
            <span class="label">内容</span>
            <textarea class="input textarea" name="body" rows="6" maxlength="400"
              placeholder="どこまでわかっていて、どこでつまずいているかを書くと伝わりやすいです"></textarea>
          </label>

          <p class="note muted">相手にフォローされるまで、あなたの名前は表示されません（「匿名ユーザー・${me().grade}年」と表示されます）。</p>

          <button class="btn btn-block" type="submit">投稿する</button>
        </form>
      `;
    },
  },
  ranking: {
    title: "ランキング",
    tab: "ranking",
    render: () => {
      const ranked = rankedUsers();
      const mine = ranked.find((u) => u.id === db.meId);

      return `
        <div class="my-rank">
          <p class="muted">あなたの順位</p>
          <p class="my-rank-num"><b>${mine.rank}</b>位<span class="muted"> / ${ranked.length}人中</span></p>
          <p class="my-rank-pt">${mine.points}<small>pt</small></p>
        </div>
        <p class="note muted rank-rule">ポイントは「役に立った」（+${POINTS.helpful}pt）と「完了」（+${POINTS.done}pt）でもらえます。申請しただけではもらえません。</p>
        <ol class="rank-list">
          ${ranked.map((u) => `
            <li class="rank-row ${u.id === db.meId ? "is-me" : ""}">
              <span class="rank-num ${u.rank <= 3 ? "is-top" : ""}">${u.rank}</span>
              <span class="rank-name">
                ${u.id === db.meId ? "あなた" : esc(u.nickname)}
                <small class="muted">${u.grade}年・${esc(u.faculty)}</small>
              </span>
              <span class="rank-pt">${u.points}<small>pt</small></span>
            </li>
          `).join("")}
        </ol>
      `;
    },
  },
  mypage: {
    title: "マイページ",
    tab: "mypage",
    render: () => {
      const user = me();
      const rank = myRank();
      const myPosts = db.posts
        .filter((p) => p.authorId === db.meId)
        .sort((a, b) => b.createdAt - a.createdAt);
      const joined = visiblePosts()
        .filter((p) => p.authorId !== db.meId && p.applicants.some((a) => a.userId === db.meId))
        .sort((a, b) => b.createdAt - a.createdAt);
      const follows = db.following.map(getUser).filter(Boolean);
      const blocked = db.blockedUsers.map(getUser).filter(Boolean);
      const log = db.pointLog.slice().reverse().slice(0, 5);

      return `
        <div class="profile">
          <p class="profile-name">${esc(user.nickname)}</p>
          <p class="muted">${user.grade}年・${esc(user.faculty)}</p>
        </div>

        <div class="stats">
          <a class="stat" href="#/ranking"><span class="muted">ポイント</span><b>${user.points}<small>pt</small></b></a>
          <a class="stat" href="#/ranking"><span class="muted">ランキング</span><b>${rank}<small>位</small></b></a>
          <div class="stat"><span class="muted">フォロー</span><b>${follows.length}<small>人</small></b></div>
        </div>

        <h2>最近もらったポイント</h2>
        ${log.length ? `
          <ul class="simple-list">
            ${log.map((l) => `
              <li><span>${esc(l.reason)}<small class="muted">${timeAgo(l.at)}</small></span><b class="plus">+${l.amount}pt</b></li>
            `).join("")}
          </ul>
        ` : `<p class="empty muted">まだありません。「役に立った」「完了」でもらえます</p>`}

        <h2>フォロー中</h2>
        ${follows.length ? `
          <ul class="simple-list">
            ${follows.map((u) => `
              <li>
                <span>${esc(u.nickname)}<small class="muted">${u.grade}年・${esc(u.faculty)}</small></span>
                <span class="row-buttons">
                  <a class="btn btn-small" href="#/dm/${u.id}">話す</a>
                  ${followButton(u.id)}
                </span>
              </li>
            `).join("")}
          </ul>
        ` : `<p class="empty muted">まだいません。やりとりした相手をフォローできます</p>`}

        <h2>自分の投稿 <span class="muted">${myPosts.length}件</span></h2>
        <div class="post-list">
          ${myPosts.length
            ? myPosts.map((p) => postItem(p, true)).join("")
            : `<p class="empty muted">まだ投稿していません</p>`}
        </div>

        <h2>申請した投稿 <span class="muted">${joined.length}件</span></h2>
        <div class="post-list">
          ${joined.length
            ? joined.map((p) => postItem(p, true)).join("")
            : `<p class="empty muted">まだ申請していません</p>`}
        </div>

        <h2>設定</h2>
        <ul class="simple-list settings">
          <li><a class="settings-link" href="#/courses">履修している授業を編集</a></li>
          <li>
            <span>ブロック中のユーザー<small class="muted">${blocked.length}人</small></span>
          </li>
          ${blocked.map((u) => `
            <li class="sub-row">
              <span>${esc(shortName(u.id))}<small class="muted">${u.grade}年</small></span>
              <button class="btn btn-outline btn-small" type="button" data-action="unblock" data-user="${u.id}">解除</button>
            </li>
          `).join("")}
        </ul>

        <div class="reset-area">
          <button class="btn btn-block btn-danger" type="button" data-action="reset">データを初期状態に戻す</button>
          <p class="note muted">発表の前に押すと、投稿・ポイント・フォローなどがすべて最初の状態に戻ります。</p>
        </div>
      `;
    },
  },
};

// フォローボタン（押すたびに フォローする ⇔ フォロー中 が切りかわる）
function followButton(userId) {
  const on = db.following.includes(userId);
  return `
    <button class="btn btn-small ${on ? "btn-outline" : ""} follow-btn" type="button"
      data-action="follow" data-user="${userId}" aria-pressed="${on}">${on ? "フォロー中" : "フォローする"}</button>
  `;
}

// ----- URLから画面を決める -----
// 例：「#/detail/p3」→ 画面名「detail」、追加情報「p3」
function currentRoute() {
  const parts = location.hash.replace(/^#\/?/, "").split("/");
  const name = parts[0];
  if (screens[name]) return { name, param: parts[1] };
  // まだはじめていなければ最初の画面、はじめていればホーム
  return { name: db.started ? "home" : "welcome" };
}

function render() {
  const { name, param } = currentRoute();
  const screen = screens[name];

  document.getElementById("screen").innerHTML = screen.render(param);
  document.getElementById("pageTitle").textContent = screen.title;
  document.getElementById("backBtn").hidden = !screen.back;
  document.body.classList.toggle("no-chrome", !!screen.noChrome);

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.tab === screen.tab);
  });

  Tutorial.afterRender();
}

function go(path) {
  if (location.hash === path) render();
  else location.hash = path;
}

// ----- ボタンが押されたときの動き -----
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;

  if (action === "start") {
    go("#/courses");
  }

  // 体験モード
  if (action === "tutorial-start") Tutorial.start();
  if (action === "tutorial-skip") Tutorial.skip();
  if (action === "tutorial-celebrate-close") Tutorial.closeCelebrate();

  if (action === "filter") {
    homeFilter = el.dataset.filter;
    render();
  }

  if (action === "add-course") {
    const input = document.getElementById("newCourse");
    const name = input.value.trim();
    if (!name) return;
    // 画面上のチェック状態を先に覚えておく
    db.myCourses = checkedCourses();
    const id = "c" + Date.now();
    db.courses.push({ id, name });
    db.myCourses.push(id);
    saveData();
    render();
  }

  if (action === "apply") {
    const post = getPost(el.dataset.id);
    if (!confirm("この投稿に申請しますか？\n投稿者が承認すると、やりとりできるようになります。")) return;
    post.applicants.push({ userId: db.meId, at: Date.now() });
    saveData();
    render();
  }

  if (action === "follow") {
    const id = el.dataset.user;
    const name = getUser(id).nickname;
    if (db.following.includes(id)) {
      db.following = db.following.filter((f) => f !== id);
      toast(`フォローをやめました`);
    } else {
      db.following.push(id);
      toast(`${name}さんをフォローしました`);
    }
    saveData();
    render();
  }

  // ブロック：その人の投稿・申請が見えなくなる
  if (action === "block") {
    const id = el.dataset.user;
    if (!confirm("このユーザーをブロックしますか？\nこの人の投稿や申請が表示されなくなります。\n（マイページの設定から解除できます）")) return;
    hideUser(id);
    toast("ブロックしました");
  }

  // 通報（デモなので、確認のあと非表示にするだけ）
  if (action === "report-user") {
    const id = el.dataset.user;
    if (!confirm("このユーザーを通報しますか？\n運営に報告され、このユーザーは表示されなくなります。")) return;
    hideUser(id);
    toast("通報しました。ご協力ありがとうございます");
  }

  if (action === "report-post") {
    const id = el.dataset.id;
    if (!confirm("この投稿を通報しますか？\n運営に報告され、この投稿は表示されなくなります。")) return;
    db.hiddenPosts.push(id);
    saveData();
    toast("通報しました。ご協力ありがとうございます");
    go("#/home");
  }

  if (action === "unblock") {
    db.blockedUsers = db.blockedUsers.filter((b) => b !== el.dataset.user);
    saveData();
    render();
    toast("ブロックを解除しました");
  }

  if (action === "reset") {
    if (!confirm("データを初期状態に戻しますか？\n投稿・ポイント・フォローなど、これまでの操作はすべて消えます。")) return;
    resetData();
    homeFilter = "all";
    go("#/");
  }

  if (action === "approve") {
    const post = getPost(el.dataset.id);
    if (!Tutorial.isTutorialPost(post) && !confirm("この人の申請を承認しますか？\n承認すると、お互いのニックネームが表示され、コメントでやりとりできるようになります。")) return;
    approve(post, el.dataset.user);
    go("#/chat/" + post.id);
  }

  if (action === "demo-approve") {
    // 発表用：相手（投稿者）が自分を承認したことにする
    const post = getPost(el.dataset.id);
    approve(post, db.meId);
    post.comments.push({
      userId: post.authorId,
      text: "申請ありがとうございます！承認しました。よろしくお願いします。",
      at: Date.now(),
    });
    saveData();
    go("#/chat/" + post.id);
  }

  if (action === "helpful") {
    const post = getPost(el.dataset.id);
    if (post.helpful) return;
    const partnerId = chatPartnerId(post);
    post.helpful = true;
    addPoints(partnerId, POINTS.helpful, "役に立ったをもらった");
    saveData();
    render();
    toast(`${shortName(partnerId)}さんに +${POINTS.helpful}pt を送りました`);
  }

  if (action === "done") {
    const post = getPost(el.dataset.id);
    if (post.status === "done") return;
    const inTutorial = Tutorial.isTutorialPost(post);
    if (!inTutorial && !confirm("このやりとりを完了にしますか？\n2人とも +" + POINTS.done + "pt もらえます。完了後はコメントできなくなります。")) return;
    const partnerId = chatPartnerId(post);
    const before = myRank();
    post.status = "done";
    addPoints(db.meId, POINTS.done, "やりとりを完了した");
    addPoints(partnerId, POINTS.done, "やりとりを完了した");
    saveData();
    render();
    scrollChatToEnd();
    if (inTutorial) Tutorial.celebrate(before);
    else toast(`完了！ あなたに +${POINTS.done}pt${rankChange(before)}`);

    // 発表用：自分が教えた側なら、相手（投稿者）が「役に立った」を押したことにする
    if (post.authorId !== db.meId && !post.helpful) {
      setTimeout(() => {
        const before2 = myRank();
        post.helpful = true;
        addPoints(db.meId, POINTS.helpful, "役に立ったをもらった");
        saveData();
        if (location.hash === "#/chat/" + post.id) render();
        toast(`「役に立った」をもらいました +${POINTS.helpful}pt${rankChange(before2)}`);
      }, 2600);
    }
  }

  if (action === "meet") {
    const input = document.querySelector("#chatForm textarea");
    input.value = "【会う約束の提案】\n日時：\n場所：";
    input.focus();
    autoGrow(input);
  }

  if (action === "save-courses") {
    const selected = checkedCourses();
    if (selected.length === 0) {
      alert("授業を1つ以上選んでください");
      return;
    }
    db.myCourses = selected;
    db.started = true;
    saveData();
    go("#/home");
  }
});

function checkedCourses() {
  return [...document.querySelectorAll('input[name="course"]:checked')].map((i) => i.value);
}

// コメントの送信
document.addEventListener("submit", (e) => {
  if (e.target.id !== "chatForm") return;
  e.preventDefault();
  const text = e.target.elements.text.value.trim();
  if (!text) return;

  // フォロー中の人との個別チャット
  const dmUser = e.target.dataset.dm;
  if (dmUser) {
    (db.dms[dmUser] || (db.dms[dmUser] = [])).push({ userId: db.meId, text, at: Date.now() });
    saveData();
    render();
    scrollChatToEnd();
    demoDmReply(dmUser);
    return;
  }

  const post = getPost(e.target.dataset.id);
  post.comments.push({ userId: db.meId, text, at: Date.now() });
  saveData();
  render();
  scrollChatToEnd();
  demoReply(post);
});

// コメント欄を、入力に合わせて縦にのばす
function autoGrow(el) {
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight + 2, 160) + "px";
}
document.addEventListener("input", (e) => {
  if (e.target.classList.contains("chat-input")) autoGrow(e.target);
});

// 投稿フォームの送信
document.addEventListener("submit", (e) => {
  if (e.target.id !== "postForm") return;
  e.preventDefault();
  const form = e.target;
  const title = form.elements.title.value.trim();
  const body = form.elements.body.value.trim();
  if (!title || !body) {
    alert("タイトルと内容を入力してください");
    return;
  }
  const post = {
    id: "p" + Date.now(),
    type: form.elements.type.value,
    courseId: form.elements.course.value,
    authorId: db.meId,
    title,
    body,
    createdAt: Date.now(),
    status: "open",
    applicants: [],
    approvedId: null,
    comments: [],
    helpful: false,
  };
  db.posts.push(post);
  saveData();
  Tutorial.onPost(post);
  // 投稿のあとは、できた投稿の詳細へ（戻るでフォームに戻らないよう置きかえ）
  location.replace("#/detail/" + post.id);
});

// 戻るボタン
document.getElementById("backBtn").addEventListener("click", () => {
  if (history.length > 1) history.back();
  else go("#/home");
});

// 授業追加の入力欄で Enter を押したら追加
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "newCourse") {
    document.querySelector('[data-action="add-course"]').click();
  }
});

function renderAndScroll() {
  render();
  // やりとり画面は最新のコメント（いちばん下）を、ほかの画面は一番上を表示
  const routeName = currentRoute().name;
  if (routeName === "chat" || routeName === "dm") scrollChatToEnd();
  else window.scrollTo(0, 0);
}

window.addEventListener("hashchange", renderAndScroll);
renderAndScroll();

// 一度開いたら、通信がなくても開けるようにする（GitHub Pages など https のときだけ）
// ※ 制作中の確認用サーバー（localhost）では、古いファイルが残らないよう使わない
const isLocalDev = ["localhost", "127.0.0.1"].includes(location.hostname);
if ("serviceWorker" in navigator && location.protocol === "https:" && !isLocalDev) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
