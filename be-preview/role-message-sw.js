const lab=new URL('./lab.html',self.registration.scope);

self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));

self.addEventListener('push',event=>{
 event.waitUntil((async()=>{
  let id;
  try{id=event.data?.json()?.id}catch{}
  if(!/^[\w-]{1,100}$/.test(id||''))return;
  await self.registration.showNotification('小手机',{
   body:'你收到了一条角色消息',
   tag:'be-role-'+id,
   data:{id}
  });
  const clients=await self.clients.matchAll({type:'window'});
  for(const client of clients)client.postMessage({type:'be-role-notification',id});
 })());
});

self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const id=event.notification.data?.id;
  if(!/^[\w-]{1,100}$/.test(id||''))return;
  const clients=await self.clients.matchAll({type:'window'});
  const client=clients.find(item=>new URL(item.url).pathname===lab.pathname);
  if(client){
   await client.focus();
   client.postMessage({type:'be-role-notification',id,open:true});
  }else{
   const url=new URL(lab);url.searchParams.set('roleMessage',id);
   await self.clients.openWindow(url);
  }
 })());
});
