self.addEventListener('push',event=>{
 const {body,tag}=event.data.json()
 event.waitUntil(self.registration.showNotification('Washday',{body,tag,icon:'/icon.png'}))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(clients.openWindow('/'))
})
