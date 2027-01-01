const CACHE_NAME = 'kanahebi-dungeons-v28';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icon.svg',
  './vendor/three.module.js',
  './js/config.js',
  './js/sound.js',
  './js/voxels.js',
  './js/ui.js',
  './js/core/save.js',
  './js/core/game.js',
  './js/world/hiding.js',
  './js/world/overworld.js',
  './js/world/world2.js',
  './js/world/world3.js',
  './js/world/world4.js',
  './js/world/bossArena.js',
  './js/combat/stealthAI.js',
  './js/combat/skills.js',
  './js/combat/bosses.js',
  './js/dungeon/dungeons.js',
  './js/dungeon/world2Dungeons.js',
  './js/dungeon/world3Dungeons.js',
  './js/dungeon/world4Dungeons.js',
  './js/dungeon/dungeonEngine.js',
  './js/ui/minimap.js',
  './js/ui/menus.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// 改造・修正がすぐ反映されるようネットワーク優先（オフライン時のみキャッシュ利用）
self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
