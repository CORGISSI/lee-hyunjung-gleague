// 이현중 G리그 트래커 서비스 워커
// - 페이지(index.html)는 항상 서버에서 최신을 먼저 받고, 인터넷이 없을 때만 저장본을 보여줘요.
//   → 휴대폰에서 "고쳤는데 예전 화면이 보이는" 캐시 문제를 막아요.
// - 아이콘 같은 고정 파일은 저장본을 먼저 써서 빠르게 열려요.
// - ESPN 데이터 요청은 건드리지 않아요 (앱 코드가 직접 처리).
const CACHE = 'lhj-tracker-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // ESPN 등 외부 요청은 그대로 통과

  // 페이지: 네트워크 우선 (서버에 최신이 있는지 매번 확인)
  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // 그 밖의 같은 사이트 파일: 저장본 우선, 없으면 받아서 저장
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
