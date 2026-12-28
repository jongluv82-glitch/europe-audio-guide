/* 2027 유럽 가족여행 가이드 PWA - Service Worker */
const CACHE_NAME = 'europe-travel-guide-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './favicon-16.png',
  './favicon.ico'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(CORE_ASSETS.map((url) => new Request(url, { cache: 'reload' })))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 외부 오디오 가이드·지도·외부 이미지 링크는 가로채지 않고 네트워크 요청 그대로 유지
  if (url.origin !== self.location.origin) return;

  // 서비스 워커 범위(가이드 앱 폴더) 밖의 같은 출처 요청도 그대로 통과
  const scope = new URL(self.registration.scope);
  if (!url.pathname.startsWith(scope.pathname)) return;

  const isPage =
    req.mode === 'navigate' ||
    url.pathname === scope.pathname ||
    url.pathname === scope.pathname + 'index.html';

  if (isPage) {
    // 페이지: 네트워크 우선(업데이트 반영), 오프라인이면 캐시된 index.html
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(() =>
          caches.match('./index.html', { ignoreSearch: true }).then((hit) => hit || caches.match('./'))
        )
    );
    return;
  }

  // 아이콘·매니페스트 등 정적 파일: 캐시 우선, 없으면 네트워크 후 캐시 저장
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
    )
  );
});
