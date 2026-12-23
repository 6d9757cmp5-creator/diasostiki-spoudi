// This registration has its own PushManager, separate from the study reminder.
self.addEventListener('push', event => {
 event.waitUntil(self.registration.showNotification('Διασωστική Σπουδή', {
  body: 'Υπάρχει νέα ανάρτηση στις ενημερώσεις που επέλεξες.',
  tag: 'study-news', renotify: true
 }));
});
self.addEventListener('notificationclick', event => {
 event.notification.close();
 const target = new URL('../../index.html#enimerosi', self.registration.scope).href;
 event.waitUntil(self.clients.openWindow(target));
});
