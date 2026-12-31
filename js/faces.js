// Where the faces come from. At home and in the private page they are plain files.
// On the open site the photos are encrypted; the key travels only in the friends' link (after #, browsers never send it to a server).
// Without the key everybody gets drawn faces.
// The friends agreed to show their faces to everyone: then the page itself brings the key (meta faces-key, see tools/site.cjs) and any link will do.
import { grab } from './util.js';
const locked=document.querySelector('meta[name=faces]')?.content==='locked',q=new URLSearchParams(location.hash.slice(1));
const rd=k=>{try{return localStorage.getItem(k);}catch{return null;}},wr=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k);}catch{}};
const un=s=>{const a=atob(s.replace(/-/g,'+').replace(/_/g,'/')),u=new Uint8Array(a.length);for(let i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return u;};
const pub=document.querySelector('meta[name=faces-key]')?.content||'';
let key='',urls=null;
export const everyone=!!pub;
export const roomFromLink=/^[A-Z]{4}$/.test(q.get('r')||'')?q.get('r'):'';
// the photo of a head comes when its fighter is needed; the strands of hair are open files anyway
let ck=null;const late={},open=async f=>{const b=new Uint8Array(await (await grab(`assets/f/${f}.bin`)).arrayBuffer());return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12)},ck,b.subarray(12)));};
const pic=b=>URL.createObjectURL(new Blob([b],{type:'image/webp'}));
export const headUrl=id=>urls&&id.endsWith('_h')?late[id]??=open(id).then(pic):`assets/${locked?'toon':'heads'}/${id}.webp`;
export const geoUrl=()=>urls?.geo||`assets/${locked?'toon':'heads'}/geo.json`;
export const avaUrl=id=>urls?.[id+'_a']||`assets/${locked?'toon':'heads'}/${id}_a.webp`;
export const real=()=>!locked||!!urls;
// link for friends: opens this room straight away and carries the key, if this player has it
export const inviteUrl=code=>locked?location.origin+location.pathname+'#r='+code+(key&&!pub?'&f='+key:''):'';
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1,phone=ios||matchMedia('(pointer:coarse)').matches;
const keep=k=>{try{if(location.hash!==(k?'#f='+k:''))history.replaceState(null,'',location.pathname+location.search+(k?'#f='+k:''));}catch{}};
// an icon that has lost the key: the player pastes the friends' link once
export const icon=()=>matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches||navigator.standalone===true;
export async function useLink(t){ const k=/(?:^|[#&\s])f=([\w-]{22})(?![\w-])/.exec(t||'')?.[1]||/^\s*([\w-]{22})\s*$/.exec(t||'')?.[1];if(!k)return 'Это не та ссылка. Нужна вся целиком, вместе с длинным хвостом после #.';const w=key;q.set('f',k);await openFaces();if(key!==k||key===w)return 'Ключ в ссылке не подошёл. Попроси друга прислать её ещё раз.';keep(k);location.reload();return ''; }
export async function openFaces(){ if(!locked)return;
  // the room goes out of the address, the key stays: "Open in Chrome" and an icon on the home screen of an iPhone only know the address
  keep(/^[\w-]{22}$/.test(q.get('f')||'')?q.get('f'):'');
  for(const k of new Set([q.get('f'),rd('brawl-key'),pub])){ if(!/^[\w-]{22}$/.test(k||''))continue;
    try{ ck=await crypto.subtle.importKey('raw',un(k),'AES-GCM',false,['decrypt']);const b=await open('core');
      const n=new DataView(b.buffer).getUint32(0,true),list=JSON.parse(new TextDecoder().decode(b.subarray(4,4+n))),u={};let at=4+n;for(const [id,len] of list){u[id]=pic(b.subarray(at,at+len));at+=len;}
      urls=u;key=k;if(pub){keep('');return;}wr('brawl-key',k);keep(k); /* on every device: the address, a bookmark or "open in another browser" always carries the key */ if(ios)document.querySelector('link[rel=manifest]')?.remove(); /* with the manifest the iPhone would start the icon without the key */ return; }catch(e){ console.warn('faces',e?.name); } } }
