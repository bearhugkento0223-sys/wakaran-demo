// ===========================================
// 体験モード（発表中に、聞き手が自分のスマホで1〜2分さわる用）
//
// 流れ：投稿 → 申請が届く → 承認 → コメントが届く → 役に立った・完了 → フォロー → 完了画面
// 「今どこまで進んだか」は、データ（投稿・申請・承認など）の状態から毎回判断します。
// そのため、途中で再読み込みしても続きから再開できます。
// ===========================================

const Tutorial = (() => {
  const PARTNER_ID = "u10"; // 相手役のダミーユーザー（ヨハネ）
  const TOTAL = 5;          // 進み具合の分母

  // 体験用に、投稿フォームへ最初から入れておく文
  const SAMPLE = {
    course: "c2", // ビジネス価値創造概論
    title: "リーンキャンバスのつくり方がわからない",
    body: "授業の課題でリーンキャンバスを書くことになりました。9つの欄をどの順番で、何を書けばいいのかが分かりません。書き方のコツを教えてほしいです。",
  };

  const PARTNER_COMMENT =
    "承認ありがとうございます、ヨハネです！リーンキャンバスは、まず「課題」と「顧客セグメント」から埋めると書きやすいですよ。ぼくが先週書いたものを見せながら、順番に説明しますね。";

  let applyTimer = null;
  let commentTimer = null;
  let lastState = null;
  let celebrating = false;
  let finishTimer = null;

  // ----- 状態 -----

  function data() {
    if (!db.tutorial) db.tutorial = { active: false, postId: null };
    return db.tutorial;
  }

  function isActive() {
    return data().active;
  }

  function isTutorialPost(post) {
    return !!(post && isActive() && data().postId === post.id);
  }

  // 今の段階を、データの状態から決める
  function currentState() {
    const t = data();
    const route = currentRoute();
    const post = t.postId && getPost(t.postId);
    if (!post) return route.name === "post" ? "write" : "goPost";
    if (!post.applicants.length) return "waitApply";
    if (!post.approvedId) return "approve";
    if (!post.comments.some((c) => c.userId === PARTNER_ID)) return "waitComment";
    if (!post.helpful) return "helpful";
    if (post.status !== "done") return "done";
    if (!db.following.includes(PARTNER_ID)) return "follow";
    return "complete";
  }

  // 段階ごとの案内（何番目か・帯の文・吹き出しの文・枠を付ける場所・いるべき画面）
  function guide(state) {
    const postId = data().postId;
    const onDetail = location.hash === "#/detail/" + postId;
    const onChat = location.hash === "#/chat/" + postId;

    switch (state) {
      case "goPost":
        return { step: 1, bar: "まずは投稿画面を開こう",
          bubble: "ここを押して投稿画面へ", target: '.tab[data-tab="post"]' };
      case "write":
        return { step: 2, bar: "「教えて！」で投稿しよう",
          bubble: "文章は入力済み。このまま押して投稿（書きかえてもOK）",
          target: '#postForm button[type="submit"]' };
      case "waitApply":
        return { step: 3, bar: "投稿しました！わかる人からの申請を待っています…",
          wait: true, goto: onDetail ? null : ["投稿を開く", "#/detail/" + postId] };
      case "approve":
        return onDetail
          ? { step: 3, bar: "申請が届きました。承認するまで相手は匿名です",
              bubble: "「承認」を押して、やりとりを始めよう",
              target: `[data-action="approve"][data-user="${PARTNER_ID}"]` }
          : { step: 3, bar: "申請が届きました！", goto: ["投稿を開く", "#/detail/" + postId] };
      case "waitComment":
        return { step: 4, bar: "承認すると、相手の名前が表示されます。コメントを待っています…",
          wait: true, goto: onChat ? null : ["やりとりを開く", "#/chat/" + postId] };
      case "helpful":
        return onChat
          ? { step: 4, bar: "コメントが届きました！",
              bubble: "教えてもらえたら「役に立った」（相手に+10pt）",
              target: '[data-action="helpful"]' }
          : { step: 4, bar: "コメントが届いています", goto: ["やりとりを開く", "#/chat/" + postId] };
      case "done":
        return onChat
          ? { step: 4, bar: "「完了」にすると、あなたにもポイントが入ります",
              bubble: "「完了にする」を押してポイントをもらおう",
              target: '[data-action="done"]' }
          : { step: 4, bar: "あと少し！", goto: ["やりとりを開く", "#/chat/" + postId] };
      case "follow":
        return onChat
          ? { step: 5, bar: "最後に、教えてくれた人をフォローしよう",
              bubble: "ここを押してフォロー", target: ".follow-btn" }
          : { step: 5, bar: "最後のステップです", goto: ["やりとりを開く", "#/chat/" + postId] };
      default:
        return { step: 5, bar: "体験完了！" };
    }
  }

  // ----- 画面を表示するたびに呼ばれる -----

  function afterRender() {
    clearHighlight();
    const bar = document.getElementById("tutBar");
    const active = isActive();
    document.body.classList.toggle("tut-on", active);
    if (!active) {
      bar.hidden = true;
      return;
    }

    const state = currentState();
    const g = guide(state);
    const stateChanged = state !== lastState;
    lastState = state;

    // 上の帯（ミッション・進み具合・スキップ）
    bar.hidden = false;
    bar.innerHTML = `
      <div class="tut-mission">
        <span class="tut-label">ミッション</span>
        <span>「教えて！」を1件投稿して、ポイントをもらおう</span>
      </div>
      <div class="tut-row">
        <span class="tut-step" aria-label="${TOTAL}段階中${g.step}段階目">${g.step}/${TOTAL}</span>
        <span class="tut-progress" aria-hidden="true">
          ${Array.from({ length: TOTAL }, (_, i) => `<i class="${i < g.step ? "is-on" : ""}"></i>`).join("")}
        </span>
        <button class="tut-skip" type="button" data-action="tutorial-skip">スキップ</button>
      </div>
      <p class="tut-msg">${g.wait ? '<span class="tut-dots" aria-hidden="true"></span>' : ""}${g.bar}
        ${g.goto ? `<a class="tut-goto" href="${g.goto[1]}">${g.goto[0]} ›</a>` : ""}
      </p>
    `;

    // 帯の高さに合わせて、絞り込みボタンなどの位置をずらす
    document.documentElement.style.setProperty("--tut-h", bar.offsetHeight + "px");

    // 体験用の文章を投稿フォームに入れておく
    if (state === "write") prefillForm();

    // 相手役の自動の動き
    if (state === "waitApply") scheduleApply();
    if (state === "waitComment") scheduleComment();
    if (state === "complete") scheduleFinish();

    // 次に押す場所に枠と吹き出し（お祝い表示中は出さない）
    if (g.target && !celebrating) {
      const el = document.querySelector(g.target);
      if (el) showHighlight(el, g.bubble, stateChanged);
    }
  }

  // ----- 相手役の自動の動き -----

  function scheduleApply() {
    if (applyTimer) return;
    applyTimer = setTimeout(() => {
      applyTimer = null;
      const post = getPost(data().postId);
      if (!post || !isActive() || post.applicants.length) return;
      post.applicants.push({ userId: PARTNER_ID, at: Date.now() });
      saveData();
      render();
      toast("申請が届きました！");
    }, 3000);
  }

  function scheduleComment() {
    if (commentTimer) return;
    commentTimer = setTimeout(() => {
      commentTimer = null;
      const post = getPost(data().postId);
      if (!post || !isActive()) return;
      post.comments.push({ userId: PARTNER_ID, text: PARTNER_COMMENT, at: Date.now() });
      saveData();
      render();
      if (location.hash === "#/chat/" + post.id) {
        // 新しいコメントを見せつつ、上のボタンも見えるように一番上へ
        window.scrollTo(0, 0);
      }
      toast(`${getUser(PARTNER_ID).nickname}さんからコメントが届きました`);
    }, 2000);
  }

  function scheduleFinish() {
    if (finishTimer) return;
    finishTimer = setTimeout(() => {
      finishTimer = null;
      data().active = false;
      data().completed = true;
      saveData();
      document.getElementById("toast").classList.remove("is-show"); // 見出しを隠さないように
      go("#/tutorial-done");
    }, 900);
  }

  function prefillForm() {
    const form = document.getElementById("postForm");
    if (!form || form.dataset.prefilled) return;
    form.dataset.prefilled = "1";
    form.elements.type.value = "teach";
    if (getCourse(SAMPLE.course) && [...form.elements.course.options].some((o) => o.value === SAMPLE.course)) {
      form.elements.course.value = SAMPLE.course;
    }
    if (!form.elements.title.value) form.elements.title.value = SAMPLE.title;
    if (!form.elements.body.value) form.elements.body.value = SAMPLE.body;
  }

  // ----- 枠線と吹き出し -----

  let currentTarget = null;

  function clearHighlight() {
    document.querySelectorAll(".tut-target").forEach((el) => el.classList.remove("tut-target"));
    document.getElementById("tutBubble").hidden = true;
    currentTarget = null;
  }

  function showHighlight(el, text, scroll) {
    el.classList.add("tut-target");
    currentTarget = el;
    const bubble = document.getElementById("tutBubble");
    bubble.querySelector(".tut-bubble-text").textContent = text;
    bubble.hidden = false;

    // 画面の外にあれば見える位置までスクロール（タブバーは常に見えているので除く）
    // （画面切りかえ時の「一番上へ戻る」動きのあとに行うため、少し待つ）
    const fixed = el.closest(".tabbar, .chat-form");
    if (scroll && !fixed) {
      setTimeout(() => {
        if (!document.body.contains(el)) return;
        const r = el.getBoundingClientRect();
        const barBottom = document.getElementById("tutBar").getBoundingClientRect().bottom;
        if (r.top < barBottom + 70 || r.bottom > window.innerHeight - 150) {
          el.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }, 120);
    }
    positionBubble();
  }

  // 吹き出しを、枠を付けた場所の上か下に置く
  function positionBubble() {
    const bubble = document.getElementById("tutBubble");
    if (!currentTarget || bubble.hidden) return;
    if (!document.body.contains(currentTarget)) {
      bubble.hidden = true;
      return;
    }
    const r = currentTarget.getBoundingClientRect();
    const app = document.querySelector(".app").getBoundingClientRect();
    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    const gap = 12;

    // 下半分にある部品なら上に、上半分なら下に出す
    const above = r.top + r.height / 2 > window.innerHeight / 2;
    const top = above ? r.top - bh - gap : r.bottom + gap;
    const center = r.left + r.width / 2;
    const minLeft = Math.max(app.left, 0) + 8;
    const maxLeft = Math.min(app.right, window.innerWidth) - bw - 8;
    const left = Math.min(Math.max(center - bw / 2, minLeft), maxLeft);

    bubble.style.top = `${Math.round(top)}px`;
    bubble.style.left = `${Math.round(left)}px`;
    bubble.classList.toggle("is-above", above);
    bubble.classList.toggle("is-below", !above);
    // 三角の位置を、部品の真ん中に合わせる
    bubble.style.setProperty("--arrow-x", `${Math.round(Math.min(Math.max(center - left, 16), bw - 16))}px`);
  }

  let rafId = null;
  function queuePosition() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      positionBubble();
    });
  }
  window.addEventListener("scroll", queuePosition, { passive: true });
  window.addEventListener("resize", queuePosition);

  // ----- お祝い表示（ポイントと順位が上がる演出） -----

  function celebrate(beforeRank) {
    const afterRank = myRank();
    const overlay = document.getElementById("tutCelebrate");
    overlay.innerHTML = `
      <div class="celebrate-card" role="dialog" aria-modal="true" aria-labelledby="celebrateTitle">
        <p class="celebrate-sub">やりとりが完了しました</p>
        <p class="celebrate-pt" id="celebrateTitle">+${POINTS.done}<small>pt</small></p>
        <p class="celebrate-total muted">あなたのポイント：${me().points}pt</p>
        <div class="celebrate-rank">
          <span class="muted">ランキング</span>
          <span class="rank-from">${beforeRank}位</span>
          <span class="rank-arrow" aria-hidden="true">→</span>
          <b class="rank-to" data-from="${beforeRank}" data-to="${afterRank}">${beforeRank}位</b>
        </div>
        <button class="btn btn-block" type="button" data-action="tutorial-celebrate-close">次へ</button>
      </div>
    `;
    overlay.hidden = false;
    celebrating = true;
    clearHighlight();

    // 少し待ってから、順位の数字を1つずつ上げる
    const rankEl = overlay.querySelector(".rank-to");
    let n = beforeRank;
    setTimeout(function tick() {
      if (n > afterRank) {
        n -= 1;
        rankEl.textContent = `${n}位`;
        rankEl.classList.remove("is-pop");
        void rankEl.offsetWidth; // アニメーションをもう一度動かすため
        rankEl.classList.add("is-pop");
        setTimeout(tick, 350);
      }
    }, 700);
    overlay.querySelector(".btn").focus({ preventScroll: true });
  }

  function closeCelebrate() {
    const overlay = document.getElementById("tutCelebrate");
    overlay.hidden = true;
    overlay.innerHTML = "";
    celebrating = false;
    lastState = null;
    window.scrollTo(0, 0);
    render();
  }

  // ----- 始める・やめる -----

  function start() {
    clearTimeout(applyTimer); applyTimer = null;
    clearTimeout(commentTimer); commentTimer = null;
    clearTimeout(finishTimer); finishTimer = null;
    resetData();
    db.started = true;
    db.tutorial = { active: true, postId: null };
    saveData();
    lastState = null;
    homeFilter = "all";
    go("#/home");
    toast("体験モードを始めます");
  }

  function skip() {
    data().active = false;
    saveData();
    render();
    toast("案内を閉じました。このまま自由にさわれます");
  }

  // 投稿したとき（体験中なら、その投稿を体験用として覚える）
  function onPost(post) {
    if (!isActive() || data().postId) return;
    data().postId = post.id;
    saveData();
  }

  // ----- 体験完了の画面 -----

  const doneScreen = {
    title: "体験完了",
    noChrome: true,
    render: () => {
      const rank = myRank();
      const steps = [
        ["履修している授業を登録する", "授業ごとに投稿が見られる"],
        ["「教えて！」「協力」で投稿する", "わからない・一緒にやりたいを気軽に"],
        ["わかる人・やりたい人が「申請」する", "承認されるまでは匿名で安心"],
        ["承認すると、コメントや会って教えてもらえる", "ここで初めてニックネームが見える"],
        ["教えてくれた人・協力した人をフォロー", "また頼れる相手が見つかる"],
        ["ポイントをゲットして、ランキングに載る", "「役に立った」「完了」でだけポイントが入る"],
      ];
      return `
        <div class="tut-done">
          <p class="tut-done-title">体験完了！</p>
          <p class="muted">おつかれさまでした。いまのあなたは <b class="accent">${me().points}pt・${rank}位</b> です。</p>
          <h2>ワカランの使い方 6ステップ</h2>
          <ol class="tut-done-steps">
            ${steps.map(([t, s]) => `<li><b>${t}</b><span>${s}</span></li>`).join("")}
          </ol>
          <button class="btn btn-block" type="button" data-action="tutorial-start">最初からやり直す</button>
          <a class="btn btn-block btn-outline tut-done-free" href="#/home">このまま自由にさわる</a>
          <p class="note muted">入力した内容は、このスマホの中だけに保存されます。外部には送信されません。</p>
        </div>
      `;
    },
  };

  return { afterRender, start, skip, onPost, celebrate, closeCelebrate, isTutorialPost, doneScreen };
})();
