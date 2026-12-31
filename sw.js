// Keeps the files of the game on the player's own device. v.json lists every file with the hash of what is inside:
// the same hash is taken from the device at once, a new one is downloaded. So nobody ever plays an old version.
const C='tolpa-1',B=self.registration.scope;let P=null,T=null;
const table=fresh=>{if(fresh||!P)P=fetch(B+'v.json',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(j=>T=j).catch(()=>{P=null;return T;});return P;};
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].slice(0,6).map(x=>x.toString(16).padStart(2,'0')).join('');
const tidy=async t=>{if(!t)return;const c=await caches.open(C);for(const k of await c.keys()){const u=new URL(k.url);if(t[decodeURIComponent(u.href.split('?')[0].slice(B.length))]!==u.searchParams.get('h'))await c.delete(k);}};
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
async function give(q,p){ const h=(await table())?.[p];if(!h)return fetch(q);const c=await caches.open(C),k=B+p+'?h='+h,hit=await c.match(k);if(hit)return hit;
  const r=await fetch(q.url,{cache:'no-cache'});if(r.ok){const s=r.clone();s.arrayBuffer().then(async b=>{if(await hex(b)===h)await c.put(k,new Response(b,{headers:{'content-type':r.headers.get('content-type')||''}}));}).catch(()=>{});}return r; }
self.addEventListener('fetch',e=>{ const q=e.request;if(q.method!=='GET'||!q.url.startsWith(B))return;if(q.mode==='navigate'){e.waitUntil(table(true).then(tidy).catch(()=>{}));return;}
  if(q.url.includes('?'))return;const p=decodeURIComponent(q.url.slice(B.length).split('#')[0]);if(!/^(js|css|assets)\//.test(p))return;e.respondWith(give(q,p).catch(()=>fetch(q))); });
