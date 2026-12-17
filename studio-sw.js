self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow(new URL('./',self.registration.scope).href))});
// Never reuse stale browser-cache copies of public portfolio code in the Studio.
// No API, private workspace, external host, video, or upload requests are intercepted.
self.addEventListener('fetch',event=>{const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin||!/^\/creator\/(?:$|[^?]+\.(?:html|css|js|json|png|jpe?g|webp|svg|gif|avif|woff2?))$/i.test(url.pathname))return;event.respondWith(fetch(request,{cache:'no-store'}));});
