// Service worker: trang luôn hỏi mạng trước (để nhận bản mới), tệp tĩnh lấy kho đệm trước rồi cập nhật ngầm.
// Gọi máy chủ dữ liệu (supabase.co) không đi qua đây. Đổi VS mỗi lần ra bản (tools/bump.sh làm việc này).
const VS = '0.3.0', V = 'xn-v' + VS;
const F = ['./', 'index.html', 'app.min.js', 'style.min.css', 'ui-kit/components.css', 'config.js', 'manifest.json', 'icon.svg', 'logo.png',
  'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'supabase.js', '591.supabase.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V)
  .then(c => Promise.all(F.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => r.ok ? c.put(u, r) : null).catch(() => {}))))
  .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
const laTrang = r => r.mode === 'navigate' || (r.headers.get('accept') || '').includes('text/html');
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (laTrang(e.request)) {
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.open(V).then(x => x.match(e.request, { ignoreSearch: true }).then(r => r || x.match('./')))));
    return;
  }
  e.respondWith(caches.open(V).then(x => x.match(e.request, { ignoreSearch: true }).then(r => {
    const moi = fetch(e.request).then(m => { if (m.ok) x.put(e.request, m.clone()); return m; }).catch(() => r);
    return r || moi;
  })));
});
