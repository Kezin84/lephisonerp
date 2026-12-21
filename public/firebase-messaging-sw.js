/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-messaging-compat.js');

const CACHE_NAME = 'sonai-pwa-v3';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/apple-touch-icon.png',
  '/android-chrome-192x192.png',
  '/android-chrome-512x512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.hostname === 'localhost' ||
    url.hostname === '127.0.0.1' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cloned)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

firebase.initializeApp({
  apiKey: 'AIzaSyB3fHD_sOqyqVygCxP2gZtvaipr-35a1s8',
  authDomain: 'chusonproject.firebaseapp.com',
  databaseURL: 'https://chusonproject-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'chusonproject',
  storageBucket: 'chusonproject.firebasestorage.app',
  messagingSenderId: '929199941311',
  appId: '1:929199941311:web:ca8d86f9fd7f8dff61480a',
  measurementId: 'G-48VVPGFSFK'
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  if (payload.notification) return;

  const data = payload.data || {};
  const title = data.title || 'SONAI Team Chat';
  const body = data.body || 'Bạn có tin nhắn mới';
  const topicId = data.topicId || '';
  const callId = data.callId || '';
  const alarmId = data.alarmId || '';
  const isCall = Boolean(callId);
  const isAlarm = Boolean(alarmId);
  const tag =
    data.tag ||
    (isAlarm
      ? `alarm-${alarmId}`
      : isCall
        ? `call-${callId}`
        : topicId
          ? `topic-${topicId}`
          : 'sonai-team-chat');
  const targetUrl =
    data.url ||
    (isAlarm
      ? `/team-chat?topic=${encodeURIComponent(topicId)}&alarm=${encodeURIComponent(alarmId)}`
      : isCall
        ? `/team-chat?topic=${encodeURIComponent(topicId)}&call=${encodeURIComponent(callId)}`
        : topicId
          ? `/team-chat?topic=${encodeURIComponent(topicId)}`
          : '/team-chat');

  const iconUrl =
    data.icon && /^https?:\/\/|^\//i.test(data.icon) ? data.icon : '/android-chrome-192x192.png';

  return self.registration.showNotification(title, {
    body,
    icon: iconUrl,
    badge: '/android-chrome-192x192.png',
    tag,
    renotify: true,
    requireInteraction: isCall || isAlarm,
    vibrate: isAlarm
      ? [360, 140, 360, 140, 500]
      : isCall
        ? [260, 120, 260, 120, 260]
        : [120, 60, 120],
    data: {
      topicId,
      callId,
      alarmId,
      url: targetUrl
    }
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const topicId = data.topicId || data.FCM_MSG?.data?.topicId || '';
  const callId = data.callId || data.FCM_MSG?.data?.callId || '';
  const alarmId = data.alarmId || data.FCM_MSG?.data?.alarmId || '';
  const targetUrl =
    data.url ||
    (alarmId
      ? `/team-chat?topic=${encodeURIComponent(topicId)}&alarm=${encodeURIComponent(alarmId)}`
      : callId
        ? `/team-chat?topic=${encodeURIComponent(topicId)}&call=${encodeURIComponent(callId)}`
        : topicId
          ? `/team-chat?topic=${encodeURIComponent(topicId)}`
          : '/team-chat');

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.postMessage({ type: 'OPEN_TEAM_CHAT', topicId, callId, alarmId, url: targetUrl });
          if ('navigate' in client && !client.url.includes('/team-chat')) {
            return client.navigate(targetUrl).then((nav) => nav?.focus() || client.focus());
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
