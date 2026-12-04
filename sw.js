// ===========================================
// 通信がなくても開けるようにする仕組み（サービスワーカー）
// 一度開いたときに、アプリのファイルをスマホの中に保存しておきます。
// GitHub Pages などの https で公開したときだけ動きます（ファイルを直接開いたときは動きません）。
//
// ・通信できるとき … 毎回最新のファイルを使う（直して公開しなおしても、すぐ反映される）
// ・通信できない／3秒待っても返事がないとき … 保存しておいたファイルで表示する
// ===========================================

const CACHE_NAME = "wakaran-v3";
const NETWORK_TIMEOUT = 3000; // これ以上待たされたら、保存分を使う（ミリ秒）

const APP_FILES = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/data.js",
  "./js/tutorial.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/favicon-32.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
];

// 最初に開いたとき：アプリのファイルを保存
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES)).then(() => self.skipWaiting())
  );
});

// 古い保存分を消す
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(req));
  } else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(cacheFirst(req));
  }
});

// アプリのファイル：まず通信で最新を取りに行き、だめなら保存分
async function networkFirst(req) {
  const cache = await caches.open(CACHE_NAME);
  try {
    // ブラウザの一時保存を使わず、毎回サーバーに「新しくなった？」と確認する
    //（これがないと、公開しなおしても最大10分ほど古いファイルが表示されることがある）
    const res = await withTimeout(fetch(req.url, { cache: "no-cache", credentials: "same-origin" }), NETWORK_TIMEOUT);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    // 「?」以降が違っても同じファイルとして扱う（QRコードのURLに何か付いていても開けるように）
    const cached = await cache.match(req, { ignoreSearch: true });
    return cached || Response.error();
  }
}

// フォント：一度保存したらそれを使う（変わらないので）
async function cacheFirst(req) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res.ok || res.type === "opaque") cache.put(req, res.clone());
    return res;
  } catch (e) {
    return Response.error();
  }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}
