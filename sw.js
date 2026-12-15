// アプリ本体をキャッシュしてオフラインでも起動できるようにする
const CACHE = 'sake-label-book-v19';
const FONT_CACHE = 'sake-fonts-v1';
const ASSETS = [
  './', './index.html', './styles.css', './ui.css', './one.css', './manifest.webmanifest',
  './js/app.js', './js/db.js', './js/camera.js', './js/correct.js', './js/data.js', './js/lookup.js', './js/profile.js', './js/profiles/sake.js', './js/profiles/sake-brands.js',
  './js/model.js', './js/detect.js', './js/card.js', './js/icons.js', './js/mascot.js', './js/character.js', './js/demo.js', './js/views.js', './js/filters.js',
  './js/labelart.js', './js/pairing.js', './js/season.js', './js/amakara.js', './js/poster.js', './js/fx.js', './js/gestures.js', './js/themes.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-64.png',
];

self.addEventListener('install', (e) => {
  // 1つ取れなくても入れ替えが止まらないよう、個別にキャッシュする
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((a) => c.add(a).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![CACHE, FONT_CACHE, 'shared'].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // ほかのアプリの「共有」から届いた写真：いったん保存して、アプリを開き直す
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const form = await e.request.formData();
        const file = form.getAll('image').find((f) => f && f.type?.startsWith('image/'));
        if (file) await (await caches.open('shared')).put('shared-image', new Response(file, { headers: { 'content-type': file.type } }));
      } catch {}
      return Response.redirect('./#shared', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;

  // 書体（Google Fonts）は一度読んだら端末にとっておき、電波がなくても同じ見た目に
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONT_CACHE).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
        if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
        return res;
      }))),
    );
    return;
  }
  if (url.origin !== location.origin) return;

  // 同一オリジンはネット優先（更新をすぐ反映）→ 失敗時キャッシュ
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
  );
});
