// Where the faces come from. At home and in the private page they are plain files.
// On the open site the photos are encrypted; the key travels only in the friends' link (after #, browsers never send it to a server).
// Without the key everybody gets drawn faces.
const locked=document.querySelector('meta[name=faces]')?.content==='locked',q=new URLSearchParams(location.hash.slice(1));
const rd=k=>{try{return localStorage.getItem(k);}catch{return null;}},wr=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k);}catch{}};
const un=s=>{const a=atob(s.replace(/-/g,'+').replace(/_/g,'/')),u=new Uint8Array(a.length);for(let i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return u;};
let key='',urls=null;
export const roomFromLink=/^[A-Z]{4}$/.test(q.get('r')||'')?q.get('r'):'';
export const headUrl=id=>urls?.[id]||`assets/${locked?'toon':'heads'}/${id}.webp`;
export const geoUrl=()=>urls?.geo||`assets/${locked?'toon':'heads'}/geo.json`;
export const avaUrl=id=>urls?.[id+'_a']||`assets/${locked?'toon':'heads'}/${id}_a.webp`;
export const real=()=>!locked||!!urls;
// link for friends: opens this room straight away and carries the key, if this player has it
export const inviteUrl=code=>locked?location.origin+location.pathname+'#r='+code+(key?'&f='+key:''):'';
export async function openFaces(){ if(!locked)return; if(location.hash)try{history.replaceState(null,'',location.pathname+location.search);}catch{}
  for(const k of new Set([q.get('f'),rd('brawl-key')])){ if(!/^[\w-]{22}$/.test(k||''))continue;
    try{ const r=await fetch('assets/faces.json');if(!r.ok)return;const {iv,data}=await r.json();
      const ck=await crypto.subtle.importKey('raw',un(k),'AES-GCM',false,['decrypt']),b=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(iv)},ck,un(data)));
      const n=new DataView(b.buffer).getUint32(0,true),list=JSON.parse(new TextDecoder().decode(b.subarray(4,4+n))),u={};let at=4+n;for(const [id,len] of list){u[id]=URL.createObjectURL(new Blob([b.subarray(at,at+len)],{type:'image/webp'}));at+=len;}
      urls=u;key=k;wr('brawl-key',k);return; }catch(e){ console.warn('faces',e?.name); } } }
